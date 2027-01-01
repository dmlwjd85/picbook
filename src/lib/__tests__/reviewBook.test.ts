// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { getCatalogItem, PICBOOK_CATALOG } from '../../data/picbookCatalog'
import { clearPackCache } from '../packCache'
import { loadCatalogPack } from '../loadCatalogPack'
import { createTypingStatsAccumulator, recordDraftDelta } from '../typingStats'
import { focusAt, previousReviews, reviewSheets, sampleSheets, updateReview } from '../reviewBook'
import type { TypingRecord } from '../typingRecords'

const access = { loggedIn: false, staff: false, passes: [] }
const pack = loadCatalogPack(getCatalogItem('science-6')!)
const other = loadCatalogPack(getCatalogItem('tortoise-and-hare')!)
const read = (owner = 'guest') => reviewSheets(owner, [], access)
const legacy = (accuracy: number): TypingRecord => ({
  accuracy, bookId: pack.id, bookTitle: pack.title, sentence: pack.sentences[0].text,
  at: new Date().toISOString(), chars: 1, cpm: 110,
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('counts committed corrections, not IME previews, deletions or a suffix shifted by the same mistake', () => {
  const text = '지구가 하루에'
  let a = recordDraftDelta(createTypingStatsAccumulator(), '', 'ㅈ', text, 1, true)
  a = recordDraftDelta(a, '', '지구', text)
  a = recordDraftDelta(a, '지구', '지', text)
  expect(a.missed).toEqual([])
  a = recordDraftDelta(a, '지', '지구가하', text)
  a = recordDraftDelta(a, '지구가하', '지구가하루', text)
  a = recordDraftDelta(a, '지구가하루', text, text)
  expect(a.missed).toEqual([3])
  expect(focusAt(text, 3)).toEqual({ start: 0, end: 7 })
  expect(recordDraftDelta(a, text, text + ' ', text).missed).toEqual([3, 6])
})

it('orders frequently missed words, keeps source art and never persists raw input or another reader’s history', () => {
  updateReview('guest', [], pack, 0, [0, 1, 5])
  updateReview('guest', [], other, 0, [2])
  const sheets = read()
  expect(sheets.map(s => s.bookId)).toEqual([pack.id, other.id])
  expect(sheets[0].focus).toEqual({ start: 0, end: 3 })
  expect(sheets[0].image).toContain('science-6/s01-1.webp')
  expect(JSON.stringify(localStorage)).not.toContain('지구')
  updateReview('user:one', [], other, 0, [2])
  expect(read('user:one')).toHaveLength(1)
  expect(read('user:two')).toEqual([])
  expect(read('user')).toEqual([])
  expect(read()).toHaveLength(2)
})

it('keeps a single retry, then retires only the mastered page and prevents remigration', () => {
  const records = [legacy(84)]
  expect(previousReviews([legacy(100), ...records])).toEqual([])
  expect(reviewSheets('a', records, access)[0].focus).toBeUndefined()
  updateReview('a', records, pack, 0, [1])
  updateReview('a', records, pack, 0, [4])
  updateReview('a', records, other, 0, [2])
  expect(read('a').map(s => s.times)).toEqual([3, 1])
  updateReview('a', records, pack, 0, [])
  expect(read('a').map(s => s.bookId)).toEqual([other.id])
  updateReview('a', records, other, 0, [])
  expect(reviewSheets('a', records, access)).toEqual([])
})

it('rejects damaged, missing and stale pages and falls back to in-memory practice', () => {
  localStorage.setItem('picbook.review.v1:guest', '[null, 1, {}]')
  expect(read()).toEqual([])
  updateReview('guest', [], { ...pack, contentVersion: 'old' }, 0, [1])
  updateReview('guest', [], { ...pack, id: 'absent' }, 1, [3])
  expect(read()).toEqual([])
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  updateReview('private', [], pack, 0, [1])
  expect(read('private')).toHaveLength(1)
})

it('resolves every published sentence against the original book, with its own artwork and narration', () => {
  const cues = import.meta.glob<Record<string, unknown>>('../../assets/readings/*.json', { eager: true, import: 'default' })
  const audio = import.meta.glob('../../assets/readings/*.mp3')
  const books = PICBOOK_CATALOG.filter(b => !b.comingSoon)
  expect(books.length).toBeGreaterThanOrEqual(30)
  for (const book of books) {
    const source = loadCatalogPack(book)
    const path = '../../assets/readings/' + book.id
    expect(audio[path + '.mp3'], book.id).toBeDefined()
    for (const [i, s] of source.sentences.entries()) {
      expect(cues[path + '.json'][s.text], book.id + ' ' + s.id).toBeDefined()
      updateReview(book.id, [], source, i, [0])
    }
    clearPackCache()
    const pages = reviewSheets(book.id, [], { ...access, staff: true })
    expect(pages).toHaveLength(source.sentences.length)
    expect(pages.every(p => Boolean(p.image))).toBe(true)
  }
  expect(sampleSheets(access).map(p => p.bookId)).toEqual([other.id, pack.id])
})
