import { getCatalogItem } from '../data/picbookCatalog'
import { canOpenBook, type AccessContext } from './bookAccess'
import { extractPanelUrlsFromSentence } from './extractPanelUrls'
import { loadCatalogPack } from './loadCatalogPack'
import { playImageUrl } from './playImageUrl'
import type { TypingRecord } from './typingRecords'
import type { ReadingPack } from '../types/pack'

export const REVIEW_SIZE = 3
const MAX_SAVED = 60
type Focus = { start: number; end: number }
type Entry = { bookId: string; sentenceId: string; version: string; times: number; hits: Record<string, number> }
export type ReviewSheet = Entry & { text: string; title: string; image: string; focus?: Focus }

// A space belongs to the gap between two words. Show both sides in that case.
export function focusAt(text: string, at: number): Focus | undefined {
  if (!Number.isInteger(at) || at < 0 || at >= text.length) return
  let start = at, end = at + 1
  while (start && !/\s/.test(text[start - 1])) start--
  while (end < text.length && !/\s/.test(text[end])) end++
  return { start, end }
}

function key(reader: string) { return 'picbook.review.v1:' + reader }
const sameLine = (a: Entry, b: Entry) => a.bookId === b.bookId && a.sentenceId === b.sentenceId
const memory = new Map<string, Entry[]>()

function valid(x: Entry) {
  return x && typeof x.bookId === 'string' && typeof x.sentenceId === 'string' && typeof x.version === 'string' &&
    Number.isSafeInteger(x.times) && x.times > 0 && x.hits && typeof x.hits === 'object' &&
    Object.entries(x.hits).every(([k,n]) => /^\d+$/.test(k) && Number.isSafeInteger(n) && n > 0)
}

// Old local records contain a score and the printed sentence, but no error
// locations. A later clean attempt supersedes earlier misses in the same book.
export function previousReviews(records: TypingRecord[]): Entry[] {
  const packs = new Map<string, ReadingPack>()
  let entries: Entry[] = []
  for (const row of records.slice().reverse()) {
    const book = getCatalogItem(row.bookId)
    if (!book || book.comingSoon || !Number.isFinite(row.accuracy)) continue
    let pack = packs.get(book.id)
    if (!pack) {
      pack = loadCatalogPack(book)
      packs.set(book.id, pack)
    }
    const sentence = pack.sentences.find(s => s.text === row.sentence)
    if (!sentence) continue
    const entry = { bookId: book.id, version: book.contentVersion, sentenceId: sentence.id, times: 1, hits: {} }
    const old = entries.find(e => sameLine(e, entry))
    entries = entries.filter(e => !sameLine(e, entry))
    if (row.accuracy < 100) entries.unshift({ ...entry, times: (old?.times ?? 0) + 1 })
  }
  return entries
}

function read(reader: string, records: TypingRecord[]): Entry[] {
  const fallback = memory.get(reader)
  if (fallback) return fallback
  try {
    const raw = localStorage.getItem(key(reader))
    if (raw) {
      const list = JSON.parse(raw)
      if (Array.isArray(list)) return list.filter(valid).slice(0, MAX_SAVED)
    }
  } catch { /* A private window may disallow storage. */ }
  return previousReviews(records)
}

export function updateReview(reader: string, records: TypingRecord[], pack: ReadingPack, index: number, missed: number[]) {
  const sentence = pack.sentences[index]
  if (!sentence || !pack.contentVersion) return
  const items = read(reader, records)
  const entry: Entry = { bookId: pack.id, sentenceId: sentence.id, version: pack.contentVersion, times: 1, hits: {} }
  const previous = items.find(i => sameLine(i, entry))
  const next = items.filter(i => !sameLine(i, entry))
  if (missed.length) {
    if (previous?.version === entry.version) {
      entry.times += previous.times
      entry.hits = { ...previous.hits }
    }
    for (const i of missed) {
      const word = focusAt(sentence.text, i)
      if (!word) continue
      const point = /\s/.test(sentence.text[i]) ? i : word.start
      entry.hits[point] = (entry.hits[point] ?? 0) + 1
    }
    next.unshift(entry)
  }
  const saved = next.slice(0, MAX_SAVED)
  try { localStorage.setItem(key(reader), JSON.stringify(saved)) }
  catch { memory.set(reader, saved) }
}

export function reviewSheets(reader: string, records: TypingRecord[], access: AccessContext): ReviewSheet[] {
  const packs = new Map<string, ReadingPack>()
  const sheets: ReviewSheet[] = []
  for (const entry of read(reader, records)) {
    const book = getCatalogItem(entry.bookId)
    if (!book || book.comingSoon || entry.version !== book.contentVersion || !canOpenBook(book, access)) continue
    let pack = packs.get(book.id)
    if (!pack) {
      pack = loadCatalogPack(book)
      packs.set(book.id, pack)
    }
    const line = pack.sentences.find(s => s.id === entry.sentenceId)
    if (!line || pack.typingStyle !== 'stacked') continue
    const best = Object.entries(entry.hits).sort((a,b) => b[1] - a[1])[0]
    sheets.push({
      ...entry, text: line.text, title: book.title,
      focus: best ? focusAt(line.text, Number(best[0])) : undefined,
      image: playImageUrl(extractPanelUrlsFromSentence(line)[0] || book.coverImage),
    })
  }
  // Stable sort keeps recent attempts first on ties.
  const weight = (e: Entry) => Math.max(0, ...Object.values(e.hits))
  return sheets.sort((a,b) => b.times - a.times || weight(b) - weight(a))
}

// Demonstrate the format without attributing errors to a new reader.
export function sampleSheets(access: AccessContext): ReviewSheet[] {
  return ['tortoise-and-hare', 'science-6'].flatMap(bookId => {
    const book = getCatalogItem(bookId)
    if (!book || !canOpenBook(book, access)) return []
    const line = loadCatalogPack(book).sentences[0]
    if (!line) return []
    return [{
      bookId, version: book.contentVersion, sentenceId: line.id, times: 0, hits: {},
      title: book.title, text: line.text, focus: focusAt(line.text, 0),
      image: playImageUrl(extractPanelUrlsFromSentence(line)[0] || book.coverImage),
    }]
  })
}
