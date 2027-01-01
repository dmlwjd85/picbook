// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { getCatalogItem, PICBOOK_CATALOG } from '../../data/picbookCatalog'
import { loadCatalogPack } from '../loadCatalogPack'
import { constellations, nextChallenge, starSubject, subjects } from '../memoryStars'
import { reviewShelf, updateReview } from '../reviewBook'
import { cacheReviews, decodeReviews, earnedTime, mergeReviews, reviewDay, type Entry } from '../reviewState'

const owner = 'test:kid'
const access = { loggedIn: true, staff: false, passes: [] }
const day = 86400000
const shelf = (n: number) => ({ ...reviewShelf(owner, [], access, reviewDay(n * day)), access })
const book = getCatalogItem('science-6')!
const pack = loadCatalogPack(book)
function kept(i: number): Entry {
  return { bookId: book.id, version: book.contentVersion, sentenceId: pack.sentences[i].id,
    stage: 'kept', hits: {}, times: 1, at: (i + 1) * day }
}
afterEach(() => localStorage.clear())

it('offers all five subjects even without mistakes, advancing only after two due checks', () => {
  const empty = shelf(1)
  for (const subject of subjects) {
    const page = nextChallenge(subject.id, empty)!
    expect(starSubject(page)).toBe(subject.id)
    expect(page.challenge).toBe(true)
    expect(page.image).toBeTruthy()
  }
  const challenge = nextChallenge('science', empty)!
  const source = loadCatalogPack(getCatalogItem(challenge.bookId)!)
  updateReview(owner, [], source, 0, [], challenge, day)
  expect(shelf(1).stars).toEqual([])
  expect(nextChallenge('science', shelf(1))?.sentenceId).not.toEqual(challenge.sentenceId)
  updateReview(owner, [], source, 0, [2], challenge, day * 2) // stale challenge
  expect(shelf(4).due[0].stage).toBe('first')
  updateReview(owner, [], source, 0, [], shelf(4).due[0], day * 4)
  expect(shelf(7).stars).toEqual([])
  updateReview(owner, [], source, 0, [], shelf(8).due[0], day * 8)
  expect(shelf(8).stars[0].text).toBe(challenge.text)
  expect(reviewShelf('test:sibling', [], access).stars).toEqual([])
})

it('places every published sentence, completes subjects separately, preserves extras and ignores stale editions', () => {
  const all = PICBOOK_CATALOG.filter(b => !b.comingSoon).flatMap(b => loadCatalogPack(b).sentences.map(s => ({
    ...kept(0), bookId: b.id, version: b.contentVersion, sentenceId: s.id,
  })))
  cacheReviews(owner, all)
  const sky = constellations(shelf(3).stars)
  expect(sky.total).toBe(all.length)
  expect(sky.completed).toBe(5)
  expect(sky.groups.every(g => g.pages.length >= 5)).toBe(true)
  expect(nextChallenge('history', shelf(3))).toBeUndefined()
  const rows = [kept(3), kept(1), kept(2), kept(0), { ...kept(4), version: 'old' }]
  cacheReviews(owner, rows)
  expect(constellations(shelf(3).stars)).toMatchObject({ total: 4, completed: 0 })
  cacheReviews(owner, mergeReviews(rows, [kept(4), kept(3), kept(5)]))
  const science = constellations(shelf(6).stars)
  expect(science).toMatchObject({ total: 6, completed: 1, latest: 'science' })
  expect(science.groups[0].pages.map(earnedTime)).toEqual([1,2,3,4,5,6].map(n => n * day))
})

it('merges the first graduation with the latest practice without erasing or duplicating a star', () => {
  const original = kept(0)
  cacheReviews(owner, [original])
  updateReview(owner, [], pack, 0, [2], undefined, day * 2)
  expect(shelf(2)).toMatchObject({ kept: 0, retry: [{ stage: 'review' }], stars: [{ earnedAt: day }] })
  const late = { ...original, stage: 'review' as const, at: day * 4 }
  const second = { ...original, at: day * 3 }
  const merged = mergeReviews([late], [original, second])
  expect(merged).toEqual([{ ...late, earnedAt: day }])
  expect(mergeReviews([second, original], [late])).toEqual(merged)
  expect(mergeReviews(merged, merged)).toEqual(merged)
  expect(decodeReviews(JSON.stringify(merged))).toEqual(merged)
  expect(decodeReviews(JSON.stringify([{ ...late, earnedAt: 'yesterday' }]))).toEqual([late])
  expect(decodeReviews(JSON.stringify([{ ...late, earnedAt: day * 5 }]))).toEqual([late])
})
