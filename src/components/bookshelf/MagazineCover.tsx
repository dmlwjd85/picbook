import { useReadingPlace } from '../../hooks/useReadingPlace'
import type { PicbookCatalogItem } from '../../data/picbookCatalog'

type Props = {
  book: PicbookCatalogItem
  onOpen: () => void
  size?: 'md' | 'lg'
}

/** 매거진 한 권 — 표지가 정면으로 진열된 형태 */
export function MagazineCover({ book, onOpen, size = 'md' }: Props) {
  const position = useReadingPlace(book, true)
  const sizeClass = size === 'lg' ? 'w-full' : 'w-[7.75rem] sm:w-[8.5rem]'

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative ${sizeClass} shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-950`}
    >
      <div className="relative z-10 aspect-[3/2] overflow-hidden rounded-lg bg-stone-900 shadow-[0_8px_24px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.08)_inset] ring-1 ring-black/40 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_14px_32px_rgba(0,0,0,0.5)]">
        <img
          src={book.coverImage}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-white/20 to-transparent opacity-60"
          aria-hidden
        />
      </div>
      <p className="mt-2 text-sm font-bold text-amber-50">{book.unit ? book.unit + '단원 · ' : ''}{book.title}</p>
      {position > 0 ? (
        <p className="mt-0.5 text-xs font-bold text-amber-300">{position + 1}번째부터 이어 쓰기</p>
      ) : <p className="mt-0.5 line-clamp-1 text-xs text-amber-100/80">{book.subtitle}</p>}
    </button>
  )
}
