// One half-open reporting window. 21:00 Asia/Seoul = 12:00 UTC year round.
export const DAY = 86400000
export const reportEnd = now => Math.floor((now - DAY / 2) / DAY) * DAY + DAY / 2
export const reportId = end => 'daily-' + new Date(end).toISOString().slice(0, 10).replaceAll('-', '')
const toMs = stamp => typeof stamp?.toMillis === 'function' ? stamp.toMillis() : NaN
const childId = /^[a-f0-9]{32}$/

export function activeReaders(data, end) {
  const within = time => time >= end - DAY && time < end
  const seen = new Set()
  for (const [id, entry] of Object.entries(data.studyWindowsV1 || {})) {
    if (!childId.test(id) || !entry || !Object.hasOwn(data.wordverseV1 || {}, id)) continue
    if ([entry.at, entry.previous, entry.older].some(t => within(toMs(t)))) seen.add(id)
  }
  // Earlier clients only recorded a family pulse, attendance days and last typing
  // time. Never infer a lesson merely from login, a coin update or a family heartbeat.
  for (const [id, child] of Object.entries(data.wordverseV1 || {})) {
    if (!childId.test(id) || !child || seen.has(id) || data.studyWindowsV1?.[id]) continue
    const book = Object.hasOwn(child, 'bookV2') ? child.bookV2 : child.book
    const typing = data.typingSummary?.[id]
    const day = Math.floor((book?.updatedAt + 32400000) / DAY)
    if ((typing?.written > 0 && within(typing.last)) ||
        (within(book?.updatedAt) && Array.isArray(book.week?.studyDaysV1) &&
          book.week.studyDaysV1.includes(day))) seen.add(id)
  }
  return seen.size
}

// The UI and the sender consume exactly the same metrics, independent of the
// 50-row notification inbox. Never place an order key or a profile in the result.
export function buildDigest(end, joined, families, sales, refunds) {
  const out = { sales: 0, paid: 0, refunds: 0, cancelled: 0, joined, active: 0 }
  for (const family of families) out.active += activeReaders(family, end)
  for (const [rows, cancel] of [[sales, false], [refunds, true]]) {
    for (const { id, data } of rows) {
      const at = Date.parse(cancel ? data.storeCancelledAt : data.createdAt)
      if (!/^NP[A-HJ-NP-Z2-9]{16}$/.test(id) || data.channel !== 'NP' ||
          data.category !== 'voucher_' + id || data.couponIndex !== 'NP:' + data.createdAt ||
          !Number.isSafeInteger(data.amount) || data.amount <= 0 ||
          !Number.isFinite(Date.parse(data.paidAt)) || !(at >= end - DAY && at < end) ||
          (cancel && (data.maxUses !== 0 || !data.revokedAt))) continue
      out[cancel ? 'refunds' : 'sales'] += data.amount
      out[cancel ? 'cancelled' : 'paid']++
    }
  }
  return out
}
