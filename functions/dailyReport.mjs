import { Timestamp } from 'firebase-admin/firestore'
import { DAY, reportEnd, reportId, buildDigest } from './dailyMetrics.mjs'

// A restart can catch up until midnight. Never wake the owner with yesterday's report.
export const digestLifetime = 3 * 3600000
export async function readDigest(db, end) {
  const start = new Date(end - DAY).toISOString()
  const stop = new Date(end).toISOString()
  const users = db.collection('users')
  const keys = db.collection('pass_keys')
  const fields = ['channel', 'category', 'couponIndex', 'amount', 'paidAt',
    'createdAt', 'storeCancelledAt', 'maxUses', 'revokedAt']
  const [joins, families, paid, cancelled] = await Promise.all([
    users.where('createdAt', '>=', start).where('createdAt', '<', stop).count().get(),
    users.where('studyLastV1', '>=', Timestamp.fromMillis(end - DAY))
      .select('studyWindowsV1', 'wordverseV1', 'typingSummary').get(),
    keys.where('couponIndex', '>=', 'NP:' + start).where('couponIndex', '<', 'NP:' + stop).select(...fields).get(),
    keys.where('storeCancelledAt', '>=', start).where('storeCancelledAt', '<', stop).select(...fields).get(),
  ])
  const items = snap => snap.docs.map(doc => ({ id: doc.id, data: doc.data() }))
  return buildDigest(end, joins.data().count, families.docs.map(d => d.data()), items(paid), items(cancelled))
}

export async function queueDigest(db, now = Date.now()) {
  const end = reportEnd(now)
  if (now - end >= digestLifetime) return false
  const id = reportId(end)
  const marker = db.collection('_dailyReportRuns').doc(id)
  if ((await marker.get()).exists) return false
  const admins = await db.collection('admins').get()
  let optedIn = false
  for (const admin of admins.docs) {
    const phone = (await db.collection('users').doc(admin.id).get()).get('paymentPhoneV1')
    if (phone?.dailySince?.toMillis?.() < end && phone.since?.toMillis?.() < end) {
      optedIn = true
      break
    }
  }
  if (!optedIn) return false
  const metrics = await readDigest(db, end)
  return db.runTransaction(async tx => {
    if ((await tx.get(marker)).exists) return false
    tx.create(marker, { end })
    tx.create(db.collection('_paymentPushQueue').doc(id), {
      kind: 'daily', created: end, due: now, sent: [], attempts: 0, metrics,
    })
    return true
  })
}

export function scheduleDigest(db, run = queueDigest) {
  let stopped = false, timer
  const tick = async () => {
    const started = Date.now()
    let retry = false
    try { await run(db) }
    catch { retry = true; console.error('daily report unavailable, retry scheduled') }
    if (stopped) return
    const now = Date.now()
    const next = Math.max(now + 1, reportEnd(started) + DAY)
    timer = setTimeout(tick, retry ? Math.min(60_000, next - now) : next - now)
  }
  void tick()
  return () => { stopped = true; clearTimeout(timer) }
}
