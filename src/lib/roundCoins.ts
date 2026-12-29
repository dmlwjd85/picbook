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

// What one star buys. A game without its own entry sells one round.
// This is a Bichum playground rule; store apps and their own currencies never read it.
const round = {
  unit: '한 판',
  title: playRule,
  guide: '한 판을 마칠 때 1별을 써요. 도중에 나오면 그대로예요. 남은 별은 내일도 쓸 수 있어요.',
  rule: playRule,
  again: '1별로 한 판 더 할까요?',
  againGuide: '한 판을 마칠 때 1별을 써요. 도중에 나오면 그대로예요.',
  trial: '한 판 무료로 체험해 봐요',
  tried: '맛보기 한 판 완료!',
  spent: '한 판 완료',
}
const turns: Record<string, typeof round> = {
  mansion: { ...round, spent: '테마 도전' },
  lens: {
    ...round,
    unit: '테마 도전',
    rule: '한 테마에 1코인 · 생명을 다 쓸 때까지 이어서 도전',
    trial: '테마 하나를 무료로 체험해 봐요',
    tried: '테마 체험 완료!',
    spent: '테마 도전',
  },
  chimera: {
    unit: '스테이지 한 번',
    title: '비춤 별 1개로 스테이지 한 번 도전!',
    guide: '1스테이지부터 하나씩 깨면서 열어요. 내가 연 스테이지 중에서 골라 한 번 도전해요. 기록은 모두 내 계정에 저장돼요.',
    rule: '매일 접속하면 2별 · 스테이지 한 번 도전에 1별',
    again: '비춤 별 1개로 한 번 더 도전할까요?',
    againGuide: '이기거나 지면 1별을 써요. 첫 교전을 마친 뒤에 그만둬도 1별을 써요.',
    trial: '스테이지 한 번 무료로 도전해 봐요',
    tried: '맛보기 도전 완료!',
    spent: '스테이지 도전',
  },
}
export const turnOf = (game = '') => Object.hasOwn(turns, game) ? turns[game] : round

export function offer(wallet: Purse) {
  return priceFor(wallet) === 'coin' ? playRule : '다음 판은 1별 · 내일 접속하면 2별을 받아요'
}
