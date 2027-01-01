// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { getCatalogItem } from '../../data/picbookCatalog'
import { loadCatalogPack } from '../loadCatalogPack'
import { readReviews, reviewShelf, updateReview, type ReviewSheet } from '../reviewBook'
import { decodeReviews, dueDay, mergeReviews, reviewDay, reviewDate } from '../reviewState'

const pack = loadCatalogPack(getCatalogItem('science-6')!)
const owner = 'family:child'
const access = { loggedIn: true, staff: false, passes: [] }
const date = (day: number) => Date.parse('2026-12-29T23:59:59+09:00') + day * 86400000
const shelf = (day: number) => reviewShelf(owner, [], access, reviewDay(date(day)))
const write = (day: number, missed: number[], page?: ReviewSheet) =>
  updateReview(owner, [], pack, 0, missed, page, date(day))
afterEach(() => localStorage.clear())

it('schedules only corrected pages, checks on Korean calendar days 3 and 7, then graduates', () => {
  write(-2, [])
  expect(readReviews(owner, [])).toEqual([])
  write(-1, [0])
  write(0, [], shelf(0).retry[0])
  const [first] = shelf(2).later
  expect(first.stage).toBe('first')
  expect(reviewDate(dueDay(first))).toBe('1월 1일')
  expect(reviewDay(date(2) + 1000)).toBe(dueDay(first))
  expect(shelf(2).due).toEqual([])
  write(2, [], first)
  write(3, []) // Re-reading the original is not a memory check.
  expect(shelf(3).due[0]).toEqual(first)
  write(3, [], first)
  expect(shelf(6).due).toEqual([])
  const [final] = shelf(7).due
  expect(final.stage).toBe('final')
  expect(final.focus).toEqual(first.focus)
  expect(final.image).toBe(first.image)
  write(7, [], final)
  expect(shelf(8)).toMatchObject({ kept: 1, retry: [], due: [], later: [] })
  write(9, [4], first) // stale second device
  expect(shelf(9).kept).toBe(1)
})

it('does not cram overdue checks together and returns a missed word to practice', () => {
  write(-1, [0])
  write(0, [])
  write(11, [], shelf(11).due[0])
  expect(shelf(11).due).toEqual([])
  expect(shelf(14).later).toHaveLength(1)
  write(15, [4, 4], shelf(15).due[0])
  expect(shelf(15).retry[0].focus?.start).toBe(4)
  expect(shelf(15).due).toEqual([])
  write(16, [], shelf(16).retry[0])
  expect(shelf(19).due[0].stage).toBe('first')
})

it('merges concurrent edits by sentence, keeps graduation and never uploads raw input from v1', () => {
  const legacy = { bookId: pack.id, sentenceId: pack.sentences[0].id,
    version: pack.contentVersion, times: 3, hits: { 0: 2 }, draft: '지궁' }
  localStorage.setItem('picbook.review.v1:' + owner, JSON.stringify([legacy]))
  const [old] = readReviews(owner, [])
  expect(old.stage).toBe('review')
  expect(old).not.toHaveProperty('draft')
  const kept = { ...old, stage: 'kept' as const, at: date(7) }
  const other = { ...old, sentenceId: pack.sentences[1].id, at: date(8) }
  const a = mergeReviews([kept], [other,old])
  expect(a).toEqual([other,kept])
  expect(mergeReviews([other,old], [kept])).toEqual(a)
  expect(mergeReviews(a, a)).toEqual(a)
  expect(decodeReviews(JSON.stringify([null, { ...kept, hits: ['원문'] }, { ...kept, at: -1 }, kept]))).toEqual([kept])
  expect(readReviews('family', [])).toEqual([])
})

it('recovers a legacy proverb by its recorded text without inventing a missed word', () => {
  const proverbs = loadCatalogPack(getCatalogItem('elementary-proverbs')!)
  localStorage.setItem('picbook.review.v1:' + owner, JSON.stringify([{
    bookId: proverbs.id, sentenceId: crypto.randomUUID(), version: proverbs.contentVersion,
    times: 2, hits: { 0: 1 },
  }]))
  const records = [{ bookId: proverbs.id, bookTitle: proverbs.title, sentence: proverbs.sentences[5].text,
    at: new Date().toISOString(), chars: 15, cpm: 110, accuracy: 92 }]
  expect(readReviews(owner, [])).toEqual([])
  expect(reviewShelf(owner, records, access).retry[0]).toMatchObject({
    sentenceId: 'elementary-proverbs-s006', text: records[0].sentence, hits: {},
  })
})
