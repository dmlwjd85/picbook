import base from '../data/malbitBase.json'
import { lines, senses, words } from '../data/socialMalbit'
import { reviewed, terms as bookTerms } from '../data/bookRoots'
import { approved, palette } from '../malbitFeed'

type Sense = [meaning: string, grade: number, links: string[]]
const dictionary = new Map<string, Sense[]>()
for (const [key, meaning, grade, links] of base as [string, ...Sense][]) {
  const options = dictionary.get(key) ?? []
  options.push([meaning, grade, links])
  dictionary.set(key, options)
}

// Wordverse sometimes distinguishes two uses of the same character.
// Match a reviewed word first. A new use never inherits an arbitrary first rank.
const uses: Record<string, string> = {
  '중中': '가운데', '온溫': '온도', '점點': '점', '원原': '근본',
  '생生': '살다', '작作': '하다', '비備': '갖추다', '발發': '내다',
  '차車': '차', '서書': '책', '가家': '집', '창窓': '창문',
}
const exceptions: Record<string, string> = {
  '장수왕/장長': '길다', '독립운동가/가家': '전문가', '선언서/서書': '글',
}
// PicBook's v1.0 table takes precedence over provisional ranks for 상.
const initial: Record<string, Sense> = {
  '상想': ['생각할', 5, ['상상', '감상']],
  '상霜': ['서리', 10, ['설상가상', '상강']],
}

function editorial(key: string, word: string) {
  if (key.startsWith('상') && (initial[key] || senses[key])) return initial[key] ?? senses[key]
  const options = dictionary.get(key)
  if (!options) return senses[key]
  if (options.length === 1) return options[0]
  const gloss = exceptions[word + '/' + key] ?? uses[key]
  return options.find(s => s[2].includes(word)) ?? options.find(s => s[0] === gloss)
}

// Annotations are tied to an entire published sentence, never to a typed substring.
export function malbitLine(bookId: string | undefined, text: string) {
  if (!bookId) return
  const original = bookId.startsWith('social-6-') && Object.hasOwn(lines, text)
  const page = original ? lines : reviewed[bookId]
  if (!page || !Object.hasOwn(page, text)) return
  const marks = new Map<number, string>()
  const terms = page[text].map(([at, id]) => {
    const word = id.split('/')[0]
    const [roots, definition] = original ? words[id] : bookTerms[id] ?? words[id]
    const parts = Array.from(word, (ch, index) => {
      if (ch === ' ') return null
      const root = roots[index].normalize('NFC').replace('秘', '祕')
      const key = ch + root
      const entry = editorial(key, word)
      const update = approved(ch, root)
      if (!entry && !update) return null
      const meaning = update?.hun ?? entry![0]
      const color = update?.color ?? palette[entry![1] - 1]
      const links = (entry?.[2] ?? []).filter(link => link !== word).slice(0, 4)
      marks.set(at + index, color)
      return { key, ch, meaning, color, links }
    })
    return { at, word, definition, parts }
  })
  if (terms.length) return { marks, terms }
}

export type MalbitLine = NonNullable<ReturnType<typeof malbitLine>>

// Keep the feed's transport palette intact and render the two dark v1.0
// grades with a contrasting outline on the reading surface.
const lightPalette = ['#B92532', '#A24604', '#846000', '#087342', '#046BA0',
  '#444CB1', '#803AA7', '#B92270', '#51535B', '#050509']

export function ink(color?: string, light = false) {
  if (!color) return
  if (light) return { color: lightPalette[palette.indexOf(color)] ?? color }
  if (color === palette[8] || color === palette[9]) {
    return {
      color: color === palette[8] ? '#51535B' : '#050509',
      WebkitTextStroke: '0.09em #fff', paintOrder: 'stroke fill',
    }
  }
  return { color }
}
