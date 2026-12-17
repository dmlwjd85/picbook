import { useMemo, useState } from 'react'
import { RankingTable } from '../components/site/RankingTable'
import { SiteLayout } from '../components/site/SiteHeader'
import { getEditableCatalogItems } from '../data/picbookCatalog'
import { groupBooks } from '../data/bookGroups'
import { RANKING_MIN_ACCURACY } from '../lib/typingRecords'
import { useCustomPicbookStore } from '../state/customPicbookStore'

export default function RankingPage() {
  const customBooks = useCustomPicbookStore((s) => s.books)
  const books = useMemo(() => getEditableCatalogItems(), [customBooks])
  const [bookId, setBookId] = useState(books[0]?.id ?? '')

  return (
    <SiteLayout>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl text-stone-900">랭킹</h1>
        <p className="mt-2 text-sm text-stone-600">
          책마다 한 문장에서 낸 가장 빠른 타수로 겨뤄요. 정확도 {RANKING_MIN_ACCURACY}% 이상인 기록만 올라갑니다.
        </p>
        <label className="mt-5 flex flex-wrap items-center gap-3 text-sm font-bold">
          픽쳐북 고르기
          <select className="max-w-full rounded-lg border border-stone-300 bg-white p-2.5"
            value={bookId} onChange={e => setBookId(e.target.value)}>
            {groupBooks(books).map(group => (
              <optgroup key={group.key} label={group.label}>
                {group.sections.flatMap(s => s.books.map(b => (
                  <option key={b.id} value={b.id}>
                    {s.label && s.label + ' · '}{b.unit && b.unit + '단원 '}{b.chapter && b.chapter + '장 '}{b.title}
                  </option>
                )))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="mt-5">{bookId ? <RankingTable bookId={bookId} /> : null}</div>
      </div>
    </SiteLayout>
  )
}
