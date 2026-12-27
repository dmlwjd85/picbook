import { ReviewLink } from '../ReviewLink'
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import type { PicbookCatalogItem } from '../../data/picbookCatalog'
import { groupBooks, selectGroups, type ShelfGroup } from '../../data/bookGroups'

type Props = {
  books: PicbookCatalogItem[]
  dark?: boolean
  render: (book: PicbookCatalogItem, single: boolean) => ReactNode
}

function groupTitle(group: ShelfGroup) {
  return group.category === 'history' && group.sections.every(s => s.books.every(book => book.grade === 5))
    ? '5학년 한국사' : group.label
}

function TabIcon({ group }: { group: ShelfGroup }) {
  const book = group.sections[0].books[0]
  let paths
  if (book.subject === '과학') {
    paths = <><path d="M8 3h8m-6 0v6L4 18a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 14h10" /><circle cx="11" cy="17.5" r=".6" /></>
  } else if (book.subject === '사회') {
    paths = <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>
  } else if (group.category === 'history') {
    paths = <path d="M2 8q6 0 10-5 4 5 10 5l-2 3H4zM6 11v9m12-9v9M3 20h18m-11 0v-4a2 2 0 0 1 4 0v4" />
  } else if (group.category === 'proverb' || group.category === 'quote') {
    paths = <path d="M7 18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6l-5 3zM10 9v2l-1 2m6-4v2l-1 2" />
  } else {
    paths = <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0 md:size-6">
      {paths}
    </svg>
  )
}

export function BookGroups({ books, dark = false, render }: Props) {
  const [params, setParams] = useSearchParams()
  const { hash, pathname } = useLocation()
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const groups = groupBooks(books)
  const { selected, term, visible, filterName } = selectGroups(groups, params)
  useEffect(() => {
    if (hash === '#books') root.current?.scrollIntoView()
  }, [hash])

  if (!visible.length) return null
  // 이전 교과 전체 주소에서는 두 과목을 한 탭으로 표시한다.
  const tabs = selected ? groups : [{ ...visible[0], key: 'curriculum', label: '교과 전체' }, ...groups]
  const current = selected?.key ?? 'curriculum'
  const single = visible.length === 1 && visible[0].sections.length === 1 && visible[0].sections[0].books.length === 1

  function filter(category: string, section?: string) {
    const next = new URLSearchParams(params)
    next.set('category', category)
    next.delete('semester')
    next.delete('era')
    if (section) next.set(filterName, section)
    setParams(next, { replace: true, preventScrollReset: true })
    if (root.current && root.current.getBoundingClientRect().top < 56) root.current.scrollIntoView()
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const tab = tabs[target]
    document.getElementById(id + tab.key)?.focus({ preventScroll: true })
    if (current !== tab.key) filter(tab.key)
  }

  const muted = dark ? 'text-amber-100/75' : 'text-stone-500'
  const activeStyle = dark ? 'border-amber-300 text-amber-200' : 'border-orange-600 text-orange-700'
  const inactiveStyle = dark ? 'border-transparent text-amber-100/80 hover:text-white' : 'border-transparent text-stone-600 hover:text-orange-700'
  return (
    <div id="books" ref={root} className="scroll-mt-16 sm:scroll-mt-20">
      <ReviewLink school={pathname.startsWith('/school/')} />
      <div className={'sticky top-16 sm:top-20 z-20 pb-3 pt-1 ' + (dark ? 'bg-stone-950' : 'bg-stone-50')}>
        <div role="tablist" aria-label="카테고리"
          className={'flex gap-1 overflow-x-auto border-b ' + (dark ? 'border-white/15' : 'border-stone-200')}>
          {tabs.map((g, index) => {
            const active = current === g.key
            const name = groupTitle(g)
            return (
              <button key={g.key} type="button" role="tab" id={id + g.key} aria-label={name}
                aria-selected={active} aria-controls={id + '-panel'} tabIndex={active ? 0 : -1}
                onKeyDown={event => onKeyDown(event, index)}
                onClick={() => { if (!active) filter(g.key) }}
                className={'flex min-w-[3.25rem] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap border-b-[3px] px-1 py-2 text-sm font-bold transition focus-visible:outline-offset-[-3px] md:min-w-fit md:flex-row md:gap-2 md:px-3 md:py-4 md:text-base ' + (active ? activeStyle : inactiveStyle)}>
                <TabIcon group={g} />
                <span className="hidden md:inline">{name}</span>
                <span className="md:hidden">{name.replace(/^\d+학년 /, '')}</span>
              </button>
            )
          })}
        </div>
        {selected && selected.sections.length > 1 && (
          <div role="group" aria-label={filterName === 'era' ? '시대' : '학기'} className="mt-3 flex flex-wrap gap-1 sm:gap-2">
            {[{ key: '', label: '전체' }, ...selected.sections].map(s => {
              const active = (term?.key ?? '') === s.key
              return (
                <button type="button" key={s.key} aria-pressed={active} onClick={() => filter(current, s.key)}
                  className={'rounded-full px-2.5 py-2 text-xs font-bold sm:px-4 sm:text-sm ' + (active
                    ? dark ? 'bg-amber-200 text-amber-950' : 'bg-stone-900 text-white'
                    : dark ? 'bg-white/10 hover:bg-white/20' : 'bg-stone-200/75 text-stone-700 hover:bg-orange-100')}>
                  {s.label}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <div role="tabpanel" id={id + '-panel'} aria-labelledby={id + current}>
        {visible.map(g => (
          <section key={g.key} aria-label={g.label} className="mb-6">
            <h2 className="flex items-center gap-2 pb-3 pt-1 font-display text-xl sm:text-2xl">
              {groupTitle(g)}
              {term && <span>· {term.label}</span>}
              <span className={'font-sans text-xs font-semibold ' + muted}>{g.sections.reduce((n, s) => n + s.books.length, 0)}권</span>
            </h2>
            {g.sections.map(section => (
              <div key={section.key} className="mb-5">
                {section.label && !term && (
                  <h3 className={'mb-2 flex items-center gap-3 text-sm font-bold ' + muted}>
                    {section.label}<span className="h-px flex-1 bg-current opacity-20" />
                  </h3>
                )}
                <ul className={dark
                  ? 'grid grid-cols-2 gap-4 rounded-xl border-b-8 border-amber-900 bg-black/25 p-3 pb-4 shadow-lg sm:grid-cols-4 sm:p-5'
                  : 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4'}>
                  {section.books.map(book => (
                    <li className={single && !dark ? 'col-span-full min-w-0' : 'min-w-0'} key={book.id}>
                      {render(book, single)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
