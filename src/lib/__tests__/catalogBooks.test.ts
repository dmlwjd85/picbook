// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  findCatalogByProductKey,
  getCatalogItem,
  getEditableCatalogItems,
  getUnlockedCatalogItems,
} from '../../data/picbookCatalog'
import { resolveVisualDictionaryEntries } from '../visualDictionaryRegistry'
import { computeLayerSnapshot } from '../cueEngine'
import { canOpenBook } from '../bookAccess'

describe('기본 제공 픽쳐북', () => {
  it('삼권분립의 이전 주소, 제품키와 보관함 목록이 팩을 다시 열지 않는다', () => {
    const id = 'demo-separation-three-powers'
    expect(getCatalogItem(id)).toBeUndefined()
    expect(findCatalogByProductKey('PICBOOK-3POWERS-2026')).toBeUndefined()
    expect(getEditableCatalogItems().some((book) => book.id === id)).toBe(false)
    expect(getUnlockedCatalogItems([id])).toEqual([])
    expect(resolveVisualDictionaryEntries(undefined, id)).toEqual([])
  })

  it('기존 보관함에서 새 동화와 다른 팩을 그대로 열 수 있다', () => {
    const books = getUnlockedCatalogItems([
      'tortoise-and-hare', 'elementary-proverbs', 'demo-separation-three-powers', 'science-6',
    ])
    expect(books.map((book) => book.loadPack().id).sort()).toEqual([
      'elementary-proverbs', 'science-6', 'tortoise-and-hare',
    ])
    expect(getCatalogItem('elementary-proverbs')!.loadPack().panelMode).toBeUndefined()
    expect(getCatalogItem('science-6')!.loadPack().panelMode).toBe('concept')
  })

  it('토끼와 거북이는 누구나 무료이며 이전 제품키도 유지한다', () => {
    const book = getCatalogItem('tortoise-and-hare')!
    expect(findCatalogByProductKey('PICBOOK-TORTOISE-2026')).toBe(book)
    expect(book).toMatchObject({ category: 'fairy-tale', free: true })
    expect(canOpenBook(book, { staff: false, loggedIn: true, passes: [] })).toBe(true)
    expect(canOpenBook(book, { staff: false, loggedIn: false, passes: [] })).toBe(true)
  })

  it('토끼와 거북이의 열 문장마다 네 장면이 어절에 맞춰 순서대로 바뀐다', () => {
    const pack = getCatalogItem('tortoise-and-hare')!.loadPack()
    expect(pack.panelMode).toBe('story')
    expect(pack.sentences).toHaveLength(10)
    expect(resolveVisualDictionaryEntries(pack.visualDictionaryStoryId, pack.id)).toEqual([])
    pack.sentences.forEach((sentence, index) => {
      expect(sentence.closingLine).toBeTruthy()
      expect(sentence.cues).toHaveLength(4)
      expect(sentence.cues[0].charIndex).toBe(0)
      sentence.cues.forEach(({ charIndex }, i) => {
        if (i) expect(sentence.text[charIndex - 1]).toBe(' ')
        const [layer] = computeLayerSnapshot(sentence, charIndex)
        expect(layer).toMatchObject({ x: 0, y: 0, width: 100, fillHeight: true, scale: 1 })
        const number = String(index + 1).padStart(2, '0')
        expect(layer.imageUrl).toContain(`/picbooks/tortoise-and-hare/s${number}-${i + 1}.webp`)
      })
    })
  })
})
