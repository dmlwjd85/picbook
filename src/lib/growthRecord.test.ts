import { expect, it } from 'vitest'
import { growthFilename, growthRecord } from './growthRecord'
import stars from '../data/growthStars.json'
import tracks from '../data/memberTracks.json'

const kid = { id: 'a'.repeat(32), name: '노을', planet: 0, createdAt: 100 }
const other = 'b'.repeat(32)
function data(week: unknown) {
  const book = { week: { steps: [6, 6, 6] } }
  return {
    loginId: 'do-not-copy',
    wordverseV1: {
      [kid.id]: { ...kid, book, bookV2: { week }, coinsV1: { got: 12, used: 7 } },
      [other]: { name: '다른아이', planet: 2, book, coinsV1: { got: 150 } },
    },
    typingSummary: {
      family: { written: 600 },
      [other]: { written: 990 },
      [kid.id]: { written: 4, correct: 390 },
    },
  }
}
const report = (week: unknown) => growthRecord(data(week), kid)

it('selects by identity and omits account, sibling and shared data', () => {
  const a = report({ steps: [6, 2], last: 0 })
  expect(a).toMatchObject({
    name: '노을',
    completed: 1,
    reached: 2,
    solved: 8,
    balance: 5,
    earned: 12,
    used: 7,
    written: 4,
    accuracy: 98,
  })
  expect(a.chapters[0].completed).toBe(1)
  expect(JSON.stringify(a)).not.toMatch(/다른아이|do-not-copy|600|990|aaaaaaaaa/)
  for (const changed of [{ id: 'c'.repeat(32) }, { createdAt: 101 }, { name: '바뀐이름' }])
    expect(() => growthRecord(data({}), { ...kid, ...changed })).toThrow('child changed')
})

it('only counts solved words and deduplicates by meaning, not character or wallet', () => {
  expect(report({ steps: [6] }).stars.map((s) => s.meaning)).toEqual(['물', '위', '속', '헤엄칠'])
  expect(report({ steps: [1], below: true })).toMatchObject({
    days: [{ words: ['수중'] }],
    stars: [{ meaning: '물', color: '#FFA452' }, { meaning: '속' }],
  })
  expect(report({ steps: [0, '6', 8, -1] })).toMatchObject({ completed: 0, reached: 0, stars: [], days: [] })
  expect(report({})).toMatchObject({ balance: 5, stars: [], days: [] })
})

it('preserves earlier lessons but never reads a retired journal after a reset', () => {
  const steps = Array(99).fill(0).concat(3)
  const legacy = report({ steps })
  expect(legacy.days[0].words.at(-1)).toBe('귀가')
  expect(legacy.stars.some((s) => s.word === '귀가')).toBe(true)
  expect(report({ steps, day100Word: '동물' }).days[0].words.at(-1)).toBe('동물')
  const doc = { wordverseV1: { [kid.id]: { ...kid, book: { week: { steps: [1] } } } } }
  expect(growthRecord(doc, kid).days[0].words).toEqual(['수상'])
  expect(report({ steps: [] }).stars).toHaveLength(0)
})

it('exports a full 365 days, all 350 distinct stars, and separate advanced courses', () => {
  const a = report({
    steps: Array(368).fill(6),
    day100Word: '동물',
    teenV1: { [tracks.teen[0]]: 4 },
    cultureV1: { [tracks.culture[0]]: 63 },
  })
  expect(a).toMatchObject({ completed: 365, reached: 365, solved: 2190, total: 350 })
  expect(a.stars).toHaveLength(350)
  expect(stars.days.every((d) => d.length === 6 && d.every((slot) => slot.length))).toBe(true)
  expect(a.chapters).toHaveLength(12)
  expect(a.chapters.every((ch) => ch.total === ch.completed)).toBe(true)
  expect(a.stars.every((s) => s.color && s.meaning && s.char && s.word)).toBe(true)
  expect(a.tracks.map((t) => [t.name, t.completed])).toEqual([
    ['청소년편', 1],
    ['성인 교양편', 1],
  ])
  expect(growthFilename('봄/이?', '2026-12-20')).toBe('비춤-성장기록-봄_이_-2026-12-20.pdf')
})
