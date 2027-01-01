import { getCatalogItem, PICBOOK_CATALOG, type PicbookCatalogItem } from '../data/picbookCatalog'
import { canOpenBook } from './bookAccess'
import { extractPanelUrlsFromSentence } from './extractPanelUrls'
import { loadCatalogPack } from './loadCatalogPack'
import { playImageUrl } from './playImageUrl'
import type { ReviewSheet, reviewShelf } from './reviewBook'
import { earnedTime, type Entry } from './reviewState'

export const subjects = [
  { id: 'science', label: '과학', shape: '로켓' },
  { id: 'social', label: '사회', shape: '돛단배' },
  { id: 'history', label: '한국사', shape: '궁궐' },
  { id: 'fairy-tale', label: '동화', shape: '달토끼' },
  { id: 'proverb', label: '속담', shape: '가오리연' },
] as const

export type Subject = typeof subjects[number]['id']
export const STAR_GOAL = 5

function subjectOf(book?: PicbookCatalogItem) {
  if (book?.category === 'curriculum') {
    const name = book.subject?.trim()
    return name === '과학' ? 'science' : name === '사회' ? 'social' : undefined
  }
  return book?.category
}

export const starSubject = (row: Entry) => subjectOf(getCatalogItem(row.bookId))

// Both devices place the same sentence at the same point, even on a tie.
export function constellations(stars: ReviewSheet[]) {
  const ordered = [...stars].sort((a, b) => earnedTime(a)! - earnedTime(b)! ||
    (a.bookId < b.bookId ? -1 : a.bookId > b.bookId ? 1 :
      a.sentenceId < b.sentenceId ? -1 : a.sentenceId > b.sentenceId ? 1 : 0))
  const groups = subjects.map(subject => {
    const pages = ordered.filter(p => starSubject(p) === subject.id)
    return { ...subject, pages, complete: pages.length >= STAR_GOAL }
  })
  const latest = ordered.length ? starSubject(ordered[ordered.length - 1]) : undefined
  return { groups, completed: groups.filter(g => g.complete).length,
    total: groups.reduce((sum, g) => sum + g.pages.length, 0), latest }
}

// Offer an unstarted sentence even to children who never made a typo.
// Don't consume a bookmark or skip a scheduled check.
type Shelf = ReturnType<typeof reviewShelf> & { access: Parameters<typeof canOpenBook>[1] }
export function nextChallenge(subject: Subject, shelf: Shelf): ReviewSheet | undefined {
  const used = [...shelf.stars, ...shelf.due, ...shelf.retry, ...shelf.later]
  for (const book of PICBOOK_CATALOG) {
    if (book.comingSoon || subjectOf(book) !== subject || !canOpenBook(book, shelf.access)) continue
    const pack = loadCatalogPack(book)
    if (pack.typingStyle !== 'stacked' || !(pack.panelMode || book.id === 'elementary-proverbs')) continue
    const line = pack.sentences.find(s => !used.some(p => p.bookId === book.id && p.sentenceId === s.id))
    if (line) return {
      bookId: book.id, version: book.contentVersion, sentenceId: line.id, times: 0, hits: {},
      stage: 'review', challenge: true, at: 0, title: book.title, text: line.text,
      image: playImageUrl(extractPanelUrlsFromSentence(line)[0] || book.coverImage),
    }
  }
}
