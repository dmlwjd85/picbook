import { PICBOOK_CATEGORIES, categoryLabel } from './picbookCategories'
import type { PicbookCatalogItem as Book } from './picbookCatalog'

export type ShelfGroup = {
  key: string
  category: Book['category']
  label: string
  sections: { key: string; label: string; books: Book[] }[]
}

export function groupKey(book: Book) {
  if (book.category !== 'curriculum') return book.category
  const subject = book.subject?.trim()
  const slug = subject === '과학' ? 'science' : subject === '사회' ? 'social' : subject || 'general'
  return slug + '-' + (book.grade ?? 'all')
}

const termKey = (book: Book) => String(book.semester ?? 'review')

/** 같은 학년·과목에 단원별 팩이 있을 때만 학기와 종합 복습을 나눈다. */
export function groupBooks(books: Book[]): ShelfGroup[] {
  const groups = new Map<string, Book[]>()
  for (const book of books) {
    const key = groupKey(book)
    const existing = groups.get(key)
    if (existing) existing.push(book)
    else groups.set(key, [book])
  }
  const order = (b: Book) => b.category === 'curriculum' ? -1 : PICBOOK_CATEGORIES.findIndex(c => c.id === b.category)
  return [...groups.entries()].sort(([, [a]], [, [b]]) =>
    order(a) - order(b) || (a.grade ?? 0) - (b.grade ?? 0) || (a.subject ?? '').localeCompare(b.subject ?? '', 'ko')
  ).map(([key, list]) => {
    const first = list[0]
    const label = categoryLabel(first.category, first.grade, first.subject)
    const sections = list.some(book => book.semester)
      ? ['1', '2', 'review'].map(term => ({
          key: term,
          label: term === 'review' ? '종합 복습' : term + '학기',
          books: list.filter(b => termKey(b) === term).sort((a, b) => (a.unit ?? 0) - (b.unit ?? 0)),
        })).filter(s => s.books.length)
      : [{ key: '', label: '', books: list }]
    return { key, category: first.category, label, sections }
  })
}

export function selectGroups(groups: ShelfGroup[], params: URLSearchParams) {
  const category = params.get('category')
  const selected = groups.find(g => g.key === category)
  const term = selected?.sections.find(s => s.key === params.get('semester'))
  // 기존 교과 전체 링크도 계속 지원한다.
  const curriculum = category === 'curriculum' ? groups.filter(g => g.category === category) : []
  const visible = selected ? [{ ...selected, sections: term ? [term] : selected.sections }]
    : curriculum.length ? curriculum : groups
  return { selected, term, visible }
}

export function shelfLink(book: Book, member: boolean) {
  const params = new URLSearchParams({ category: groupKey(book) })
  if (book.category === 'curriculum') params.set('semester', termKey(book))
  return (member ? '/bookshelf?' : '/?') + params + '#books'
}
