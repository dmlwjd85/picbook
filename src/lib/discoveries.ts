import { doc, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import type { MalbitLine } from './malbit'
import { palette } from '../malbitFeed'

export type Discovery = {
  key: string
  ch: string
  meaning: string
  word: string
  grade: 9 | 10
  at: number
}
export type Collection = Record<string, Discovery>
type Terms = MalbitLine['terms']

export function rareReadings(terms: Terms, correctLength = Infinity): Discovery[] {
  const items = new Map<string, Discovery>()
  for (const { parts, word, at, suggested } of terms) {
    if (suggested) continue
    parts.forEach((part, i) => {
      if (!part || at + i >= correctLength) return
      const grade = palette.indexOf(part.color) + 1
      if (grade !== 9 && grade !== 10) return
      const { key, ch, meaning } = part
      if (!items.has(key)) items.set(key, { key, ch, meaning, word, grade, at: Date.now() })
    })
  }
  return [...items.values()]
}

const storageKey = (uid: string) => 'picbook.discoveries.v1.' + uid
const memory = new Map<string, Collection>()

function validated(raw: unknown): Collection {
  const result: Collection = {}
  if (!raw || typeof raw !== 'object') return result
  for (const [id, item] of Object.entries(raw)) {
    if (item?.key === id && /^[가-힣][㐀-鿿]/.test(id) && item.ch === id[0] &&
      typeof item.word === 'string' && typeof item.meaning === 'string' &&
      (item.grade === 9 || item.grade === 10) && Number.isFinite(item.at)) result[id] = item
  }
  return result
}

export function readCollection(uid: string): Collection {
  try {
    return { ...memory.get(uid), ...validated(JSON.parse(localStorage.getItem(storageKey(uid)) ?? '{}')) }
  } catch {
    return memory.get(uid) ?? {}
  }
}

function save(uid: string, items: Collection) {
  memory.set(uid, items)
  try { localStorage.setItem(storageKey(uid), JSON.stringify(items)) } catch { /* private mode */ }
}

export function mergeFinds(previous: Collection, additions: Discovery[]) {
  const merged = { ...previous }
  const fresh = additions.filter(item => {
    if (merged[item.key]) return false
    merged[item.key] = item
    return true
  })
  return { merged, fresh }
}

// A transaction retries if another device found a meaning at the same time.
// Only write the missing map fields, leaving other account data untouched.
async function claim(uid: string, additions: Discovery[]) {
  if (uid === 'guest' || uid.startsWith('local:') || navigator.onLine === false) return null
  const child=uid.match(/:([a-f0-9]{32})$/)?.[1]
  const parent=child ? uid.slice(0,-33) : uid
  const db = await getPicbookFirestore()
  if (!db || getPicbookAuth()?.currentUser?.uid !== parent) return null
  const user = doc(db, 'users', parent)
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(user)
    if (!snapshot.exists()) return null
    const cloud = validated(snapshot.get(child ? 'picbookFinds.'+child : 'malbitDiscoveries'))
    const { fresh, merged } = mergeFinds(cloud, additions)
    const updates=Object.fromEntries(fresh.map(item => [item.key,item]))
    if (fresh.length) tx.set(user, child ? {picbookFinds:{[child]:updates}} :
      {malbitDiscoveries:updates}, {merge:true})
    return { merged, fresh }
  })
}

export async function syncCollection(uid: string) {
  const cloud = await claim(uid, Object.values(readCollection(uid))).catch(() => null)
  const items = { ...readCollection(uid), ...cloud?.merged }
  if (cloud) save(uid, items)
  return items
}

export async function discover(uid: string, items: Discovery[]) {
  const local = readCollection(uid)
  const { merged, fresh } = mergeFinds(local, items)
  if (!fresh.length) return []
  // Reserve locally before awaiting the server, including IME change + commit pairs.
  save(uid, merged)
  const cloud = await claim(uid, fresh).catch(() => null)
  if (cloud) save(uid, { ...readCollection(uid), ...cloud.merged })
  return cloud?.fresh ?? fresh
}
