// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { activity, available } from '../classroom'
import { DAY, FAMILY_PASS, readyForDay100 } from '../membership'
import { canOpenBook } from '../bookAccess'
import { computeTypingStats, createTypingStatsAccumulator } from '../typingStats'
import { isRankable } from '../typingRecords'

it('교실 이용률은 두 활동을 합쳐 한 명으로 세고 가입 전과 미래 기록은 제외한다', () => {
  const now = DAY * 100
  const member = { code: 'test', childId: 'a', joined: DAY * 50, wordAt: 0, bookAt: 0 }
  const rows = [
    { ...member, wordAt: now, bookAt: now - 7 * DAY },
    { ...member, wordAt: now - 8 * DAY },
    { ...member, joined: now, bookAt: now - 1, wordAt: now + 1 },
    member,
  ]
  expect(activity(rows, 7, now)).toEqual({ word: 1, book: 1, active: 1, total: 4, rate: 25 })
  expect(activity(rows, 30, now)).toEqual({ word: 2, book: 1, active: 2, total: 4, rate: 50 })
  expect(activity([], 7, now).rate).toBe(0)
  const room = { code: 'test', label: '반', seats: 10, used: 0, open: true, until: now }
  expect(available(room, now)).toBe(false)
  expect(available({ ...room, open: false }, now - 1)).toBe(false)
  expect(available(room, now - 1)).toBe(true)
})

it('한 아이가 99일 차까지 모두 마쳤을 때만 결제 안내를 연다', () => {
  const record = (count: number) => ({ week: { steps: Array(count).fill(6) } })
  const reader = { name: '나무', planet: 0, book: record(99) }
  const family = (first: typeof reader & { bookV2?: ReturnType<typeof record> }) => ({
    wordverseV1: { ['a'.repeat(32)]: first, ['b'.repeat(32)]: { ...reader, book: record(50) } },
  })
  expect(readyForDay100(family(reader))).toBe(true)
  expect(readyForDay100(family({ ...reader, bookV2: record(98) }))).toBe(false)
  const gap = record(100)
  gap.week.steps[42] = 5
  expect(readyForDay100(family({ ...reader, book: gap }))).toBe(false)
})

it('일반 동화는 비회원도 읽고 비춤 동화는 유효한 학급이나 이용권으로 연다', () => {
  const guest = { loggedIn: false, staff: false, passes: [] }
  const book = { category: 'fairy-tale' as const, free: false }
  expect(canOpenBook(book, guest)).toBe(true)
  for (const story of [
    { ...book, malbitStory: true },
    { ...book, id: 'malbit-story-01' },
  ]) {
    expect(canOpenBook(story, guest)).toBe(false)
    expect(canOpenBook(story, { ...guest, loggedIn: true })).toBe(false)
    expect(canOpenBook(story, { ...guest, loggedIn: true, classroom: true })).toBe(true)
    expect(canOpenBook(story, { ...guest, loggedIn: true, passes: [FAMILY_PASS] })).toBe(true)
    expect(canOpenBook(story, { ...guest, staff: true })).toBe(true)
  }
})

it('문장 전체를 한 번에 입력하면 완료 기록만 저장하고 속도 순위에서는 뺀다', () => {
  const acc = { ...createTypingStatsAccumulator(), startedAt: 0 }
  const stats = computeTypingStats(acc, 20, 20, 100, 1)
  expect(stats.cpm).toBe(0)
  expect(isRankable({ ...stats, chars: 20 })).toBe(false)
  expect(computeTypingStats(acc, 20, 20, 100, 6000).cpm).toBe(200)
})
