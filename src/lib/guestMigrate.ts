export const GUEST_MIGRATE_KEYS = [
  'malbit:week:1',
  'malbit:discovery:v1',
  'malbit:treasures:1',
  'picbook.discoveries.v1.guest',
] as const

export type GuestMigrateKey = (typeof GUEST_MIGRATE_KEYS)[number]

// The typing store is keyed by member and child IDs. It never contains guest results.
export const guestLabels: Record<GuestMigrateKey, string> = {
  'malbit:week:1': '비춤 어휘 탐험 진도',
  'malbit:discovery:v1': '비춤 어휘 별 도감',
  'malbit:treasures:1': '비춤 어휘 보물',
  'picbook.discoveries.v1.guest': '비춤 픽쳐북에서 발견한 낱말',
}

function validRecord(key: GuestMigrateKey, value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const item = JSON.parse(value)
    if (key === 'malbit:treasures:1') return Array.isArray(item) && item.every(id => typeof id === 'string')
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false
    if (key === 'malbit:week:1') return Array.isArray(item.steps)
    if (key === 'malbit:discovery:v1') return Array.isArray(item.found)
    return true
  } catch { return false }
}

export type GuestMigratePayload = {
  v: 1
  from: string
  exportedAt: string
  items: Partial<Record<GuestMigrateKey, string>>
}

const PREFIX = 'bichum-migrate='

export function collectGuestRecords(
  storage: Pick<Storage, 'getItem'> = localStorage,
): GuestMigratePayload['items'] {
  const items: GuestMigratePayload['items'] = {}
  const linked = storage.getItem('malbit:guest-linked:1')
  for (const key of GUEST_MIGRATE_KEYS) {
    if (linked && key.startsWith('malbit:')) continue
    const value = storage.getItem(key)
    if (validRecord(key, value)) items[key] = value
  }
  return items
}

export function buildGuestPayload(
  items: GuestMigratePayload['items'],
  from = globalThis.location?.origin ?? '',
  exportedAt = new Date().toISOString(),
): GuestMigratePayload {
  return { v: 1, from, exportedAt, items }
}

export function encodeGuestFragment(payload: GuestMigratePayload) {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function decodeGuestFragment(hash: string): GuestMigratePayload | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw.startsWith(PREFIX)) return null
  try {
    const b64 = raw.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    return parseGuestPayload(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}

export function parseGuestPayload(raw: unknown): GuestMigratePayload | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as GuestMigratePayload
  if (data.v !== 1 || typeof data.from !== 'string' || typeof data.exportedAt !== 'string') return null
  if (!data.items || typeof data.items !== 'object') return null
  const items: GuestMigratePayload['items'] = {}
  for (const key of GUEST_MIGRATE_KEYS) {
    const value = data.items[key]
    if (value === undefined) continue
    if (!validRecord(key, value)) return null
    items[key] = value
  }
  if (!Object.keys(items).length) return null
  return { v: 1, from: data.from, exportedAt: data.exportedAt, items }
}

export function applyGuestRecords(
  items: GuestMigratePayload['items'],
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
  overwrite = false,
) {
  const written: GuestMigrateKey[] = []
  const skipped: GuestMigrateKey[] = []
  for (const key of GUEST_MIGRATE_KEYS) {
    const value = items[key]
    if (!validRecord(key, value)) continue
    if (!overwrite && storage.getItem(key) != null) {
      skipped.push(key)
      continue
    }
    storage.setItem(key, value)
    written.push(key)
  }
  return { written, skipped }
}
