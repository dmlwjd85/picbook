// Same tab, same origin and same Firebase uid as 비춤. Never store credentials here.
export type Reader = { id: string; name: string; planet: number; createdAt: number }
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
const key = (uid: string) => 'malbit:child:' + uid
export const cleanNickname = (s: string) => s.normalize('NFC').trim().replace(/\s+/gu, ' ')
export function validNickname(s: string) {
  return s.length > 0 && [...s].length <= 10 && !/[\p{Cc}\p{Cf}]/u.test(s)
}
export function readers(value: unknown): Reader[] {
  if (!value || typeof value !== 'object') return []
  const result: Reader[] = []
  for (const [id, item] of Object.entries(value)) {
    if (
      !validId(id) ||
      !item ||
      typeof item.name !== 'string' ||
      !validNickname(item.name) ||
      !Number.isInteger(item.planet) ||
      item.planet < 0 ||
      item.planet > 6
    )
      continue
    result.push({ id, name: item.name, planet: item.planet, createdAt: Number(item.createdAt) || 0 })
  }
  return result.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}
export function activeChild(uid?: string) {
  if (!uid || uid === 'guest' || uid.startsWith('local:')) return undefined
  try {
    const id = sessionStorage.getItem(key(uid))
    if (validId(id)) return id
  } catch {
    /* No storage, continue with the family view. */
  }
  return undefined
}
// Catch Hunter restores its tab selection before reading the playground child.
// Invalidate only a stale child shortcut, never a bag, login or master preview.
function forgetOtherHunter(uid: string, child: string) {
  const session = 'bichum.hunter.session'
  const raw = sessionStorage.getItem(session)
  if (!raw) return
  let last: unknown
  try { last = JSON.parse(raw) } catch { return }
  if (Array.isArray(last) && last[0] === uid && !last[2] && last[1] !== child)
    sessionStorage.removeItem(session)
}

export function chooseReader(uid: string, child?: Reader) {
  try {
    const old = activeChild(uid)
    if (old) sessionStorage.removeItem(key(uid) + ':' + old)
    if (child) {
      if (!validId(child.id)) return false
      sessionStorage.setItem(key(uid), child.id)
      sessionStorage.setItem(key(uid) + ':' + child.id, child.name)
      forgetOtherHunter(uid, child.id)
    } else {
      sessionStorage.removeItem(key(uid))
    }
    if (old !== child?.id && typeof window !== 'undefined')
      window.dispatchEvent(new Event('bichum:reader-change'))
    return true
  } catch {
    return false
  }
}
export function readerLabel(uid?: string) {
  const id = activeChild(uid)
  if (!id) return undefined
  try {
    return sessionStorage.getItem(key(uid!) + ':' + id) || '선택한 아이'
  } catch {
    return undefined
  }
}
export function readerKey(uid: string) {
  const child = activeChild(uid)
  return child ? uid + ':' + child : uid
}
