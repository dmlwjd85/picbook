import { describe, expect, it } from 'vitest'
import { coins } from './playgroundFamily'
import { koreaDay, offer, priceFor, settle, type Purse } from './roundCoins'

const day = koreaDay(Date.parse('2026-10-02T14:59:59.999Z'))
const free = { day, price: 'free' } as const
const paid = { day, price: 'coin' } as const

describe('아이별 놀이터 한 판', () => {
  it('한국시간 자정에 한 번 갱신한다', () => {
    expect(koreaDay(Date.parse('2026-10-02T15:00:00.000Z'))).toBe(day + 1)
    const wallet = { got: 3, used: 1, day }
    const next = settle(wallet, { ...paid, day: day + 1 })
    expect(next).toEqual({ paid: 'free', wallet: { ...wallet, day: day + 1 } })
    expect(priceFor(next.wallet, day + 1)).toBe('coin')
  })
  it('같은 아이는 게임을 바꿔도 무료 한 번, 형제는 각각 한 번', () => {
    const before = { got: 2, used: 0 }
    const a = settle(before, free)
    expect(a.paid).toBe('free')
    expect(priceFor(a.wallet, day)).toBe('coin')
    expect(priceFor(before, day)).toBe('free')
    const b = settle(before, free)
    const after = settle(settle(a.wallet, paid).wallet, paid)
    expect(coins(after.wallet)).toBe(0)
    expect(coins(b.wallet)).toBe(2)
    expect(priceFor(after.wallet, day)).toBe('empty')
    expect(() => settle(after.wallet, paid)).toThrow('round unavailable')
  })
  it('동시에 무료로 시작한 다른 창의 완료를 유료로 바꾸지 않는다', () => {
    const wallet = settle({ got: 3 }, free).wallet
    expect(() => settle(wallet, free)).toThrow()
    expect(wallet).toEqual({ got: 3, day })
  })
  it('마지막 한 개는 한 번만 쓰고 받은 수는 바꾸지 않는다', () => {
    const wallet = settle({ got: 40, used: 39, day }, paid).wallet
    expect(wallet).toEqual({ got: 40, used: 40, day })
    expect(() => settle(wallet, paid)).toThrow()
    expect(priceFor({ ...wallet, got: 41 }, day)).toBe('coin')
  })
  it('오래된 오프라인 결과로 오늘 무료 판을 다시 열지 않는다', () => {
    const wallet = { got: 2, day: day + 1 }
    expect(() => settle(wallet, free)).toThrow()
    expect(settle(wallet, paid).wallet.day).toBe(day + 1)
    expect(() => settle(wallet, { ...paid, day: NaN })).toThrow()
  })
  it('빈 지갑과 잘못된 값에서도 첫 판만 허용한다', () => {
    for (const raw of [{}, { got: 1.2 }, { used: 5, got: 2 }, { got: '7' }]) {
      const first = settle(raw as Purse, free)
      expect(offer(first.wallet, day)).toContain('자정')
      expect(() => settle(first.wallet, paid)).toThrow()
    }
  })
})
