// 놀이터 코인 규칙. 하루 한 판은 무료이고, 그다음 판부터 코인을 하나씩 쓴다.
// 코인은 비춤 어휘(wordverse의 src/coins.ts)에서 하루 수업을 처음 마칠 때 하나씩 받는다.
// 회원 문서의 coinsV1에 비춤 어휘는 got만, 놀이터는 나머지만 적어 서로의 값을 덮어쓰지 않는다.
export const coinField = 'coinsV1'
/** got 받은 수 · used 쓴 수 · day 마지막으로 무료 판을 쓴 날(한국 시간) · last 마지막으로 셈한 판 */
export type Purse = { got: number, used: number, day: number, last: string }
export type Round = { id: string, day: number }

const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0
export function readPurse(raw: unknown): Purse {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return { got: count(data.got), used: count(data.used), day: count(data.day), last: typeof data.last === 'string' ? data.last : '' }
}
export const koreaDay = (now = Date.now()) => Math.floor((now + 9 * 3600_000) / 86400_000)
export const coinsLeft = (purse: Purse) => Math.max(0, purse.got - purse.used)
export const freeToday = (purse: Purse, day = koreaDay()) => purse.day !== day
export const canPlay = (purse: Purse, day = koreaDay()) => freeToday(purse, day) || coinsLeft(purse) > 0

/** 끝난 한 판을 셈한다. 같은 판을 다시 보내면 바뀌지 않는다. */
export function settle(purse: Purse, { id, day }: Round): { purse: Purse, paid: 'free' | 'coin' | 'none' } {
  if (purse.last === id) return { purse, paid: 'none' }
  if (freeToday(purse, day)) return { purse: { ...purse, day, last: id }, paid: 'free' }
  if (coinsLeft(purse)) return { purse: { ...purse, used: purse.used + 1, last: id }, paid: 'coin' }
  return { purse: { ...purse, last: id }, paid: 'none' }
}

/** 놀이터 첫 화면의 안내 */
export function purseText(purse: Purse, day = koreaDay()): [title: string, detail: string] {
  const left = coinsLeft(purse)
  if (freeToday(purse, day)) return ['오늘의 무료 한 판이 남아 있어요', `지금 코인은 ${left}개예요. 무료 판을 쓴 다음에는 한 판에 1개씩 써요.`]
  if (left) return [`코인 ${left}개로 ${left}판 더 할 수 있어요`, '오늘의 무료 판은 썼어요. 내일이 되면 다시 한 판이 무료예요.']
  return ['오늘 판을 다 썼어요', '비춤 어휘에서 하루 수업을 마치면 코인 1개를 받아 한 판 더 할 수 있어요. 내일은 다시 한 판이 무료예요.']
}
