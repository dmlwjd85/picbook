// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  findCatalogByProductKey,
  getCatalogItem,
  getEditableCatalogItems,
  getUnlockedCatalogItems,
} from '../../data/picbookCatalog'
import { resolveVisualDictionaryEntries } from '../visualDictionaryRegistry'

describe('삭제한 기본 제공 팩', () => {
  it.each([
    ['demo-separation-three-powers', 'PICBOOK-3POWERS-2026'],
    ['tortoise-and-hare', 'PICBOOK-TORTOISE-2026'],
  ])('%s의 이전 주소, 제품키와 보관함 목록이 팩을 다시 열지 않는다', (id, key) => {
    expect(getCatalogItem(id)).toBeUndefined()
    expect(findCatalogByProductKey(key)).toBeUndefined()
    expect(getEditableCatalogItems().some((book) => book.id === id)).toBe(false)
    expect(getUnlockedCatalogItems([id])).toEqual([])
    expect(resolveVisualDictionaryEntries(undefined, id)).toEqual([])
  })

  it('기존 보관함의 다른 팩은 그대로 열 수 있다', () => {
    const books = getUnlockedCatalogItems([
      'tortoise-and-hare', 'elementary-proverbs', 'demo-separation-three-powers', 'science-6',
    ])
    expect(books.map((book) => book.loadPack().id).sort()).toEqual(['elementary-proverbs', 'science-6'])
  })
})
