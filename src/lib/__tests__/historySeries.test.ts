// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { getEditableCatalogItems } from '../../data/picbookCatalog'
import { groupBooks, selectGroups, shelfLink } from '../../data/bookGroups'
import { canOpenBook } from '../bookAccess'
import { computeLayerSnapshot } from '../cueEngine'
import { TRIAL_SENTENCE_COUNT } from '../../data/passProducts'

const catalog = getEditableCatalogItems()
const history = catalog.filter(book => book.category === 'history' && book.chapter)
const groups = groupBooks([...catalog].reverse())
const series = groups.find(g => g.category === 'history')!

describe('5학년 한국사', () => {
  it('1~12장을 시대에 맞게 묶고 같은 장이 두 번 나오지 않는다', () => {
    expect(history).toHaveLength(12)
    expect(series.sections.map(s => [s.label, s.books.map(b => b.chapter)])).toEqual([
      ['선사·고대', [1, 2, 3]],
      ['고려', [4, 5]],
      ['조선', [6, 7, 8, 9]],
      ['근현대', [10, 11, 12]],
    ])
    expect(selectGroups(groups, new URLSearchParams('category=history')).visible).toEqual([series])
    expect(selectGroups(groups, new URLSearchParams('category=history&era=missing')).visible).toEqual([series])
    expect(selectGroups(groups, new URLSearchParams('category=science-6&era=goryeo')).term).toBeUndefined()
  })

  it.each(history)('$title 회원은 10개 이야기, 비회원은 앞의 두 이야기로 돌아온다', book => {
    expect(book.id).toBe('story-of-korea-' + String(book.chapter).padStart(2, '0'))
    expect(book.grade).toBe(5)
    expect(book.free).toBe(true)
    expect(canOpenBook(book, { loggedIn: true, passes: [], staff: false })).toBe(true)
    expect(canOpenBook(book, { loggedIn: false, passes: [], staff: false })).toBe(false)
    const pack = book.loadPack()
    expect(pack.panelMode).toBe('concept')
    expect(pack.sentences).toHaveLength(10)
    expect(pack.sentences.slice(0, TRIAL_SENTENCE_COUNT)).toHaveLength(2)
    expect(new Set(pack.sentences.map(s => s.concept)).size).toBe(10)
    const frames = new Set<string>()
    for (const s of pack.sentences) {
      expect(s.concept).toBeTruthy()
      expect(s.closingLine).toBeTruthy()
      expect(s.cues).toHaveLength(4)
      for (const cue of s.cues) {
        if (cue.charIndex) expect(s.text[cue.charIndex - 1]).toBe(' ')
        const [frame] = computeLayerSnapshot(s, cue.charIndex)
        expect(frame.imageUrl).toContain('/picbooks/' + book.id + '/')
        frames.add(frame.imageUrl!)
      }
    }
    expect(frames.size).toBe(40)
    for (const member of [true, false]) {
      const url = new URL(shelfLink(book, member), 'https://example.org')
      expect(url.pathname).toBe(member ? '/bookshelf' : '/')
      expect(selectGroups(groups, url.searchParams).term?.books).toContain(book)
    }
  })
})
