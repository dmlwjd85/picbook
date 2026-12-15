import { expect, it, vi } from 'vitest'
import { reviewed, terms } from '../../data/bookRoots'
import { createElementaryProverbsPack } from '../../data/elementaryProverbsPack'
import { lines, words } from '../../data/socialMalbit'
import { refreshFeed, palette } from '../../malbitFeed'
import { ink, malbitLine } from '../malbit'

it('renders Wordverse pink, silver and gold directly, with darker shades on white', () => {
  const colours = palette.slice(7)
  expect(colours.map(c => ink(c))).toEqual([
    { color: '#FF86C6' }, { color: '#BFC8DA' }, { color: '#D9A52B' },
  ])
  expect(colours.map(c => ink(c, true))).toEqual([
    { color: '#B92270' }, { color: '#657086' }, { color: '#906607' },
  ])
  expect(ink(undefined)).toBeUndefined()
})

it('only annotates complete words in the specified book and edition', () => {
  const books = import.meta.glob<{default: {sentences: {text: string; closingLine?: string}[]}}>(
    '../../content/picbooks/*.json', { eager: true },
  )
  for (const [book, rows] of Object.entries(reviewed)) {
    const sentences = book === 'elementary-proverbs'
      ? createElementaryProverbsPack().sentences
      : books['../../content/picbooks/' + book + '.json'].default.sentences
    for (const [text, marks] of Object.entries(rows)) {
      expect(sentences.some(s => s.text === text || s.closingLine === text)).toBe(true)
      let end = 0
      const resolved = malbitLine(book, text)!
      expect(resolved.terms).toHaveLength(marks.length)
      for (const [at, id] of marks) {
        const word = id.split('/')[0]
        expect(at).toBeGreaterThanOrEqual(end)
        end = at + word.length
        expect(text.slice(at, end)).toBe(word)
        expect((terms[id] ?? words[id])[0]).toHaveLength(word.length)
      }
    }
  }
})

it('updates existing and new marks and restores authored defaults on withdrawal', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const text = Object.keys(lines).find(t => t.includes('상봉 행사'))!
  const science = Object.keys(reviewed['science-6']).find(t => t.includes('식물은'))!
  const social = () => malbitLine('social-6-1-1', text)!
  const original = social().marks.get(text.indexOf('상봉'))
  const before = malbitLine('science-6', science)!
  expect(before.marks.get(0)).toBe(palette[1])
  expect(before.marks.get(1)).toBe(palette[0])
  const publish = async (version: number, entries: object) => {
    fetch.mockResolvedValueOnce(Response.json({ schema: 1, version, entries }))
    await refreshFeed()
  }
  try {
    const silver = { grade: 9, color: palette[8], hun: '서로' }
    await publish(1, { 상相: silver, 물物: { ...silver, hun: '물건' } })
    expect(social().marks.get(text.indexOf('상봉'))).toBe(palette[8])
    const line = malbitLine('science-6', science)!
    expect(line.terms[0].parts[1]?.meaning).toBe('물건')
    expect(line.marks.get(0)).toBe(before.marks.get(0))
    expect(line.marks.get(1)).toBe(palette[8])
    expect(malbitLine('science-6', science + ' 수정')).toBeUndefined()
    expect(malbitLine('science-6', '물을 마실 수 있어요')).toBeUndefined()
    await publish(2, {})
    expect(social().marks.get(text.indexOf('상봉'))).toBe(original)
    expect(malbitLine('science-6', science)).toEqual(before)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('can display the editorial colours before a first network response in all categories', () => {
  const examples = [
    ['science-6', '지구가', '지구', [1, 2]],
    ['social-6', '지구본은', '지구', [1, 2]],
    ['story-of-korea-03', '신라의 수도', '수도', [8, 2]],
    ['story-of-korea-07', '이순신은 수군', '수군', [1, 0]],
    ['tortoise-and-hare', '다람쥐가', '출발', [1, 2]],
    ['elementary-proverbs', '금강산도', '식후경', [1, 1, 1]],
  ] as const
  for (const [id, start, word, grades] of examples) {
    const text = Object.keys(reviewed[id]).find(t => t.startsWith(start))!
    const line = malbitLine(id, text)!
    const at = text.indexOf(word)
    expect(grades.map((_, i) => line.marks.get(at + i))).toEqual(grades.map(n => palette[n - 1]))
  }
})

it('keeps particles, unregistered readings and incidental matches neutral', () => {
  const find = (id: string, phrase: string) => {
    const text = Object.keys(reviewed[id]).find(t => t.includes(phrase))!
    return malbitLine(id, text)!.marks.get(text.indexOf(phrase))
  }
  expect(find('science-6-1-2', '수 있어요')).toBeUndefined()
  expect(find('science-6-1-3', '수정되면')).toBe(palette[6])
  expect(find('science-6-1-3', '사과꽃')).toBe(palette[2])
  expect(find('story-of-korea-07', '수의 배')).toBe(palette[1])
  expect(find('tortoise-and-hare', '인사를')).toBe(palette[0])
  expect(find('tortoise-and-hare', '를 나눴어요')).toBeUndefined()
  expect(malbitLine('elementary-proverbs', '가는 말이 고와야 오는 말이 곱다')).toBeUndefined()
})
