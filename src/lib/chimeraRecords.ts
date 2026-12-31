// Storage keys only. All three launch the same game and use the same price.
export const chimeraLabels = {
  chimera: '비춤넷 기록',
  chimeraId: '키메라 아이디 기록',
  chimeraGoogle: 'Google 기록',
} as const
export type ChimeraSlot = keyof typeof chimeraLabels
export const isChimera = (slot: string): slot is ChimeraSlot => Object.hasOwn(chimeraLabels, slot)
export const receiptField = 'chimeraImportsV1'
export const saveKey = 'chimera-defense-save-v1'
export function importSlot(method: unknown) {
  if (method === 'id') return 'chimeraId'
  if (method === 'google') return 'chimeraGoogle'
  throw Error('invalid source')
}
export function validSource(source: unknown): source is string {
  return typeof source === 'string' && /^[a-f0-9]{64}$/.test(source)
}
// Older game saves had no version. The transfer page normalizes new copies to v1.
export function summary(raw: string, incoming = false) {
  const game = JSON.parse(raw)
  if (!game || ((incoming || game.version != null) && game.version !== 1) || !game.stages || !game.codex ||
      [game.stages, game.codex].some(v => typeof v !== 'object' || Array.isArray(v))) throw Error('invalid game')
  const stages = Object.values(game.stages) as { stars?: number, cleared?: boolean }[]
  const stats = {
    cleared: stages.filter(s => s.cleared).length,
    stars: stages.reduce((n, s) => n + (s.stars ?? (s.cleared ? 1 : 0)), 0),
    essence: Number(game.essence) || 0,
    at: Number(game.savedAt) || Number(game.runSave?.at) || 0,
  }
  if (!Object.values(stats).every(n => Number.isSafeInteger(n) && n >= 0)) throw Error('invalid game')
  return stats
}
export function checkRecord(raw: unknown, expected: ReturnType<typeof summary>) {
  if (typeof raw !== 'string' || !raw || raw.length > 1500000) throw Error('invalid game')
  const actual = summary(raw, true)
  for (const key of Object.keys(actual) as (keyof typeof actual)[])
    if (actual[key] !== expected?.[key]) throw Error('changed')
  return raw
}
