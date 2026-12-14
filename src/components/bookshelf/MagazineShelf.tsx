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
            이용권을 등록하면 그 분류의 픽북이
            <br />
            여기에 모두 열립니다.
          </p>
          <button
            type="button"
            onClick={onGoStore}
            className="mt-5 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-bold text-amber-50 shadow-md hover:bg-amber-600"
          >
            이용권 보기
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
