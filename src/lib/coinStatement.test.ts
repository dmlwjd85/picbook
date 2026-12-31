import { describe, expect, it } from 'vitest'
import { appendCoin, logRows, type CoinEvent } from './coinLog'
import { statement } from './coinStatement'
import { koreaDay } from './roundCoins'

const midnight = Date.parse('2026-12-31T15:00:00Z') / 1000
const today = koreaDay(midnight * 1000)
const one = { kind: 'lesson', ref: 'b65', delta: 1, left: 4 } as const
const add = (raw: unknown, event: CoinEvent, seconds = midnight) => appendCoin(raw, event, { seconds })
describe('코인 통장', () => {
  it('한국 자정 기준 오늘과 29일 전까지 포함하고 다음 날에는 하루씩 옮긴다', () => {
    const old = add(null, one, midnight - 29 * 86400 - 1)
    const early = add(old, one, midnight - 29 * 86400)
    const data = add(early, one, midnight)
    expect(logRows(data, today).map(i => i.at.seconds)).toEqual([midnight,midnight-29*86400])
    expect(statement(data, today+1).items).toHaveLength(1)
    expect(statement(data, today-1).items).toHaveLength(2)
    expect(statement(data, today).items[0].clock).toBe('00:00')
    expect(add(data, one).past).toHaveLength(2)
  })
  it('적립과 지급, 무료 게임, 사용을 구별하고 묶음 수업을 실제 일차별로 나눈다', () => {
    const courses = add(undefined, { ...one, ref: 'b65,t3,a2,c1', delta: 4 })
    const gift = add(courses, { kind: 'gift', ref: '', left: 9, delta: 5 })
    const free = add(gift, { kind: 'free', ref: 'hockey', left: 9, delta: 0 })
    const data = add(free, { kind: 'play', ref: 'chess', left: 8, delta: -1 })
    const { items, totals } = statement(data, today)
    expect(totals).toEqual({ earn: 9, spend: 1, free: 1 })
    expect(items.map(i => i.left)).toEqual([8,9,9,4,3,2,1])
    expect(items.map(i => i.title)).toEqual(['체스','에어하키','가족 코인 받기','성인 교양편 1일 차','성인편 2일 차','청소년편 3일 차','비춤 어휘 65일 차'])
  })
  it('기존 잔액을 거래로 만들지 않고 잘못된 행을 건너뛴다', () => {
    expect(statement({ got: 21, used: 11 }).items).toHaveLength(0)
    expect(statement({ head: {}, past: [null,{ at: { seconds: midnight }, kind: 'free', delta: -1 }] },today).items).toHaveLength(0)
    expect(statement(add(null, { ...one, ref: '<b>잘못된 과정</b>' }),today).items[0].title).toBe('비춤 어휘 수업 완료')
  })
})

it('출석은 받은 별로 분리하고 이전 무료 판은 그대로 읽는다', () => {
  const current = add(add(null,{kind:'free',ref:'chess',delta:0,left:4}),{kind:'daily',ref:'',delta:2,left:6})
  const { totals, items } = statement(current,today)
  expect(items[0]).toMatchObject({title:'출석 선물',delta:2,left:6,type:'earn'})
  expect(totals).toEqual({earn:2,spend:0,free:1})
})

it('미니게임 별을 게임 이름으로 통장에 표시한다', () => {
  const row = add(undefined, { kind: 'gift', ref:'voyage/rail', left: 8, delta: 3 })
  const {items, totals} = statement(row,today)
  expect(items[0]).toMatchObject({ title:'별 도전 · 선로 바꾸기 열차', delta:3,left:8 })
  expect(totals).toEqual({ earn:3, spend:0, free:0 })
})

it('금별 교환은 별 도전과 구분해 한 번만 더한다', () => {
  const row = add(undefined, { kind:'gift', ref:'voyage/gold', left:4, delta:1 })
  const {items, totals} = statement(row,today)
  expect(items[0]).toMatchObject({title:'금별 교환 · 별사탕 500개', delta:1, left:4})
  expect(totals.earn).toBe(1)
})
