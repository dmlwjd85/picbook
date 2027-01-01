import { cachedReviews, cacheReviews, dueDay, earnedTime, mergeReviews, reviewChange, reviewDay, sameLine, type Entry } from './reviewState'
import { getCatalogItem } from '../data/picbookCatalog'
import { canOpenBook, type AccessContext } from './bookAccess'
import { extractPanelUrlsFromSentence } from './extractPanelUrls'
import { loadCatalogPack } from './loadCatalogPack'
import { playImageUrl } from './playImageUrl'
import type { TypingRecord } from './typingRecords'
import type { ReadingPack } from '../types/pack'

export const REVIEW_SIZE = 3

type Focus = { start: number; end: number }
export type ReviewSheet = Entry & { text: string; title: string; image: string; focus?: Focus; challenge?: boolean }

// A space belongs to the gap between two words. Show both sides in that case.
export function focusAt(text: string, at: number): Focus | undefined {
  if (!Number.isInteger(at) || at < 0 || at >= text.length) return
  let start = at, end = at + 1
  while (start && !/\s/.test(text[start - 1])) start--
  while (end < text.length && !/\s/.test(text[end])) end++
  return { start, end }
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
    const entry: Entry = { bookId: book.id, sentenceId: sentence.id, version: book.contentVersion,
      times: 1, hits: {}, stage: 'review', at: 0 }
    const old = entries.find(e => sameLine(e, entry))
    entries = entries.filter(e => !sameLine(e, entry))
    if (row.accuracy < 100) entries.unshift({ ...entry, times: (old?.times ?? 0) + 1 })
  }
  return entries
}

export function readReviews(reader: string, records: TypingRecord[]) {
  const saved = cachedReviews(reader)
  if (!saved) return previousReviews(records)
  // A legacy proverb had a random id for each browser session. Only recover
  // from matching printed sentences, never assign its old hits to a guess.
  const old = saved.filter(e => e.bookId === 'elementary-proverbs' && e.at === 0 &&
    !e.sentenceId.startsWith('elementary-proverbs-s'))
  if (!old.length) return saved
  const others = saved.filter(e => !old.includes(e))
  const recover = previousReviews(records.filter(row => row.bookId === 'elementary-proverbs'))
    .filter(row => old.some(e => e.version === row.version))
  return recover.length === old.length ? mergeReviews(others, recover) : others
}

export function updateReview(reader: string, records: TypingRecord[], pack: ReadingPack, index: number,
  missed: number[], page?: ReviewSheet, now = Date.now()) {
  const sentence = pack.sentences[index]
  if (!sentence || !pack.contentVersion) return
  const items = readReviews(reader, records)
  const entry: Entry = { bookId: pack.id, sentenceId: sentence.id, version: pack.contentVersion,
    times: 1, hits: {}, stage: 'review', at: now }
  const previous = items.find(i => sameLine(i, entry) && i.version === entry.version)
  // A second open book can become stale while the other device finishes.
  if (page && (!sameLine(page, entry) || page.version !== entry.version)) return
  if (page?.challenge && previous) return
  if (page && !page.challenge && (!previous || page.at !== previous.at || page.stage !== previous.stage)) return
  if (previous) entry.at = Math.max(now, previous.at + 1)
  if (missed.length) {
    if (previous && previous.stage !== 'kept') {
      entry.times += previous.times
      entry.hits = { ...previous.hits }
    }
    for (const i of missed) {
      const word = focusAt(sentence.text, i)
      if (!word) continue
      const point = /\s/.test(sentence.text[i]) ? i : word.start
      entry.hits[point] = (entry.hits[point] ?? 0) + 1
    }
  } else if (page?.challenge) {
    entry.stage = 'first'
  } else {
    if (!previous || previous.stage === 'kept') return
    if (previous.stage !== 'review' && (!page || reviewDay(now) < dueDay(previous))) return
    entry.times = previous.times
    entry.hits = previous.hits
    entry.stage = previous.stage === 'review' ? 'first' : previous.stage === 'first' ? 'final' : 'kept'
  }
  cacheReviews(reader, mergeReviews(items, [entry]))
  window.dispatchEvent(new CustomEvent(reviewChange, { detail: reader }))
}

export function reviewShelf(reader: string, records: TypingRecord[], access: AccessContext, today = reviewDay()) {
  const packs = new Map<string, ReadingPack>()
  const sheets: ReviewSheet[] = []
  const stars: ReviewSheet[] = []
  let kept = 0
  for (const entry of readReviews(reader, records)) {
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
    const sheet = {
      ...entry, text: line.text, title: book.title,
      focus: best ? focusAt(line.text, Number(best[0])) : entry.stage !== 'review' ? focusAt(line.text, 0) : undefined,
      image: playImageUrl(extractPanelUrlsFromSentence(line)[0] || book.coverImage),
    }
    if (earnedTime(entry) !== undefined) stars.push(sheet)
    if (entry.stage === 'kept') kept++
    else sheets.push(sheet)
  }
  // Stable sort keeps recent attempts first on ties.
  const weight = (e: Entry) => Math.max(0, ...Object.values(e.hits))
  const retry = sheets.filter(s => s.stage === 'review')
    .sort((a,b) => b.times - a.times || weight(b) - weight(a))
  const scheduled = sheets.filter(s => s.stage !== 'review').sort((a,b) => dueDay(a) - dueDay(b))
  const due = scheduled.filter(s => dueDay(s) <= today)
  const later = scheduled.slice(due.length)
  return { retry, due, later, kept, today, stars }
}

export function reviewSheets(reader: string, records: TypingRecord[], access: AccessContext) {
  return reviewShelf(reader, records, access).retry
}

// Demonstrate the format without attributing errors to a new reader.
export function sampleSheets(access: AccessContext): ReviewSheet[] {
  return ['tortoise-and-hare', 'science-6'].flatMap(bookId => {
    const book = getCatalogItem(bookId)
    if (!book || !canOpenBook(book, access)) return []
    const line = loadCatalogPack(book).sentences[0]
    if (!line) return []
    return [{
      bookId, version: book.contentVersion, sentenceId: line.id, times: 0, hits: {}, stage: 'review' as const, at: 0,
      title: book.title, text: line.text, focus: focusAt(line.text, 0),
      image: playImageUrl(extractPanelUrlsFromSentence(line)[0] || book.coverImage),
    }]
  })
}
