// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { getCatalogItem } from '../../data/picbookCatalog'
import { TRIAL_SENTENCE_COUNT } from '../../data/passProducts'
import { canOpenBook } from '../bookAccess'
import { computeLayerSnapshot } from '../cueEngine'
import { collectPlayImageUrls } from '../collectPlayImageUrls'
import { applyBookEdit, sentenceBlockToPanel } from '../bookEdits'

describe.each([
  { id: 'science-6', subject: '과학', preview: ['지구의 자전', '광합성'] },
  { id: 'social-6', subject: '사회', preview: ['산업화', '민주주의와 선거'] },
])('초등 6학년 $subject 탐험', ({ id, subject, preview }) => {
  const book = getCatalogItem(id)!
  const pack = book.loadPack()

  it('회원은 10개 개념 전체, 비회원은 앞의 두 개념을 체험한다', () => {
    expect(book).toMatchObject({ category: 'curriculum', grade: 6, subject, free: true })
    expect(canOpenBook(book, { staff: false, loggedIn: true, passes: [] })).toBe(true)
    expect(canOpenBook(book, { staff: false, loggedIn: false, passes: [] })).toBe(false)
    expect(pack.panelMode).toBe('concept')
    expect(pack.sentences).toHaveLength(10)
    expect(new Set(pack.sentences.map((s) => s.concept)).size).toBe(10)
    expect(pack.sentences.slice(0, TRIAL_SENTENCE_COUNT).map((s) => s.concept)).toEqual(preview)
  })

  it('개념마다 네 컷을 어절 경계에서 바꾸며 크기를 유지한다', () => {
    const images = new Set<string>()
    for (const [index, s] of pack.sentences.entries()) {
      expect(s.concept).toBeTruthy()
      expect(s.closingLine).toBeTruthy()
      expect(s.cues).toHaveLength(4)
      expect(s.cues[0].charIndex).toBe(0)
      for (const [i, { charIndex }] of s.cues.entries()) {
        if (charIndex > 0) expect(s.text[charIndex - 1]).toBe(' ')
        const [layer] = computeLayerSnapshot(s, charIndex)
        expect(layer).toMatchObject({ x: 0, y: 0, width: 100, fillHeight: true, scale: 1 })
        const number = String(index + 1).padStart(2, '0')
        expect(layer.imageUrl).toContain(`/picbooks/${id}/s${number}-${i + 1}.webp`)
        images.add(layer.imageUrl!)
      }
    }
    expect(images.size).toBe(40)
    expect(collectPlayImageUrls(pack, pack.id, 0)).toHaveLength(8)
  })

  it('검수한 문장에도 개념 이름이 남는다', () => {
    const panel = sentenceBlockToPanel(pack.sentences[0], 'edit')!
    const edited = applyBookEdit(pack, { panels: { 0: panel }, texts: {}, updatedAt: '' })
    expect(edited.sentences[0].concept).toBe(preview[0])
    expect(edited.sentences[0].layers[0].label).toBe(preview[0])
  })
})
