import { useEffect, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import type { PicbookCatalogItem } from '../../data/picbookCatalog'
import { groupBooks, selectGroups } from '../../data/bookGroups'

type Props = {
  books: PicbookCatalogItem[]
  dark?: boolean
  render: (book: PicbookCatalogItem) => ReactNode
}

export function BookGroups({ books, dark = false, render }: Props) {
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const groups = groupBooks(books)
  const { selected, term, visible, filterName } = selectGroups(groups, params)
  useEffect(() => {
    if (hash === '#books') document.getElementById('books')?.scrollIntoView()
  }, [hash])

  function filter(category?: string, section?: string) {
    const next = new URLSearchParams(params)
    if (category) next.set('category', category)
    else next.delete('category')
    next.delete('semester')
    next.delete('era')
    if (section) next.set(filterName, section)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const active = (key: string) => visible !== groups && visible.some(item => item.key === key)
  const chip = (active: boolean) => 'rounded-full px-3.5 py-2 text-sm font-bold transition ' + (active
    ? dark ? 'bg-amber-200 text-amber-950' : 'bg-stone-900 text-white'
    : dark ? 'bg-white/10 hover:bg-white/20' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50')
  const muted = dark ? 'text-amber-100/70' : 'text-stone-500'
  return (
    <div id="books" className="scroll-mt-20">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-display text-2xl">{dark ? '읽을 수 있는 픽북' : '픽북 고르기'}</h2>
        <div role="group" aria-label="카테고리" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={visible === groups} onClick={() => filter()} className={chip(visible === groups)}>전체</button>
          {groups.map(g => (
            <button key={g.key} type="button" aria-pressed={active(g.key)}
              className={chip(active(g.key))} onClick={() => filter(g.key)}>{g.label}</button>
          ))}
        </div>
      </div>
      {visible.map(g => (
        <section key={g.key} aria-label={g.label} className="mt-7">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h3 className="flex items-center gap-2 font-display text-xl">
              <span className="h-5 w-1.5 rounded-full bg-orange-500" />
              {g.category === 'history' && g.sections.some(s => s.books.some(b => b.grade === 5)) ? '5학년 한국사' : g.label}
              <span className={'font-sans text-xs font-medium ' + muted}>{g.sections.reduce((n,s) => n + s.books.length, 0)}권</span>
            </h3>
            {selected && selected.sections.length > 1 && (
              <div role="group" aria-label={filterName === 'era' ? '시대' : '학기'} className={'flex flex-wrap gap-x-4 text-sm font-bold ' + muted}>
                {[{ key: '', label: '모두 보기' }, ...selected.sections].map(s => (
                  <button type="button" key={s.key} aria-pressed={(term?.key ?? '') === s.key}
                    className={'border-b-2 py-1 ' + ((term?.key ?? '') === s.key
                      ? dark ? 'border-amber-300 text-amber-200' : 'border-orange-600 text-orange-700'
                      : 'border-transparent hover:underline')}
                    onClick={() => filter(g.key, s.key)}>{s.label}</button>
                ))}
              </div>
            )}
          </div>
          {g.sections.map(section => (
            <div key={section.key} className="mt-3">
              {section.label && !term && (
                <h4 className={'mb-2 flex items-center gap-3 text-sm font-bold ' + muted}>
                  {section.label}<span className="h-px flex-1 bg-current opacity-20" />
                </h4>
              )}
              <ul className={dark
                ? 'grid grid-cols-2 gap-4 rounded-xl border-b-8 border-amber-900 bg-black/25 p-3 pb-4 shadow-lg sm:grid-cols-4 sm:p-5'
                : 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4'}>
                {section.books.map(book => <li className="min-w-0" key={book.id}>{render(book)}</li>)}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
