import { approved, palette } from '../malbitFeed'
import type { MalbitLine } from '../lib/malbit'
import sail from '../assets/trial/sail.webp'
import reef from '../assets/trial/reef.webp'

// The opening pair in Wordverse, in water-surface → underwater order.
// Only the marked noun carries colour, never the particle or a homophone.
export const pages = [
  {
    word: '수상', roots: '水上', meaning: '위', definition: '물 위를 말해요.',
    text: '수상에 배가 떠요', image: sail, alt: '햇살이 비치는 호수 위에 뜬 돛단배',
    order: [1, 2, 0],
  },
  {
    word: '수중', roots: '水中', meaning: '속', definition: '물속을 말해요.',
    text: '수중에 물고기가 살아요', image: reef, alt: '물속에서 헤엄치는 노란 물고기',
    order: [2, 0, 1],
  },
]

export function lakeLine(page: typeof pages[number]): MalbitLine {
  const { word, roots, definition } = page
  const parts = Array.from(word, (ch, i) => ({
    key: ch + roots[i],
    ch,
    meaning: i === 0 ? '물' : page.meaning,
    color: approved(ch, roots[i])?.color ?? palette[i === 0 ? 1 : 0],
    links: [],
  }))
  return {
    marks: new Map(parts.map(({ color }, i) => [i, color])),
    terms: [{ at: 0, word, definition, parts }],
  }
}
