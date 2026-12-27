import { useReadingPlace } from '../../hooks/useReadingPlace'
import { isMalbitStory } from '../../lib/bookAccess'
import { Link } from 'react-router-dom'
import type { PicbookCatalogItem } from '../../data/picbookCatalog'

/** 책 한 권 카드 — 열 수 있으면 "읽기", 아니면 "체험하기" */
export function BookCard({ book, open, single, school=false }: { school?:boolean; book: PicbookCatalogItem; open: boolean; single: boolean }) {
  const position = useReadingPlace(book, open)
  return (
    <Link
      to={(school ? '/school/books/' : '/play/')+book.id}
      className={'group flex h-full overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ' + (single ? 'flex-col sm:flex-row' : 'flex-col')}
    >
      <div className={'relative aspect-[3/2] bg-stone-200 ' + (single ? 'sm:w-2/5 sm:self-center' : '')}>
        <img src={book.coverImage} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        {school || !isMalbitStory(book) ? (
          <span className="absolute right-2 top-2 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
            무료
          </span>
        ) : null}
      </div>
      <div className={'flex flex-1 flex-col ' + (single ? 'justify-center p-4 sm:p-6 lg:p-10' : 'p-2.5 sm:p-3')}>
        <p className={'break-keep font-bold text-stone-900 ' + (single ? 'text-xl lg:text-2xl' : 'text-sm sm:text-base')}>
          {book.unit && <span className="mr-1.5 text-orange-700">{book.unit}단원</span>}
          {book.chapter && <span className="mr-1.5 text-orange-700">{book.chapter}장</span>}{book.title}
        </p>
        <p className={'leading-relaxed text-stone-600 ' + (single ? 'mt-2 break-keep text-sm lg:text-base' : 'mt-1 line-clamp-3 flex-1 text-xs sm:line-clamp-2 sm:text-sm')}>{book.blurb}</p>
        <span
          className={`mt-3 inline-flex w-fit rounded-lg px-3 py-1.5 text-xs font-bold ${
            open ? 'bg-orange-600 text-white' : 'border border-orange-600 text-orange-700'
          }`}
        >
          {position > 0 ? `${position + 1}번째부터 이어 쓰기` : open ? '읽기 →' : '체험하기 →'}
        </span>
      </div>
    </Link>
  )
}
