// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { getCatalogItem } from '../../data/picbookCatalog'
import { TRIAL_SENTENCE_COUNT } from '../../data/passProducts'
import { canOpenBook } from '../bookAccess'
import { computeLayerSnapshot } from '../cueEngine'
import { collectPlayImageUrls } from '../collectPlayImageUrls'
import { applyBookEdit, sentenceBlockToPanel } from '../bookEdits'

const book = getCatalogItem('science-6')!
const pack = book.loadPack()

describe('초등 6학년 과학 탐험', () => {
  it('회원은 10개 개념 전체, 비회원은 앞의 두 개념을 체험한다', () => {
    expect(book).toMatchObject({ category: 'curriculum', grade: 6, subject: '과학', free: true })
    expect(canOpenBook(book, { staff: false, loggedIn: true, passes: [] })).toBe(true)
    expect(canOpenBook(book, { staff: false, loggedIn: false, passes: [] })).toBe(false)
    expect(pack.sentences).toHaveLength(10)
    expect(new Set(pack.sentences.map((s) => s.concept)).size).toBe(10)
    expect(pack.sentences.slice(0, TRIAL_SENTENCE_COUNT).map((s) => s.concept)).toEqual([
      '지구의 자전', '광합성',
    ])
  })

  it('개념마다 네 컷을 어절 경계에서 바꾸며 크기를 유지한다', () => {
    const images = new Set<string>()
    for (const s of pack.sentences) {
      expect(s.concept).toBeTruthy()
      expect(s.closingLine).toBeTruthy()
      expect(s.cues).toHaveLength(4)
      for (const { charIndex } of s.cues) {
        if (charIndex > 0) expect(s.text[charIndex - 1]).toBe(' ')
        const [layer] = computeLayerSnapshot(s, charIndex)
        expect(layer).toMatchObject({ x: 0, y: 0, width: 100, fillHeight: true, scale: 1 })
        expect(layer.imageUrl).toMatch(/\/picbooks\/science-6\/s\d\d-[1-4]\.webp$/)
        images.add(layer.imageUrl!)
      }
    }
    expect(images.size).toBe(40)
    expect(collectPlayImageUrls(pack, pack.id, 0)).toHaveLength(8)
  })

  it('검수한 문장에도 개념 이름이 남는다', () => {
    const panel = sentenceBlockToPanel(pack.sentences[0], 'edit')!
    const edited = applyBookEdit(pack, { panels: { 0: panel }, texts: {}, updatedAt: '' })
    expect(edited.sentences[0].concept).toBe('지구의 자전')
    expect(edited.sentences[0].layers[0].label).toBe('지구의 자전')
  })
})
