// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { createElementaryProverbsPack } from '../../data/elementaryProverbsPack'
import { clearReadingPlace, readingPlace, saveReadingPlace } from '../readingPlace'

const book = createElementaryProverbsPack()
const [first, second, third] = book.sentences

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('stores only a version and next sentence, isolated by reader and book', () => {
  saveReadingPlace('family:child1', book, 0)
  expect(readingPlace('family:child1', book)).toBe(1)
  for (const other of ['family:child2', 'family', 'guest']) {
    expect(readingPlace(other, book)).toBe(0)
  }
  expect(readingPlace('family:child1', { ...book, id: 'other' })).toBe(0)
  expect(JSON.parse(localStorage.getItem(localStorage.key(0)!)!)).toEqual({
    next: second.id, version: book.contentVersion,
  })
})

it('only clears the current book and reader on restart', () => {
  saveReadingPlace('family:child1', book, 0)
  saveReadingPlace('family:child2', book, 1)
  clearReadingPlace('family:child1', book)
  expect(readingPlace('family:child1', book)).toBe(0)
  expect(readingPlace('family:child2', book)).toBe(2)
})

it('uses stable sentence IDs and ignores missing sentences and obsolete editions', () => {
  saveReadingPlace('guest', book, 0)
  expect(readingPlace('guest', { ...book, sentences: [first, third, second] })).toBe(2)
  expect(readingPlace('guest', { ...book, sentences: [first, third] })).toBe(0)
  expect(readingPlace('guest', { ...book, contentVersion: 'changed' })).toBe(0)
  saveReadingPlace('guest', book, book.sentences.length - 1)
  expect(readingPlace('guest', book)).toBe(0)
  expect(localStorage.length).toBe(0)
})

it('does not block reading if browser storage is broken or disabled', () => {
  saveReadingPlace('guest', book, 0)
  localStorage.setItem(localStorage.key(0)!, '{')
  expect(readingPlace('guest', book)).toBe(0)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage disabled') })
  expect(() => saveReadingPlace('guest', book, 0)).not.toThrow()
})
