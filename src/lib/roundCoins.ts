import { coins } from './playgroundFamily'

export type Purse = { got?: number; used?: number; day?: number }
export type Charge = { day: number; price: 'free' | 'coin' }
export type Result = { paid: Charge['price'] | 'exempt'; wallet: Purse }
export const dayLength = 86_400_000
export const koreaDay = (now = Date.now()) => Math.floor((now + 9 * 3600_000) / dayLength)

export function priceFor(wallet: Purse, day: number) {
  if (!Number.isSafeInteger(wallet.day) || Number(wallet.day) < day) return 'free'
  return coins(wallet) > 0 ? 'coin' : 'empty'
}

// The stored day describes the last free round across the child's entire arcade.
// A concurrent free game must never silently turn into an unapproved paid game.
export function settle(wallet: Purse, charge: Charge): Result {
  if (!Number.isSafeInteger(charge.day) || charge.day < 1) throw Error('invalid day')
  const price = priceFor(wallet, charge.day)
  if (price === 'free') return { paid: 'free', wallet: { ...wallet, day: charge.day } }
  if (price !== 'coin' || charge.price !== 'coin') throw Error('round unavailable')
  const used = Number.isSafeInteger(wallet.used) && Number(wallet.used) > 0 ? Number(wallet.used) : 0
  return { paid: 'coin', wallet: { ...wallet, used: used + 1 } }
}

export const playRule = '하루 첫 판 무료 · 그다음부터 한 판에 1별'

export function offer(wallet: Purse, day: number) {
  const price = priceFor(wallet, day)
  if (price === 'free') return playRule
  if (price === 'coin') return '오늘 첫 판은 끝! 이제 한 판에 1별'
  return '오늘 첫 판은 끝! 다음 판은 1별 · 자정에 다시 무료예요'
}
