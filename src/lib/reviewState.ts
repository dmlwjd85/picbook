// Keep a dated graduation for each sentence so an old offline copy can't
// bring a completed page back. No typed text, scores or pictures are synced.
export type Entry = {
  bookId: string
  sentenceId: string
  version: string
  times: number
  hits: Record<string, number>
  stage: 'review' | 'first' | 'final' | 'kept'
  at: number
  // Only needed when practising again after the first graduation.
  earnedAt?: number
}

export function earnedTime(entry: Entry) {
  return entry.earnedAt ?? (entry.stage === 'kept' ? entry.at : undefined)
}

const day = 86_400_000
const korea = 9 * 3_600_000
export const reviewDay = (now = Date.now()) => Math.floor((now + korea) / day)
export const untilTomorrow = () => (reviewDay() + 1) * day - korea - Date.now()
export function reviewDate(when: number) {
  const date = new Date(when * day)
  return (date.getUTCMonth() + 1) + '월 ' + date.getUTCDate() + '일'
}

export function dueDay(entry: Entry) {
  // Days 3 and 7. A late first check still leaves four days between checks.
  return reviewDay(entry.at) + (entry.stage === 'first' ? 3 : 4)
}

export const sameLine = (a: Entry, b: Entry) => a.bookId === b.bookId && a.sentenceId === b.sentenceId
export const reviewChange = 'bichum:review-change'
export const reviewKey = (reader: string) => 'picbook.review.v2:' + reader
const memory = new Map<string, Entry[]>()
const MAX_SAVED = 512

// A JSON string keeps the individual word counters out of Firestore indexes.
export function decodeReviews(raw: unknown, legacy = false): Entry[] {
  if (typeof raw !== 'string' || raw.length > 350_000) return []
  try {
    const list = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    const clean: Entry[] = []
    for (const item of list.slice(0, MAX_SAVED)) {
      if (!item || typeof item !== 'object') continue
      const { bookId, sentenceId, version, times, hits } = item
      const at = legacy ? 0 : item.at
      const stage = legacy ? 'review' : item.stage
      if (![bookId, sentenceId, version].every(v => typeof v === 'string' && v.length <= 140)
        || !Number.isSafeInteger(at) || at < 0 || at > 8.64e15
        || !['review','first','final','kept'].includes(stage)
        || !Number.isSafeInteger(times) || times < 1 || !hits || typeof hits !== 'object'
        || Array.isArray(hits) || !Object.entries(hits).every(([k,n]) =>
          /^\d{1,4}$/.test(k) && typeof n === 'number' && Number.isSafeInteger(n) && n > 0)) continue
      const row: Entry = { bookId, sentenceId, version, times, hits, stage, at }
      if (!legacy && Number.isSafeInteger(item.earnedAt) && item.earnedAt > 0 && item.earnedAt <= at)
        row.earnedAt = item.earnedAt
      clean.push(row)
    }
    return clean
  } catch { return [] }
}

// Per-sentence latest change wins. Both devices resolve a tie identically.
export function mergeReviews(a: Entry[], b: Entry[]) {
  const chosen = new Map<string, Entry>()
  for (const entry of [...a, ...b]) {
    const key = JSON.stringify([entry.bookId, entry.sentenceId, entry.version])
    const old = chosen.get(key)
    if (!old) { chosen.set(key, entry); continue }
    // The latest practice and the earliest graduation are independent.
    // A stale device can contribute either one, never a second star.
    const tie = (row: Entry) => JSON.stringify([row.stage, row.times, row.hits])
    const latest = entry.at > old.at || (entry.at === old.at && tie(entry) > tie(old)) ? entry : old
    const first = Math.min(earnedTime(old) ?? Infinity, earnedTime(entry) ?? Infinity)
    chosen.set(key, first < Infinity && first !== earnedTime(latest) ? { ...latest, earnedAt: first } : latest)
  }
  return [...chosen.values()].sort((x,y) => y.at - x.at ||
    (JSON.stringify(x) < JSON.stringify(y) ? -1 : 1)).slice(0, MAX_SAVED)
}

export function cachedReviews(reader: string): Entry[] | undefined {
  const fallback = memory.get(reader)
  if (fallback) return fallback
  try {
    const raw = localStorage.getItem(reviewKey(reader))
    if (raw !== null) return decodeReviews(raw)
    const old = localStorage.getItem('picbook.review.v1:' + reader)
    if (old !== null) return decodeReviews(old, true)
  } catch { /* A private window may disallow storage. */ }
}

export function cacheReviews(reader: string, entries: Entry[]) {
  try {
    localStorage.setItem(reviewKey(reader), JSON.stringify(entries))
    memory.delete(reader)
  } catch { memory.set(reader, entries) }
}
