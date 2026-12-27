import type { ReadingPack } from '../types/pack'

type Book = Pick<ReadingPack, 'id' | 'contentVersion' | 'sentences'>

function key(reader: string, book: string) {
  return 'picbook.place.v1:' + JSON.stringify([reader, book])
}

// A bookmark identifies the next sentence. Never persist keystrokes or an
// unfinished draft, or carry a position into a different edition of a book.
export function readingPlace(reader: string, book: Book): number {
  try {
    const raw = localStorage.getItem(key(reader, book.id))
    if (!raw) return 0
    const place = JSON.parse(raw)
    if (place?.version !== book.contentVersion || typeof place?.next !== 'string') return 0
    return Math.max(0, book.sentences.findIndex(s => s.id === place.next))
  } catch { return 0 }
}

export function clearReadingPlace(reader: string, book: Book) {
  try { localStorage.removeItem(key(reader, book.id)) } catch { /* Storage may be blocked. */ }
}

export function saveReadingPlace(reader: string, book: Book, index: number) {
  try {
    const next = book.sentences[index + 1]
    if (!next) return clearReadingPlace(reader, book)
    localStorage.setItem(key(reader, book.id), JSON.stringify({ version: book.contentVersion, next: next.id }))
  } catch { /* Continue reading if browser storage is unavailable. */ }
}
