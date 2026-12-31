import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { axisEnd, dayStart, familyFacts, logStart, siteStats, type Loaded } from './siteStats'
import { koreaDay } from './roundCoins'

const now = Date.parse('2027-02-10T14:30:00+09:00')
const today = koreaDay(now)
const id = (n: number) => n.toString(16).padStart(32, '0')
const at = (day: number, hour = 10) => Timestamp.fromMillis(dayStart(day) + hour * 3600_000 + 60_000)
type Log = { kind: string; ref: string; delta: number; left: number; at: Timestamp }
const event = (kind: string, ref: string, delta: number, day: number, hour?: number): Log => ({ kind, ref, delta, left: 5, at: at(day, hour) })
const child = (n: number, days: number[], log: Log[] = [], steps: number[] = [6, 6, 3], extra = {}) => ({
  name: '비밀이름', planet: 1, createdAt: n,
  bookV2: { updatedAt: days.length ? dayStart(Math.max(...days)) + 3600_000 : 0, week: { steps, studyDaysV1: days, ...extra } },
  coinsV1: { got: 10 + n, used: n },
  coinLogV1: { head: log[0], past: log.slice(1) },
})
const family = (joined: string, children: Record<string, unknown>, typing = {}, time = now) => familyFacts({
  createdAt: joined,
  typingSummary: typing,
  wordverseV1: children,
}, time)
const load = (more: Partial<Loaded> = {}): Loaded => ({ at: now, families: [], ...more })

describe('마스터 통계', () => {
  it('아이 이름과 계정을 통계 자료로 넘기지 않는다', () => {
    const facts = family('2027-02-01T00:00:00Z', { [id(1)]: child(1, [today], [event('daily', 'x', 2, today)]) })
    expect(facts.children).toHaveLength(1)
    expect(JSON.stringify(facts)).not.toMatch(/비밀이름|0{20}/)
  })

  it('한 아이가 여러 날 와도 기간 합계에서는 한 명이다', () => {
    const s = siteStats(load({ families: [
      family('2027-01-01T00:00:00Z', {
        [id(1)]: child(1, [today - 2, today - 1, today], [event('daily', 'x', 2, today), event('daily', 'x', 2, today - 1)]),
        [id(2)]: child(2, [today - 9], [event('daily', 'x', 2, today - 1)]),
      }),
    ] }), 7)
    expect(s.study).toMatchObject({ total: 1, today: 1 })
    expect(s.visits).toMatchObject({ total: 2, today: 1 })
    expect(s.visits.series.map((x) => x.value)).toEqual([0, 0, 0, 0, 0, 2, 1])
  })

  it('기간의 첫날과 하루 전을 가르고, 한국 자정으로 날을 바꾼다', () => {
    const edge = (iso: string) => family(iso, {})
    const s = siteStats(load({ families: [
      edge('2027-02-03T15:00:00Z'), // 2월 4일 0시
      edge('2027-02-03T14:59:59Z'), // 2월 3일 23시 59분
      edge('2026-01-01T00:00:00Z'),
      edge(''),
    ] }), 7)
    expect(s.joins).toMatchObject({ total: 1, before: 1, today: 0 })
    expect(s.joins.series[0]).toEqual({ day: today - 6, value: 1 })
    expect(s.families).toBe(4)
  })

  it('기록이 없던 날은 0이 아니라 빈칸이고, 견줄 기록이 모자라면 앞 기간을 말하지 않는다', () => {
    const early = dayStart(logStart + 9) + 3600_000
    const families = [family('2026-12-01T00:00:00Z', { [id(1)]: child(1, [], [event('daily', 'x', 2, logStart + 8)]) }, {}, early)]
    const s = siteStats(load({ at: early, families }), 30, early)
    expect(s.visits.series.filter((x) => x.value === null)).toHaveLength(20)
    expect(s.visits.series.at(-2)?.value).toBe(1)
    expect(s.visits.before).toBeUndefined()
    expect(siteStats(load({ at: early, families }), 7, early).visits.before).toBeUndefined()
    // 한 달만 남는 기록은 60일 전을 알 수 없다.
    expect(siteStats(load({ families }), 30).visits.before).toBeUndefined()
    expect(siteStats(load({ families }), 7).visits.before).toBe(0)
    expect(siteStats(load({ families }), 90)).toMatchObject({ logs: 30, span: 90 })
  })

  it('별 도전은 활동과 받은 별에만 합치고 게임 이용 횟수나 마스터 선물에 섞지 않는다', () => {
    const s = siteStats(load({ families: [family('2027-01-01T00:00:00Z', {
      [id(1)]: child(1, [], [
        event('gift', 'voyage/echo', 3, today), event('gift', 'voyage/rail', 2, today),
        event('gift', 'voyage/rail', 1, today - 8), event('gift', 'voyage/gold', 1, today),
      ]),
    })] }), 7)
    expect(s.stars).toMatchObject({ voyage: 5, gold: 1, gift: 0, used: 0 })
    expect(s.hours[10]).toBe(1)
    expect(s.plays.total).toBe(0)
  })

  it('게임은 판 수로 줄 세우고, 가족끼리 나눈 별은 새 별로 세지 않는다', () => {
    const s = siteStats(load({ families: [family('2027-01-01T00:00:00Z', {
      [id(1)]: child(1, [], [
        event('free', 'chess', 0, today, 9), event('play', 'chess', -1, today, 9), event('play', 'hockey', -1, today - 1, 20),
        event('gift', 'master:3:' + id(9), 3, today - 1), event('gift', 'transfer', 4, today - 1),
        event('lesson', 'b1,b2', 2, today - 2, 20), event('daily', 'x', 2, today - 2, 20),
        event('play', 'janggi', -1, today - 8),
      ]),
      [id(2)]: child(2, [], [event('play', 'hockey', -1, today, 9), event('play', 'unknown-game', -1, today, 9)]),
    })] }), 7)
    expect(s.games).toEqual([
      { name: '에어하키', plays: 2, kids: 2 }, { name: '체스', plays: 2, kids: 1 }, { name: '놀이터 게임', plays: 1, kids: 1 },
    ])
    expect(s.plays).toMatchObject({ total: 5, today: 4, before: 1 })
    expect(s.stars).toEqual({ daily: 2, lesson: 2, voyage: 0, gold: 0, gift: 3, used: 4, held: 20 })
    expect(s.lessons).toBe(2)
    expect(s.hours[9]).toBe(2)
    expect(s.hours[20]).toBe(2)
    expect(s.hours.reduce((a, b) => a + b)).toBe(4)
  })

  it('다시 온 비율은 그날이 지난 아이만으로 센다', () => {
    const s = siteStats(load({ families: [family('2027-01-01T00:00:00Z', {
      [id(1)]: child(1, [today - 10, today - 9, today - 3]),
      [id(2)]: child(2, [today - 10, today - 8]),
      [id(3)]: child(3, [today - 1]), // 다음 날이 아직 오늘이다
      [id(4)]: child(4, [today - 5], [], [6], { studyStartV1: [today - 40, today - 39] }),
      [id(5)]: child(5, []),
    })] }), 30)
    expect(s.returns).toEqual([
      { offset: 1, due: 3, back: 1, rate: 33.3 },
      { offset: 7, due: 3, back: 1, rate: 33.3 },
      { offset: 30, due: 1, back: 0, rate: 0 },
    ])
  })

  it('14일 넘게 쉰 아이만 멈춘 수업에 넣는다', () => {
    const s = siteStats(load({ families: [family('2027-01-01T00:00:00Z', {
      [id(1)]: child(1, [today - 20]), [id(2)]: child(2, [today - 30]), [id(3)]: child(3, [today - 40], [], [6]),
      [id(4)]: child(4, [today - 13], [], [6]), [id(5)]: child(5, []),
    })] }), 7)
    expect(s.resting).toBe(3)
    expect(s.stops).toEqual([{ day: 3, count: 2 }, { day: 1, count: 1 }])
  })

  it('픽쳐북 문장은 모두 더하고, 쓴 아이는 기간 안에서만 센다', () => {
    const typing = { family: { written: 5, last: now }, [id(1)]: { written: 3, last: dayStart(today - 6) }, [id(2)]: { written: 4, last: dayStart(today - 6) - 1 } }
    const s = siteStats(load({ families: [family('2027-01-01T00:00:00Z', { [id(1)]: child(1, []), [id(2)]: child(2, []) }, typing)] }), 7)
    expect(s.picbook).toEqual({ written: 12, kids: 1 })
  })

  it('비회원, 이용권, 쿠폰, 학급을 기간대로 더하고, 못 읽은 자리는 비워 둔다', () => {
    const iso = (day: number) => new Date(dayStart(day) + 3600_000).toISOString()
    const key = 'NPABCDEFGHJKLMNPQR'
    const sale = (day: number, more = {}) => ({ id: key, data: {
      channel: 'NP', category: 'voucher_' + key, createdAt: iso(day), paidAt: iso(day), couponIndex: 'NP:' + iso(day), amount: 9900, ...more } })
    const room = { code: 'AB', label: '', seats: 30, used: 2, until: now + 1, open: true }
    const seat = { code: 'AB', childId: '', joined: 1, wordAt: now - 1000, bookAt: 0 }
    const s = siteStats(load({
      guests: [
        { first: dayStart(today), seen: now, day: 1, done: 0 },
        { first: dayStart(today - 1), seen: now, day: 2, done: 1, outcome: 'signup' },
        { first: dayStart(today - 20), seen: now, day: 2, done: 1 },
      ],
      sales: [sale(today), sale(today - 7), sale(today - 1, { amount: 0 })],
      refunds: [sale(today - 3, { storeCancelledAt: iso(today - 2), maxUses: 0, revokedAt: iso(today - 2) })],
      coupons: [{ day: today, used: true }, { day: today - 6, used: false }, { day: today - 7, used: true }],
      rooms: [room, { ...room, code: 'CD', open: false }, { ...room, code: 'EF', until: now - 1 }],
      seats: [seat, { ...seat, wordAt: 0 }, { ...seat, code: 'CD' }],
    }), 7)
    expect(s.guests).toMatchObject({ first: 2, signed: 1, rate: '50.0%', daily: { total: 2, today: 1 } })
    expect(s.sales).toMatchObject({ paid: 1, amount: 9900, cancelled: 1, refunds: 9900 })
    expect(s.coupons).toEqual({ issued: 2, used: 1 })
    expect(s.school).toMatchObject({ rooms: 1, seats: 30, total: 2, active: 1, rate: 50 })
    const none = siteStats(load(), 7)
    expect([none.guests, none.sales, none.coupons, none.school]).toEqual([undefined, undefined, undefined, undefined])
  })

  it('회원이 한 명도 없어도 셈이 깨지지 않는다', () => {
    const s = siteStats(load(), 90)
    expect(s.study.total).toBe(0)
    expect(s.returns[0].rate).toBeUndefined()
    expect(JSON.stringify(s)).not.toContain('NaN')
  })

  it('눈금의 끝은 반으로 나누어도 자연수다', () => {
    expect([0, 1, 3, 5, 9, 11, 13, 21, 45, 61, 100, 101, 145, 999].map(axisEnd)).toEqual([4, 4, 4, 6, 10, 12, 16, 30, 50, 80, 100, 120, 160, 1000])
  })
})
