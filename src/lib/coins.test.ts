import { describe, expect, it } from 'vitest'
import { canPlay, coinsLeft, freeToday, koreaDay, purseText, readPurse, settle } from './coins'

const today = 20813
const empty = readPurse(undefined)
describe('놀이터 코인', () => {
  it('하루 첫 판은 무료이고 그다음 판부터 코인을 하나씩 쓴다', () => {
    const first = settle({ ...empty, got: 2 }, { id: 'a', day: today })
    expect(first).toEqual({ paid: 'free', purse: { got: 2, used: 0, day: today, last: 'a' } })
    const second = settle(first.purse, { id: 'b', day: today })
    expect([second.paid, coinsLeft(second.purse)]).toEqual(['coin', 1])
    const third = settle(second.purse, { id: 'c', day: today })
    expect([third.paid, coinsLeft(third.purse), canPlay(third.purse, today)]).toEqual(['coin', 0, false])
    expect(settle(third.purse, { id: 'd', day: today }).purse.used).toBe(2)
  })
  it('코인이 없어도 다음 날에는 다시 한 판이 무료다', () => {
    const { purse } = settle(empty, { id: 'a', day: today })
    expect(canPlay(purse, today)).toBe(false)
    expect(freeToday(purse, today + 1)).toBe(true)
    expect(settle(purse, { id: 'b', day: today + 1 }).paid).toBe('free')
  })
  it('같은 판을 다시 보내도 두 번 쓰지 않는다', () => {
    const { purse } = settle({ got: 3, used: 0, day: today, last: '' }, { id: 'a', day: today })
    expect(settle(purse, { id: 'a', day: today })).toEqual({ purse, paid: 'none' })
  })
  it('날짜는 한국 시간 자정에 바뀐다', () => {
    const midnight = Date.parse('2026-12-27T00:00:00+09:00')
    expect(koreaDay(midnight) - koreaDay(midnight - 1)).toBe(1)
  })
  it('손상된 값은 빈 지갑으로 읽는다', () => {
    expect(readPurse({ got: '9', used: -1, day: NaN, last: 3 })).toEqual(empty)
    expect(coinsLeft({ ...empty, got: 1, used: 4 })).toBe(0)
  })
  it('남은 판에 맞는 안내를 보여 준다', () => {
    expect(purseText(empty, today)[0]).toBe('오늘의 무료 한 판이 남아 있어요')
    expect(purseText({ ...empty, got: 3, used: 1, day: today }, today)[0]).toBe('코인 2개로 2판 더 할 수 있어요')
    expect(purseText({ ...empty, day: today }, today)[0]).toBe('오늘 판을 다 썼어요')
  })
})
