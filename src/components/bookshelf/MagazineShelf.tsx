import { BookGroups } from '../site/BookGroups'
import { useShelfBooks } from '../../lib/bookAccess'
import { MagazineCover } from './MagazineCover'

type Props = {
  onOpenBook: (bookId: string) => void
  onGoStore: () => void
}

/** 개인 서재 — 매거진이 딱 맞게 진열된 선반 */
export function MagazineShelf({ onOpenBook, onGoStore }: Props) {
  const books = useShelfBooks()

  return (
    <section>
      {books.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-700/50 bg-amber-950/30 px-6 py-14 text-center">
          <p className="text-sm font-medium text-amber-100">아직 보관함이 비어 있어요</p>
          <p className="mt-2 text-xs leading-relaxed text-amber-300/80">
            책장에서 마음에 드는 그림책을 골라 보세요.
          </p>
          <button
            type="button"
            onClick={onGoStore}
            className="mt-5 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-bold text-amber-50 shadow-md hover:bg-amber-600"
          >
            책장 둘러보기
          </button>
        </div>
      ) : (
        <BookGroups books={books} dark render={book => (
          <MagazineCover book={book} onOpen={() => onOpenBook(book.id)} size="lg" />
        )} />
      )}
    </section>
  )
}
