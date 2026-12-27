import { describe, expect, it } from 'vitest'
import { coins } from './playgroundFamily'
import { dailyGift } from './dailyStars'
import { koreaDay, offer, priceFor, settle, type Purse } from './roundCoins'

const midnight = Date.parse('2026-10-02T15:00:00Z')
const day = koreaDay(midnight)
const free = { day, price: 'free' } as const
const paid = { day, price: 'coin' } as const

describe('아이별 출석과 한 판', () => {
  it('한국 자정에 다시 받을 수 있고 미접속일을 소급하지 않는다', () => {
    expect(koreaDay(midnight-1)).toBe(day - 1)
    const wallet = { got: 6, used: 2, dailyAt: { seconds: midnight/1000-1 } }
    expect(dailyGift(wallet, day-1)).toBeUndefined()
    expect(dailyGift(wallet, day)).toEqual({ got: 8, left: 6 })
    expect(dailyGift(wallet, day+5)).toEqual({ got: 8, left: 6 })
    expect(dailyGift(wallet, day-2)).toBeUndefined()
  })
  it('어제 남은 별에 두 개를 더하고 이전 무료 판에 상관없이 같은 날에는 한 번만 준다', () => {
    const previous = { got: 5, used: 4, day }
    const reward = dailyGift(previous,day)!
    expect(reward.left).toBe(3)
    const wallet = { ...previous, got: reward.got, dailyAt: { seconds: midnight/1000 } }
    expect(dailyGift(wallet,day)).toBeUndefined()
    expect(dailyGift({},day)).toEqual({ got:2, left:2 })
    expect(dailyGift({},NaN)).toBeUndefined()
  })
  it('첫 판부터 한 번에 한 개, 형제 잔액은 별도', () => {
    const before = { got: 2, used: 0 }
    const a = settle(before, paid)
    expect(a.paid).toBe('coin')
    expect(coins(a.wallet)).toBe(1)
    const after = settle(a.wallet, paid)
    expect(coins(after.wallet)).toBe(0)
    expect(coins(before)).toBe(2)
    expect(priceFor(after.wallet)).toBe('empty')
    expect(() => settle(after.wallet, paid)).toThrow('round unavailable')
  })
  it('업데이트 전 무료라고 안내한 미전송 결과는 돈을 빼지 않는다', () => {
    const wallet = settle({ got:3 },free).wallet
    expect(wallet).toEqual({ got:3, day })
    expect(() => settle(wallet,free)).toThrow()
    expect(() => settle({ day:day+1 },free)).toThrow()
    expect(priceFor({got:2})).toBe('coin')
  })
  it('기기 날짜만 바꿔도 새 무료 판이 생기지는 않는다', () => {
    const wallet = { got:1, used:1 }
    expect(() => settle(wallet, { ...paid, day:day+50 })).toThrow()
    expect(() => settle(wallet, { ...paid, day:NaN })).toThrow()
    expect(settle({ ...wallet, got:2 },paid).wallet.used).toBe(2)
  })
  it('빈 지갑과 잘못된 잔액으로 시작하지 않는다', () => {
    for (const raw of [{}, { got:1.2 }, { used:5,got:2 }, { got:'7' }]) {
      expect(offer(raw as Purse)).toContain('내일')
      expect(() => settle(raw as Purse,paid)).toThrow()
    }
  })
})
