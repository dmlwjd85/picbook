import { expect, it } from 'vitest'
import { studyDetail } from '../memberStudy'
import { matchesFamily, memberCounts, summarizeFamily, DAY } from '../membership'
import lessons from '../../data/memberLessons.json'

it('covers every day and all six steps without counting future or malformed answers', () => {
  expect(lessons).toHaveLength(365)
  expect(lessons.every((r) => r.length === 7 && r.every((w) => !!w.trim()))).toBe(true)
  const steps = [6, 4, '6', 0, -1, 8]
  steps[364] = 6
  steps[365] = 6
  const p = studyDetail({
    steps,
    last: 364,
    contextV1: { 0: 4, 1: 7, 364: 5 },
    echoV1: { 1: 1, 364: 2 },
    piecesV1: { 1: 21 },
    retry: ['basic-5-0', 'basic-6-9'],
    openedV1: ['水', '水', '上', 'test'],
  })
  expect(p).toMatchObject({
    days: 2,
    answers: 16,
    inProgress: 2,
    attempted: 3,
    independent: 1,
    echoCount: 2,
    echoFirst: 1,
    lastDay: 365,
    opened: 2,
  })
  expect(p.records.map((d) => d.day)).toEqual([1, 2, 6, 365])
  expect(p.records[1]).toMatchObject({ hint: true, retried: true, recall: 1, tiles: 3 })
  expect(p.records[2].pending).toBe(true)
  expect(studyDetail({ steps: [6] })).toMatchObject({ attempted: 0, echoCount: 0 })
  expect(studyDetail({ steps: Array(100).fill(6) }).legacy100).toBe(true)
  expect(studyDetail({ steps: Array(100).fill(6), day100Word: '동물' }).legacy100).toBe(false)
})
it('does not merge shared typing, reset data, inactive siblings, or older practice', () => {
  const a = 'a'.repeat(32),
    b = 'b'.repeat(32),
    c = 'c'.repeat(32)
  const now = DAY * 20
  const family = summarizeFamily('demo', {
    nickname: '하늘 가족',
    loginId: 'DeMo.11',
    wordverseV1: {
      [a]: { name: '새봄', planet: 0, book: { week: { steps: [6] } }, bookV2: { updatedAt: now, week: {} } },
      [b]: { name: '노을', planet: 1, book: { week: { steps: [1] }, updatedAt: now - DAY * 8 } },
      [c]: { name: '별이', planet: 1 },
    },
    typingSummary: { family: { written: 15, last: now }, [c]: { written: 2, correct: 180, last: now - 1 } },
  })
  expect(memberCounts([family], now)).toEqual({ profiles: 3, learners: 2, active: 1, families: 1 })
  expect(family.people.map((p) => p.lastStudy)).toEqual([0, now - DAY * 8, now - 1])
  expect(family.people[2]).toMatchObject({ accuracy: 90, written: 2 })
  expect(
    ['새 봄', '하늘가족', 'demo.11', '노을'.normalize('NFD')].every((q) => matchesFamily(family, q)),
  ).toBe(true)
  expect(matchesFamily(family, '없음')).toBe(false)
})
it('includes separate advanced courses, keeping their progress out of the basic count', () => {
  expect(
    studyDetail({
      teenV1: { '주제/主題': 4, invalid: 4 },
      adultV1: { '초안/草案': 62, '최종안/最終案': 13 },
      general: ['초안/草案', 'missing'],
      cultureV1: { '여론/輿論': 1 },
    }),
  ).toMatchObject({
    days: 0,
    learned: true,
    teen: { started: 1, completed: 1 },
    adult: { started: 2, completed: 1 },
    culture: { started: 1, completed: 0, lessons: [{ day: 1, word: '여론', solved: 1 }] },
  })
})

it('distinguishes a review from the furthest attempted day and the number of lessons finished', () => {
  const steps = [...Array(64).fill(6), 3]
  expect(studyDetail({ steps, last: 28 })).toMatchObject({
    reached: 65, lastDay: 29, highestComplete: 64, days: 64, skipped: [],
  })
  const sparse = [...Array(29).fill(6), ...Array(35).fill(0), 1]
  expect(studyDetail({ steps: sparse, last: 64 })).toMatchObject({
    reached: 65, lastDay: 65, highestComplete: 29, days: 29,
    skipped: Array.from({ length: 35 }, (_, i) => i + 30),
  })
})

it('keeps a reset separate from the older journal and flags the difference', () => {
  const id = 'a'.repeat(32)
  const child = { name: '봄이', planet: 0, book: { week: { steps: Array(65).fill(6) } },
    bookV2: { week: { steps: Array(29).fill(6) } } }
  const family = summarizeFamily('one', { wordverseV1: { [id]: child } })
  expect(family.people[0]).toMatchObject({ previousReach: 65, days: 29, progress: { reached: 29 } })
})
