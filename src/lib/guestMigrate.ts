export const GUEST_MIGRATE_KEYS = [
  'malbit:week:1',
  'malbit:discovery:v1',
  'malbit:treasures:1',
  'picbook.typing-records.v1',
  'picbook.discoveries.v1.guest',
] as const

export type GuestMigrateKey = (typeof GUEST_MIGRATE_KEYS)[number]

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
  for (const key of GUEST_MIGRATE_KEYS) {
    const value = storage.getItem(key)
    if (value != null) items[key] = value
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
    if (typeof value === 'string') items[key] = value
  }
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
    if (typeof value !== 'string') continue
    if (!overwrite && storage.getItem(key) != null) {
      skipped.push(key)
      continue
    }
    storage.setItem(key, value)
    written.push(key)
  }
  return { written, skipped }
}
