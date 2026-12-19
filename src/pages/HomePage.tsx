import { PicbookWelcome } from '../components/PicbookWelcome'
import { Link } from 'react-router-dom'
import { picbookTrial } from '../lib/trial'
import sail from '../assets/trial/sail.webp'
import { BookCard } from '../components/site/BookCard'
import { RankingTable } from '../components/site/RankingTable'
import { SiteLayout } from '../components/site/SiteHeader'
import { TypingDemoShowcase } from '../components/TypingDemoShowcase'
import { getEditableCatalogItems } from '../data/picbookCatalog'
import { BookGroups } from '../components/site/BookGroups'
import { canOpenBook, useAccessContext } from '../lib/bookAccess'
import { useCustomPicbookStore } from '../state/customPicbookStore'
import { useUserAccountStore } from '../state/userAccountStore'

const STEPS = [
  { n: '1', title: '문장을 따라 써요', body: '화면에 나온 문장을 키보드로 그대로 따라 씁니다.' },
  { n: '2', title: '그림이 바뀌어요', body: '쓰는 만큼 장면이 차례로 나타나 이야기가 이어집니다.' },
  { n: '3', title: '기록이 쌓여요', body: '타수와 정확도가 남고, 책마다 랭킹에 도전할 수 있어요.' },
]

export default function HomePage() {
  const account = useUserAccountStore((s) => s.getActiveAccount())
  const access = useAccessContext()
  useCustomPicbookStore((s) => s.books)
  const books = getEditableCatalogItems()
  const rankingBook = books.find((b) => b.category === 'proverb') ?? books[0]

  return (
    <SiteLayout>
      <section className="mx-auto max-w-6xl px-3 pb-5 pt-3 sm:px-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="font-display text-xl text-slate-900 sm:text-2xl">어떤 책을 써 볼까요?</h1>
          <PicbookWelcome />
        </div>
        {!account && (
          <Link to={picbookTrial} className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-2 pr-4 text-sm font-bold text-amber-950 hover:bg-amber-100 sm:text-base">
            <img src={sail} alt="" className="h-12 w-16 rounded-xl object-cover sm:h-14 sm:w-28" />
            <span className="break-keep">
              가입 없이 체험해 보기
              <span className="block text-xs font-medium text-amber-900 sm:text-sm">별빛 호수 · 두 문장 쓰기</span>
            </span>
            <span aria-hidden className="ml-auto text-2xl">→</span>
          </Link>
        )}
        <BookGroups books={books} render={(book, single) => <BookCard book={book} single={single} open={canOpenBook(book, access)} />} />
      </section>

      {/* 이용 안내 */}
      <section className="border-b border-stone-200 bg-gradient-to-b from-orange-50 to-stone-50">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-2 md:py-14">
          <div>
            <h2 className="font-display text-4xl leading-tight text-stone-900 sm:text-5xl">
              따라 쓰면
              <br />
              <span className="text-orange-600">그림책</span>이 완성돼요
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-stone-600">
              비춤 동화를 제외한 모든 그림책은 가입 없이 끝까지 읽고 쓸 수 있어요.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#books" className="rounded-xl bg-stone-900 px-5 py-3 text-base font-bold text-white hover:bg-stone-700">
                픽쳐북 고르기 ↑
              </a>
              {account ? (
                <Link to="/bookshelf" className="rounded-xl bg-orange-600 px-6 py-3 text-base font-bold text-white shadow hover:bg-orange-700">
                  내 보관함 열기
                </Link>
              ) : (
                <Link to={picbookTrial} className="rounded-xl bg-orange-600 px-6 py-3 text-base font-bold text-white shadow hover:bg-orange-700">
                  바로 체험하기
                </Link>
              )}
              {account ? (
                <Link to="/school/" className="rounded-xl border border-stone-300 bg-white px-6 py-3 text-base font-bold text-stone-800 hover:bg-stone-50">
                  코드 등록
                </Link>
              ) : (
                <Link to="/signup" className="rounded-xl border border-stone-300 bg-white px-6 py-3 text-base font-bold text-stone-800 hover:bg-stone-50">
                  회원가입
                </Link>
              )}
            </div>
          </div>
          <TypingDemoShowcase className="w-full" />
        </div>
      </section>

      {/* 연습 방법 */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="font-display text-2xl text-stone-900">이렇게 연습해요</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-2xl border border-stone-200 bg-white p-5">
              <span className="font-display text-3xl text-orange-600">{s.n}</span>
              <h3 className="mt-1 text-base font-bold text-stone-900">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 랭킹 미리 보기 */}
      {rankingBook ? (
        <section className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-3xl px-4 py-10">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-display text-2xl text-stone-900">「{rankingBook.title}」 랭킹</h2>
              <Link to="/ranking" className="text-sm font-bold text-orange-700 hover:underline">
                전체 랭킹 →
              </Link>
            </div>
            <div className="mt-4">
              <RankingTable bookId={rankingBook.id} top={5} />
            </div>
          </div>
        </section>
      ) : null}
    </SiteLayout>
  )
}
