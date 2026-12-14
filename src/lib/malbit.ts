import { lines, senses, words } from '../data/socialMalbit'
import { reviewed, terms as bookTerms } from '../data/bookRoots'
import { approved, palette } from '../malbitFeed'

export function malbitLine(bookId: string | undefined, text: string) {
  if (!bookId) return
  const original = (bookId === 'social-6' || bookId.startsWith('social-6-')) && Object.hasOwn(lines, text)
  const page = original ? lines : reviewed[bookId]
  if (!page || !Object.hasOwn(page, text)) return
  const marks = new Map<number, string>()
  const terms = page[text].map(([at, word]) => {
    const [roots, definition] = (original ? words : bookTerms)[word]
    const parts = Array.from(word, (ch, index) => {
      if (ch === ' ') return null
      const key = ch + roots[index]
      const entry = original ? senses[key] : undefined
      const update = approved(ch, roots[index])
      if (!entry && !update) return null
      const meaning = update?.hun ?? entry![0]
      const color = update?.color ?? palette[entry![1] - 1]
      const links = (senses[key]?.[2] ?? []).filter(link => link !== word)
      marks.set(at + index, color)
      return { key, ch, meaning, color, links }
    })
    return { at, word, definition, parts }
  }).filter(term => original || term.parts.some(Boolean))
  if (terms.length) return { marks, terms }
}

export type MalbitLine = NonNullable<ReturnType<typeof malbitLine>>

export function ink(color?: string) {
  if (color) return { color }
}
