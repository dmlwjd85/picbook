// Each child owns their game progress. Never copy all of a browser's storage or send
// profile data, credentials, invitation codes or classroom rosters to a game.
const tours = ['dangjin','gyeongju','chungnam','pyeongtaek','seosan','suncheon','daejeon','seoul','cheonan','busan','samcheok','asan','gyeryong','gongju','nonsan','boryeong']
// Both Perfect Detective themes have ten places each.
const rooms = [
  'dining','hall','library','kitchen','bedroom','nursery','bathroom','attic','cellar','greenhouse',
  'carousel','mirror','ghosttrain','dressing','circus','wheel','shooting','puppet','bumper','candy',
]
export const fields: Record<string, string[]> = {
  starlight: ['shw.book.1','shw.rooms.1'],
  chimera: ['chimera-defense-save-v1','chimera-mute','chimera-music-mute','chimera-novibe'],
  dongne: ['dongne-wallet','dongne-collection','dongne-pack','dongne-tour-v2-36', ...tours.map(id => 'dongne-tour-v2-36-' + id)],
  hockey: [],
  chess: ['bgw-chess-game-v1','bgw-chess-school-v1-progress','bgw-chess-ai-v1'],
  janggi: ['bgw-janggi-school-v1-match','bgw-janggi-school-v1-progress'],
  aquarium: ['bgw-pond-garden-1','bgw-pond-1','bgw-pond-mode','bgw-pond-theme'],
  lens: ['lens-stamps','lens-replays-v3','lens-perfect-v1'],
  mafia: ['mafia-case-archive-v1','mafia-solo-level'],
  dhs: ['dhs-journey','dhs-records','gems-solo-daehaengsu'],
  gems: ['gems-solo-geosang'],
  rr: [],
  mansion: ['mansion-room','mansion-room-mansion','mansion-room-park','mansion-perfect-v1', ...rooms.flatMap(id => ['found-','recent-','pages-','deep-','best-'].map(k => 'mansion-' + k + id).concat('mansion-best-' + id + '-deep'))],
}
// Imported records have their own revision, drafts and settlement. They are
// never enumerated for browser guest imports or shared-family transfers.
export const saveFields: Record<string, string[]> = { ...fields, chimeraId: fields.chimera, chimeraGoogle: fields.chimera }
// A collision gets a new playable save, with the same field allowlist as
// the base game. Imported slots can never become public game routes.
export function guestGame(slot: string): string | undefined {
  const base = /^trial_([a-z]+)_[a-f0-9]{32}$/.exec(slot)?.[1]
  if (base && Object.hasOwn(fields, base)) return base
}
export function baseGame(slot: string) {
  return guestGame(slot) ?? (slot === 'chimeraId' || slot === 'chimeraGoogle' ? 'chimera' : slot)
}
export function saveKeys(slot: string) {
  if (Object.hasOwn(saveFields, slot)) return saveFields[slot]
  const game = guestGame(slot)
  if (!game) throw Error('unknown game')
  return fields[game]
}
export type Progress = { slots: Record<string,string>, rounds: number, score: string }
export type GameData = { rev: string, body: string, rounds: number, score: string }
export type GameBook = Record<string,GameData>
const PREFIX = 'bichum:guest-save:1:'
const limit = 1600000
export function cleanProgress(game: string, raw?: Partial<Progress>): Progress {
  const slots: Record<string,string> = {}
  for (const key of saveKeys(game)) {
    const value = raw?.slots?.[key]
    if (typeof value === 'string') slots[key] = value
  }
  // Host-owned, not a key in the game's virtual localStorage.
  const lives = raw?.slots?.['bichum-theme-lives-v1']
  if (['lens','mansion'].includes(baseGame(game)) && typeof lives === 'string' && lives.length < 2048)
    slots['bichum-theme-lives-v1'] = lives
  if (JSON.stringify(slots).length > limit) throw Error('large save')
  const rounds = Number.isSafeInteger(raw?.rounds) && (raw?.rounds ?? 0) > 0 ? raw!.rounds! : 0
  const score = baseGame(game) === 'hockey' && typeof raw?.score === 'string' && /^\d{1,2}–\d{1,2}$/.test(raw.score) ? raw.score : ''
  return { slots, rounds, score }
}

// An opaque device-local namespace keeps the embedded game's anonymous Firebase
// sessions separate on shared tablets. Never pass the account or child ID.
export function dongneRoomScope(uid?: string | null, child?: string) {
  const key = 'bichum:dongne-room:1:' + JSON.stringify([uid, child])
  try {
    const store = uid ? localStorage : sessionStorage
    const old = store.getItem(key)
    if (old && /^[0-9a-f-]{36}$/.test(old)) return old
    const scope = crypto.randomUUID()
    store.setItem(key, scope)
    return scope
  } catch { return undefined }
}

// Device-only opaque reconnect data. The game owns the key. Never include
// these messages in account saves, guest imports or round settlements.
export function roomCache(scope?: string) {
  const key = 'bichum:resume:1:' + scope
  return {
    read() {
      if (!scope) return
      try {
        const entry = JSON.parse(localStorage.getItem(key) || 'null')
        if (entry && Date.now() - entry.at < 10800_000) return entry.value
        localStorage.removeItem(key)
      } catch { /* unavailable */ }
    },
    write(value: unknown) {
      if (!scope) return
      try {
        if (value === null) localStorage.removeItem(key)
        else if (typeof value === 'string' && value.length <= 8192 && /^[a-zA-Z0-9+/]+=*$/.test(value))
          localStorage.setItem(key, JSON.stringify({ value, at: Date.now() }))
      } catch { /* Live play doesn't require persistent storage. */ }
    },
  }
}

const lifetime = 3 * 3600_000
type GuestRecord = { at: number; id: string; owner?: string; progress: Progress }
function newId() { return crypto.randomUUID().replaceAll('-', '') }
function readGuest(game: string): GuestRecord | undefined {
  if (!Object.hasOwn(fields, game)) return
  try {
    const key = PREFIX + game
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (!saved) return
    const age = Date.now() - saved.at
    if (!Number.isSafeInteger(saved.at) || age < 0 || age >= lifetime) {
      sessionStorage.removeItem(key)
      return
    }
    const progress = cleanProgress(game, saved.progress)
    delete progress.slots['bichum-theme-lives-v1']
    if (typeof saved.id !== 'string' || !/^[a-f0-9]{32}$/.test(saved.id)) {
      saved.id = newId() // upgrade trials started before this release
      sessionStorage.setItem(key, JSON.stringify(saved))
    }
    return { at:saved.at, id:saved.id, owner:saved.owner, progress }
  } catch { /* No import on blocked storage or malformed data. */ }
}
export function saveGuest(game: string, progress: Progress) {
  if (!Object.hasOwn(fields, game)) throw Error('unknown game')
  const before = readGuest(game)
  const id = before && !before.owner ? before.id : newId()
  sessionStorage.setItem(PREFIX + game, JSON.stringify({ id, at: Date.now(), progress: cleanProgress(game, progress) }))
}
export function loadGuest(game: string): Progress | undefined {
  const row = readGuest(game)
  return row?.owner ? undefined : row?.progress
}

// Bind offers to the first signed-in family, especially on shared tablets.
// Never expose a skipped offer to a later guest or a different family.
export function guestOffers(uid: string) {
  const offers: (GuestRecord & {game:string})[] = []
  if (!uid) return offers
  for (const game of Object.keys(fields)) {
    const row = readGuest(game)
    if (!row || (row.owner && row.owner !== uid)) continue
    if (!row.owner) {
      row.owner = uid
      try { sessionStorage.setItem(PREFIX + game, JSON.stringify(row)) } catch { continue }
    }
    const { rounds, slots } = row.progress
    if (!rounds && !Object.keys(slots).some(k => game !== 'chimera' || k === 'chimera-defense-save-v1')) continue
    offers.push({ ...row, game })
  }
  return offers.sort((a,b) => b.at - a.at)
}
export type GuestOffer = ReturnType<typeof guestOffers>[number]
export function sameGuest(uid: string, offer: GuestOffer) {
  const row = readGuest(offer.game)
  return !!row && row.owner === uid && row.id === offer.id && row.at === offer.at &&
    JSON.stringify(row.progress) === JSON.stringify(offer.progress)
}
export function finishGuest(uid: string, offer: GuestOffer) {
  try {
    if (sameGuest(uid, offer)) sessionStorage.removeItem(PREFIX + offer.game)
  } catch { /* A committed receipt is authoritative even if cleanup fails. */ }
}
export function practiceStars() {
  try {
    const raw = sessionStorage.getItem('hunt.review.1.prism-stars-v1.guest')
    if (!raw) return
    const stars = Object.values<{counts?:number[]}>(JSON.parse(raw)).filter(s => Array.isArray(s?.counts) &&
      s.counts.length === 3 && s.counts.some(n => Number.isSafeInteger(n) && n > 0)).length
    if (!stars) return
    return { game:'catchhunter', stars, id:'practice-' + stars, raw }
  } catch { /* Not available in this tab. */ }
}
export function clearGuestGames() {
  for (const game of Object.keys(fields)) {
    try { sessionStorage.removeItem(PREFIX + game) } catch { return }
  }
}

export async function pack(progress: Progress, rev: string): Promise<GameData> {
  const json = JSON.stringify(progress.slots)
  let body = json
  if (json.length > 256 && typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
    let data = ''
    for (let i = 0; i < bytes.length; i += 8192) data += String.fromCharCode(...bytes.subarray(i, i+8192))
    body = 'gz:' + btoa(data)
  }
  if (new Blob([body]).size > 420000) throw Error('large save')
  return { rev, body, rounds: progress.rounds, score: progress.score }
}

export async function unpack(game: string, data?: GameData) {
  if (!data) return cleanProgress(game)
  let json = data.body
  if (json.startsWith('gz:')) {
    const bytes = Uint8Array.from(atob(json.slice(3)), c => c.charCodeAt(0))
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
    const decoder = new TextDecoder()
    json = ''
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      json += decoder.decode(chunk.value, { stream: true })
      if (json.length > limit) { await reader.cancel(); throw Error('large save') }
    }
    json += decoder.decode()
  }
  return cleanProgress(game, { slots: JSON.parse(json), rounds: data.rounds, score: data.score })
}

// The only automatic transfer is part of creating a new account in this tab.
export async function guestBook() {
  const book: GameBook = {}
  for (const game of Object.keys(fields)) {
    const data = loadGuest(game)
    if (!data) continue
    // A deliberately chosen first destination is progress even before a win.
    let selected = false
    if (game === 'dongne') {
      try {
        const w = JSON.parse(data.slots['dongne-wallet'])
        selected = typeof w.startRegion === 'string' && !!w.startRegion && Array.isArray(w.open) && w.open.includes(w.free)
      } catch { /* Leave an empty or legacy wallet out. */ }
    }
    if (data.rounds || selected) book[game] = await pack(data, crypto.randomUUID())
  }
  if (new Blob([JSON.stringify(book)]).size > 630000) throw Error('large guest book')
  return book
}
