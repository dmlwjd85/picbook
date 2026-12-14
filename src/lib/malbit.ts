import { lines, senses, words } from '../data/socialMalbit'

const palette = ['#FF716E', '#FFA452', '#FFE264', '#68F4A3', '#59BEFF', '#969EFF', '#D495FF', '#FF86C6', '#51535B', '#050509']

export function malbitLine(bookId: string | undefined, text: string) {
  if (!bookId?.startsWith('social-6-') || !Object.hasOwn(lines, text)) return
  const marks = new Map<number, string>()
  const terms = lines[text].map(([at, word]) => {
    const [roots, definition] = words[word]
    const parts = Array.from(word, (ch, index) => {
      const key = ch + roots[index]
      const entry = senses[key]
      if (!entry) return null
      const [meaning, level, links] = entry
      const color = palette[level - 1]
      marks.set(at + index, color)
      return { key, ch, meaning, color, links: links.filter(link => link !== word) }
    })
    return { at, word, definition, parts }
  })
  return { marks, terms }
}

export type MalbitLine = NonNullable<ReturnType<typeof malbitLine>>

export function ink(color?: string) {
  if (!color) return
  return {
    color,
    ...(palette.indexOf(color) >= 8 ? { WebkitTextStroke: '0.09em #fff', paintOrder: 'stroke fill' } : {}),
  }
}
