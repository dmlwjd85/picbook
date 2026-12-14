// @vitest-environment jsdom
import { expect, describe, it } from 'vitest'
import { getEditableCatalogItems } from '../../data/picbookCatalog'
import { groupBooks, selectGroups, shelfLink } from '../../data/bookGroups'
import { canOpenBook } from '../bookAccess'
import { TRIAL_SENTENCE_COUNT } from '../../data/passProducts'
import { computeLayerSnapshot } from '../cueEngine'

const books = getEditableCatalogItems()
const groups = groupBooks([...books].reverse())
const science = groups.find(g => g.label === '6학년 과학')!
const units = science.sections.flatMap(s => s.books.filter(b => b.unit))

describe('카테고리와 학기별 책장', () => {
  it('모든 책은 한 번씩만 표시하고, 과학의 두 학기와 기존 종합편을 구분한다', () => {
    const ids = groups.flatMap(g => g.sections.flatMap(s => s.books.map(b => b.id)))
    expect(ids.sort()).toEqual(books.map(b => b.id).sort())
    expect(science.sections.map(s => s.label)).toEqual(['1학기', '2학기', '종합 복습'])
    expect(science.sections[2].books.map(b => b.id)).toEqual(['science-6'])
    expect(groups.find(g => g.label === '6학년 사회')?.sections.find(s => s.key === 'review')?.books[0].id).toBe('social-6')
    expect(units.map(b => b.title)).toEqual([
      '산과 염기', '물체의 운동', '식물의 구조와 기능', '지구의 운동',
      '계절의 변화', '물질의 연소', '전기의 이용', '과학과 나의 진로',
    ])
  })

  it('교과와 한국사를 앞에 두고 선택한 탭의 책만 보여 준다', () => {
    expect(groups.map(g => g.key)).toEqual(['science-6', 'social-6', 'history', 'fairy-tale', 'proverb'])
    for (const group of groups) {
      const params = new URLSearchParams({ category: group.key })
      expect(selectGroups(groups, params).visible).toEqual([group])
    }
    expect(selectGroups([], new URLSearchParams()).visible).toEqual([])
    expect(selectGroups(groups.slice(1), new URLSearchParams('category=science-6')).visible).toEqual([groups[1]])
  })

  it('분류 주소를 유지하고 잘못된 조건에서는 빈 목록이 되지 않는다', () => {
    for (const query of ['category=history', 'category=history&semester=1']) {
      expect(selectGroups(groups, new URLSearchParams(query)).visible[0].label).toBe('한국사')
    }
    for (const query of ['', 'category=missing']) {
      expect(selectGroups(groups, new URLSearchParams(query)).visible).toEqual([science])
    }
    expect(selectGroups(groups, new URLSearchParams('category=curriculum')).visible.map(g => g.key))
      .toEqual(['science-6', 'social-6'])
    expect(groupBooks([])).toEqual([])
  })

  it.each(units)('$title 단원에서 나가면 같은 학기의 단원 네 개를 보여 준다', book => {
    for (const member of [true, false]) {
      const url = new URL(shelfLink(book, member), 'https://example.org')
      expect(url.pathname).toBe(member ? '/bookshelf' : '/')
      const { visible, term } = selectGroups(groups, url.searchParams)
      expect(visible).toHaveLength(1)
      expect(term?.books.map(b => b.unit)).toEqual([1, 2, 3, 4])
      expect(term?.books).toContain(book)
    }
  })

  it('단원마다 회원 무료 6개, 비회원 체험 2개이며 네 컷은 어절에 맞춰 바뀐다', () => {
    const frames = new Set<string>()
    for (const book of units) {
      expect(canOpenBook(book, { loggedIn: true, staff: false, passes: [] })).toBe(true)
      expect(canOpenBook(book, { loggedIn: false, staff: false, passes: [] })).toBe(false)
      const pack = book.loadPack()
      expect(pack.panelMode).toBe('concept')
      expect(pack.sentences).toHaveLength(6)
      expect(pack.sentences.slice(0, TRIAL_SENTENCE_COUNT)).toHaveLength(2)
      expect(new Set(pack.sentences.map(s => s.concept)).size).toBe(6)
      for (const sentence of pack.sentences) {
        expect(sentence.concept).toBeTruthy()
        expect(sentence.closingLine).toBeTruthy()
        expect(sentence.cues).toHaveLength(4)
        for (const { charIndex } of sentence.cues) {
          if (charIndex) expect(sentence.text[charIndex-1]).toBe(' ')
          const [frame] = computeLayerSnapshot(sentence, charIndex)
          expect(frame.imageUrl).toContain('/picbooks/' + book.id + '/')
          frames.add(frame.imageUrl!)
        }
      }
    }
    expect(frames.size).toBe(192)
  })
})
