import { coins } from './playgroundFamily'

export type Purse = { got?: number; used?: number; day?: number }
export type Charge = { day: number; price: 'free' | 'coin' }
export type Result = { paid: Charge['price'] | 'exempt'; wallet: Purse }
export const dayLength = 86_400_000
export const koreaDay = (now = Date.now()) => Math.floor((now + 9 * 3600_000) / dayLength)

export function priceFor(wallet: Purse) {
  return coins(wallet) > 0 ? 'coin' : 'empty'
}

export function settle(wallet: Purse, charge: Charge): Result {
  if (!Number.isSafeInteger(charge.day) || charge.day < 1) throw Error('invalid day')
  // Finish an outstanding offline round at the price shown by the old app.
  // New rounds never receive this quote. Daily stars are a separate deposit.
  if (charge.price === 'free' && (!Number.isSafeInteger(wallet.day) || Number(wallet.day) < charge.day))
    return { paid: 'free', wallet: { ...wallet, day: charge.day } }
  if (priceFor(wallet) !== 'coin' || charge.price !== 'coin') throw Error('round unavailable')
  const used = Number.isSafeInteger(wallet.used) && Number(wallet.used) > 0 ? Number(wallet.used) : 0
  return { paid: 'coin', wallet: { ...wallet, used: used + 1 } }
}

export const playRule = '매일 접속하면 2별 · 한 판에 1별'
export function offer(wallet: Purse) {
  return priceFor(wallet) === 'coin' ? playRule : '다음 판은 1별 · 내일 접속하면 2별을 받아요'
}
