// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { groupBooks, selectGroups, shelfLink } from '../../data/bookGroups'
import { getEditableCatalogItems } from '../../data/picbookCatalog'
import { TRIAL_SENTENCE_COUNT } from '../../data/passProducts'
import { lines, senses, words } from '../../data/socialMalbit'
import { canOpenBook } from '../bookAccess'
import { computeLayerSnapshot } from '../cueEngine'
import { malbitLine } from '../malbit'

const groups = groupBooks(getEditableCatalogItems())
const social = groups.find(g => g.key === 'social-6')!
const units = social.sections.flatMap(s => s.books.filter(b => b.unit))

describe('6학년 사회 탐험', () => {
  it('학기마다 세 단원을 차례로 표시하고 기존 종합편을 보존한다', () => {
    expect(social.sections.map(s => [s.label, s.books.map(b => b.id)])).toEqual([
      ['1학기', ['social-6-1-1', 'social-6-1-2', 'social-6-1-3']],
      ['2학기', ['social-6-2-1', 'social-6-2-2', 'social-6-2-3']],
      ['종합 복습', ['social-6']],
    ])
    expect(social.sections[2].books[0].loadPack().sentences).toHaveLength(10)
  })

  it.each(units)('$title · 회원 무료, 체험 두 문장, 같은 학기로 복귀', book => {
    expect(book).toMatchObject({ subject: '사회', grade: 6, free: true, category: 'curriculum' })
    expect(book.loadPack().panelMode).toBe('concept')
    expect(book.loadPack().sentences).toHaveLength(6)
    expect(TRIAL_SENTENCE_COUNT).toBe(2)
    for (const member of [false, true]) {
      expect(canOpenBook(book, { loggedIn: member, staff: false, passes: [] })).toBe(member)
      const url = new URL(shelfLink(book, member), 'https://example.org')
      expect(url.pathname).toBe(member ? '/bookshelf' : '/')
      const { selected, term } = selectGroups(groups, url.searchParams)
      expect(selected).toBe(social)
      expect(term?.books.map(b => b.unit)).toEqual([1, 2, 3])
      expect(term?.books).toContain(book)
    }
  })

  it('36개 개념의 그림 순서와 원문 및 풀이의 말빛 위치가 일치한다', () => {
    const concepts = new Set<string>()
    const images = new Set<string>()
    for (const book of units) {
      for (const [i, sentence] of book.loadPack().sentences.entries()) {
        expect(sentence.concept).toBeTruthy()
        concepts.add(sentence.concept!)
        expect(sentence.cues).toHaveLength(4)
        for (const [j, { charIndex }] of sentence.cues.entries()) {
          if (j) expect(sentence.text[charIndex - 1]).toBe(' ')
          else expect(charIndex).toBe(0)
          const [layer] = computeLayerSnapshot(sentence, charIndex)
          expect(layer.imageUrl).toContain('/picbooks/' + book.id + '/s0' + (i + 1) + '-' + (j + 1) + '.webp')
          images.add(layer.imageUrl!)
        }
        for (const text of [sentence.text, sentence.closingLine!]) {
          const line = malbitLine(book.id, text)!
          expect(line.terms.length).toBeGreaterThan(0)
          let end = 0
          for (const { at, word, definition, parts } of line.terms) {
            expect(at).toBeGreaterThanOrEqual(end)
            end = at + word.length
            expect(text.slice(at, end)).toBe(word)
            expect(definition).toBeTruthy()
            expect(words[word][0]).toHaveLength(word.length)
            for (const part of parts) if (part) expect(part.color).toMatch(/^#[A-F0-9]{6}$/)
          }
        }
      }
    }
    expect(concepts.size).toBe(36)
    expect(images.size).toBe(144)
  })

  it('형태가 비슷해도 검수한 뜻에만 색을 쓰고 바뀐 문장에는 적용하지 않는다', () => {
    const id = units[0].id
    const find = (key: string) => Object.keys(lines).find(s => s.includes(key))!
    for (const key of ['열었어요', '피해요', '수 있어요', '수출', '수입']) {
      const text = find(key)
      expect(malbitLine(id, text)?.marks.has(text.indexOf(key))).toBe(false)
    }
    const text = find('상봉 행사')
    expect(malbitLine(id, text)?.marks.get(text.indexOf('상봉'))).toBe('#969EFF')
    expect(malbitLine(id, text + ' 수정')).toBeUndefined()
    expect(malbitLine('science-6', text)).toBeUndefined()
    expect(senses['상商'][1]).toBe(7)
    expect(senses['상床'][1]).toBe(9)
  })
})
