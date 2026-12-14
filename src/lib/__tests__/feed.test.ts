import { expect, it, vi } from 'vitest'
import { reviewed, terms } from '../../data/bookRoots'
import { lines } from '../../data/socialMalbit'
import { refreshFeed, palette } from '../../malbitFeed'
import { malbitLine } from '../malbit'

it('only annotates complete words in the specified book and edition', () => {
  const books = import.meta.glob<{default: {sentences: {text: string; closingLine?: string}[]}}>(
    '../../content/picbooks/*.json', { eager: true },
  )
  for (const [book, rows] of Object.entries(reviewed)) {
    const sentences = books['../../content/picbooks/' + book + '.json'].default.sentences
    for (const [text, marks] of Object.entries(rows)) {
      expect(sentences.some(s => s.text === text || s.closingLine === text)).toBe(true)
      let end = 0
      for (const [at, word] of marks) {
        expect(at).toBeGreaterThanOrEqual(end)
        end = at + word.length
        expect(text.slice(at, end)).toBe(word)
        expect(terms[word][0]).toHaveLength(word.length)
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
    expect([...line.marks.keys()]).toEqual([1])
    expect(malbitLine('science-6', science + ' 수정')).toBeUndefined()
    expect(malbitLine('science-6', '물을 마실 수 있어요')).toBeUndefined()
    await publish(2, {})
    expect(social().marks.get(text.indexOf('상봉'))).toBe(original)
    expect(malbitLine('science-6', science)).toBeUndefined()
  } finally {
    vi.unstubAllGlobals()
  }
})
