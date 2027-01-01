import { BichumHome } from './BichumHome'
import { readerLabel } from '../../lib/familyProfile'
import { openSchool } from '../../school/open'
import { useState } from 'react'
import { playgroundReturn } from '../../lib/playgroundEntry'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { BICHUM_HOME } from '../../lib/cutover'
import { usePlaySessionStore } from '../../state/playSessionStore'
import { useUserAccountStore } from '../../state/userAccountStore'
import { useCanEdit } from '../RequireAdmin'

const MENU = [
  { to: '/', label: '픽쳐북', end: true },
  { to: '/bookshelf', label: '내 보관함' },
  { to: '/school/', label: '코드 등록' },
  { to: '/ranking', label: '랭킹' },
  { to: '/mypage', label: '내 기록' },
]

/** 모든 일반 화면 위에 놓이는 상단 메뉴 */
export function SiteHeader() {
  const { pathname, search } = useLocation()
  const entry = pathname === '/login' || pathname === '/signup' ? playgroundReturn(search)?.query ?? '' : ''
  const account = useUserAccountStore((s) => s.getActiveAccount())
  const logout = useUserAccountStore((s) => s.logout)
  const clearSession = usePlaySessionStore((s) => s.clearSession)
  const canManage = useUserAccountStore((s) => s.isAdmin) && account && !account.uid.startsWith('local:')
  const canEdit = useCanEdit()
  const [open, setOpen] = useState(false)

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-full px-3 py-2 text-[15px] font-bold transition ${
      isActive ? 'bg-blue-300/15 text-white ring-1 ring-inset ring-sky-200/40' : 'text-indigo-100 hover:bg-white/10'
    }`

  const onLogout = () => {
    clearSession()
    void logout().then(() => window.location.replace(BICHUM_HOME))
  }

  const menu = (
    <>
      <a href={BICHUM_HOME} className={linkClass({ isActive: false })} onClick={() => setOpen(false)}>
        통합 홈
      </a>
      {MENU.map((m) => (
        <NavLink key={m.to} to={m.to} end={m.end} className={linkClass} onClick={() => setOpen(false)}>
          {m.label}
        </NavLink>
      ))}
      <button type="button" onClick={() => { setOpen(false); openSchool('', true) }}
        className="whitespace-nowrap rounded-full px-3 py-2 text-left text-[15px] font-bold text-[#ffdf9d] hover:bg-white/10">비춤 사전</button>
      {canManage && <NavLink to="/members" className={linkClass} onClick={()=>setOpen(false)}>회원 관리</NavLink>}
      {canManage && <NavLink to="/stats" className={linkClass} onClick={()=>setOpen(false)}>통계</NavLink>}
      {canEdit ? (
        <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>
          편집 · 검수
        </NavLink>
      ) : null}
    </>
  )

  return (
    <header className="sticky top-0 z-30 border-b border-indigo-100/15 bg-[#08112b] bg-gradient-to-r from-[#08112b] via-[#111d40] to-[#080f29] text-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-1 px-2 min-[366px]:px-4 sm:h-20 sm:gap-3 sm:px-[3.3%]">
        <BichumHome />
        <nav className="hidden items-center gap-1 xl:flex" aria-label="주 메뉴">
          {menu}
        </nav>
        <div className="flex items-center gap-1 whitespace-nowrap sm:gap-2">
          {account ? (
            <>
              <span className="hidden max-w-28 truncate text-sm font-semibold text-indigo-100 sm:inline">{readerLabel(account.uid) ?? account.name}님</span>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-full border border-indigo-100/30 px-3 py-2 text-sm font-bold hover:bg-white/10"
              >
                로그아웃
              </button>
            </>
          ) : (
            <>
              <Link to={'/login' + entry} className="rounded-full px-1 py-2 text-[13px] font-bold hover:bg-white/10 sm:px-3 sm:text-sm">
                로그인
              </Link>
              <Link to={'/signup' + entry} className="rounded-full border border-amber-200/55 bg-white/10 px-2 py-2 text-[13px] font-bold text-amber-100 hover:bg-white/20 sm:px-4 sm:text-sm">
                회원가입
              </Link>
            </>
          )}
          <button
            type="button"
            className="size-9 rounded-full border border-indigo-100/30 text-base font-bold hover:bg-white/10 xl:hidden"
            aria-expanded={open}
            aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="flex max-h-[75dvh] flex-col gap-1 overflow-y-auto border-t border-white/15 px-4 py-2 xl:hidden" aria-label="주 메뉴">
          {menu}
        </nav>
      ) : null}
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-stone-500">
        <p>
          <span className="font-display text-base text-orange-600">비춤 픽쳐북</span> · 따라 쓰면 그림책이 완성돼요
        </p>
        <p>학생용 타자 · 읽기 연습</p>
      </div>
    </footer>
  )
}

/** 일반 화면 공통 틀 */
export function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  )
}
