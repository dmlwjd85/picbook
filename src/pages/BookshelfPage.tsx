import { Link, useNavigate } from 'react-router-dom'
import { MagazineShelf } from '../components/bookshelf/MagazineShelf'
import { SiteHeader } from '../components/site/SiteHeader'
import { useStaffPreview } from '../lib/bookAccess'
import { readerLabel } from '../lib/familyProfile'
import { useUserAccountStore } from '../state/userAccountStore'

/** 내 보관함 — 이용권으로 열린 책과 무료 책 */
export default function BookshelfPage() {
  const navigate = useNavigate()
  const activeAccount = useUserAccountStore((s) => s.getActiveAccount())
  const profileName = readerLabel(activeAccount?.uid) ?? activeAccount?.name
  const staff = useStaffPreview()

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <SiteHeader />
      <div className="relative flex-1 bg-stone-950 text-amber-50">
        <div className="relative mx-auto max-w-6xl px-3 pb-8 pt-4 sm:px-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl sm:text-2xl">{profileName ? `${profileName}님의 보관함` : '보관함'}</h1>
              <p className="mt-1 hidden text-sm text-amber-200/75 sm:block">
                {staff ? '관리자 미리보기 — 모든 픽북을 열어볼 수 있어요' : '이용권으로 열린 픽북과 무료 픽북이 모여 있어요'}
              </p>
            </div>
            <Link
              to="/passes"
              className="shrink-0 rounded-lg bg-orange-600 px-3 py-2 text-xs sm:text-sm font-bold text-white shadow hover:bg-orange-500"
            >
              이용권으로 더 열기
            </Link>
          </div>
          <div className="mt-3">
            <MagazineShelf onOpenBook={(id) => navigate(`/play/${id}`)} onGoStore={() => navigate('/passes')} />
          </div>
        </div>
      </div>
    </div>
  )
}
