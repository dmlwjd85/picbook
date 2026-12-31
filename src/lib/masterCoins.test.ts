import { describe, expect, it } from 'vitest'
import { appendCoin, logRows } from './coinLog'
import { statement } from './coinStatement'
import { type Grant, nextGrant, validAmount } from './masterCoins'
import { asPass, openPasses } from './membership'
import { koreaDay } from './roundCoins'
import { projectGifts, receipt, starKey } from './starGifts'

const child = 'a'.repeat(32)
const grant: Grant = { uid: 'family', child, name: '하늘', request: 'b'.repeat(32), before: 2, issued: 0, amount: 7 }
const empty = receipt(child)
const first = nextGrant(grant, grant.name, 2, empty)!
const when = 1780000000
const issued = {
  category: starKey(child), source: 'masterStars', state: 'credited', total: first.total,
  log: appendCoin(null, first.event, { seconds: when }),
}
const gift = receipt(child, issued)
describe('마스터 별 지급', () => {
  it('수량은 1~9999개, 정수만 허용한다', () => {
    expect(['1', '5', '9999'].every(validAmount)).toBe(true)
    expect(['', '0', '-1', '1.1', '1e2', ' 2', '10000'].some(validAmount)).toBe(false)
    expect(() => nextGrant({ ...grant, amount: -1 }, grant.name, 2, empty)).toThrow()
  })
  it('두 번 전송한 요청은 한 번만 반영한다', () => {
    expect(nextGrant(grant, grant.name, 9, gift)).toBeUndefined()
    expect(() => nextGrant({ ...grant, request: 'c'.repeat(32) }, grant.name, 2, gift)).toThrow()
  })
  it('이름이 바뀌거나 잔액이 변하면 다시 확인하도록 중지한다', () => {
    expect(() => nextGrant(grant, '다른 아이', 2, empty)).toThrow()
    expect(() => nextGrant(grant, grant.name, 1, empty)).toThrow()
  })
  it('결제와 분리되고 다른 아이나 일반 이용권 코드는 지급 근거가 될 수 없다', () => {
    expect(openPasses([asPass(issued.category, issued)])).toEqual([])
    expect(() => receipt('c'.repeat(32), issued)).toThrow()
    expect(() => receipt(child, { ...issued, source: 'key' })).toThrow()
    expect(() => receipt(child, { ...issued, total: 90 })).toThrow()
    expect(() => starKey('not/a/child')).toThrow()
  })
  it('여러 기기의 적립 이후에도 지급 내역은 한 번만 보인다', () => {
    const raw = appendCoin(null, { kind:'daily', ref:'', delta:2, left:2 }, { seconds: when - 2 })
    const view = projectGifts({ got: 6, used: 4 }, raw, gift)
    expect(view).toMatchObject({ got: 13, left: 9, increase: 7 })
    const done = projectGifts({ got: 13, used: 4, masterTotal: 7 }, view.log, gift)
    expect(done.increase).toBe(0)
    const rows = statement(done.log, koreaDay(when * 1000))
    expect(rows.items.map(r => r.title)).toEqual(['마스터 선물', '출석 선물'])
    expect(rows.totals.earn).toBe(9)
  })
  it('오래 미접속해도 누적 별은 모두 받고 거래 내역만 30일 후 만료된다', () => {
    const time = when + 45 * 86400
    const next = nextGrant({ ...grant, before: 9, issued: 7, amount: 5, request: 'd'.repeat(32) }, grant.name, 9, gift)!
    const all = receipt(child, { ...issued, total: next.total, log: appendCoin(gift.log, next.event, { seconds: time }) })
    const view = projectGifts({ got: 2 }, null, all)
    expect(view.left).toBe(14)
    expect(logRows(view.log).map(r => r.delta)).toEqual([5])
    expect(projectGifts({ got: 9, masterTotal: 7 }, issued.log, all).left).toBe(14)
  })
})
