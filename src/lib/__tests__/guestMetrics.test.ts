import { expect, it } from 'vitest'
import { periodStart, summarizeGuests, type Observation } from '../guestMetrics'

const now = Date.parse('2026-12-24T00:01:00+09:00')
const start = Date.parse('2026-12-24T00:00:00+09:00')
const row: Observation = { first: start, seen: now, day: 3, done: 2 }
it('uses Korea calendar days even on an overseas device', () => {
  expect(periodStart(now, 1)).toBe(start)
  expect(periodStart(now, 7)).toBe(start - 6 * 86400000)
})
it('separates new learners, returning guests, signups and logins', () => {
  const all: Observation[] = [
    row,
    { ...row, day: 0, done: 0 },
    { ...row, day: 99, done: 99, first: start - 86400000 },
    { ...row, outcome: 'signup' },
    { ...row, outcome: 'login' },
    { ...row, first: start - 1, outcome: 'signup' },
    { ...row, first: start - 1, seen: start - 1 },
  ]
  const s = summarizeGuests(all, now, 1)
  expect(s).toMatchObject({
    total: 6,
    guests: 3,
    active: 3,
    highest: 99,
    finished: 99,
    first: 4,
    signed: 1,
    login: 1,
    rate: '25.0%',
  })
  expect(s.bins).toEqual([
    [0, { count: 1, completed: 0 }],
    [3, { count: 1, completed: 0 }],
    [99, { count: 1, completed: 1 }],
  ])
  expect(summarizeGuests(all, now + 91000, 7)).toMatchObject({
    first: 7,
    active: 0,
    signed: 2,
    rate: '28.6%',
  })
})
it('does not invent a rate when there is no cohort and drops malformed observations', () => {
  expect(
    summarizeGuests(
      [
        { ...row, first: start - 1 },
        { ...row, day: 112 },
        { ...row, done: 8 },
      ],
      now,
      1,
    ),
  ).toMatchObject({ guests: 1, first: 0, rate: '—' })
  expect(summarizeGuests([], now, 7).bins).toEqual([])
})
