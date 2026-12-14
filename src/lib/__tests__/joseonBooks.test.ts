// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { getEditableCatalogItems } from '../../data/picbookCatalog'
import { PASS_PRODUCTS, TRIAL_SENTENCE_COUNT } from '../../data/passProducts'
import { canOpenBook } from '../bookAccess'
import { computeLayerSnapshot } from '../cueEngine'

const ids = ['story-of-korea-06', 'story-of-korea-07', 'story-of-korea-08', 'story-of-korea-09']
const books = getEditableCatalogItems().filter((book) => book.category === 'history' && ids.includes(book.id))
const chapters = [
  ['위화도 회군', '경국대전'],
  ['임진왜란의 시작', '남한산성의 선택'],
  ['대동법', '세도 정치와 농민 봉기'],
  ['흥선 대원군의 개혁', '을사늑약'],
]

describe('한국사 조선편', () => {
  it('한국사 6~9장을 시대순으로 찾을 수 있고 별도 이용권이 없다', () => {
    expect(books.map((b) => b.id)).toEqual(ids)
    expect(PASS_PRODUCTS.some((p) => p.id === 'history')).toBe(false)
  })

  it.each(chapters)('%s부터 %s까지 회원은 전편을 읽고 비회원은 두 이야기를 체험한다', (start, end) => {
    const book = books.find((b) => b.loadPack().sentences[0]?.concept === start)!
    expect(canOpenBook(book, { loggedIn: true, passes: [], staff: false })).toBe(true)
    expect(canOpenBook(book, { loggedIn: false, passes: [], staff: false })).toBe(false)
    const pack = book.loadPack()
    expect(pack.panelMode).toBe('concept')
    expect(pack.sentences).toHaveLength(10)
    expect(pack.sentences.slice(0, TRIAL_SENTENCE_COUNT)).toHaveLength(2)
    expect(pack.sentences.at(-1)?.concept).toBe(end)
    expect(new Set(pack.sentences.map((s) => s.concept)).size).toBe(10)
    const images = new Set<string>()
    for (const sentence of pack.sentences) {
      expect(sentence.closingLine).toBeTruthy()
      expect(sentence.cues).toHaveLength(4)
      expect(sentence.cues[0].charIndex).toBe(0)
      for (const { charIndex } of sentence.cues) {
        if (charIndex > 0) expect(sentence.text[charIndex - 1]).toBe(' ')
        const [frame] = computeLayerSnapshot(sentence, charIndex)
        expect(frame).toMatchObject({ x: 0, y: 0, width: 100, fillHeight: true, scale: 1 })
        expect(frame.imageUrl).toContain(`/picbooks/${book.id}/`)
        images.add(frame.imageUrl!)
      }
    }
    expect(images.size).toBe(40)
  })
})
