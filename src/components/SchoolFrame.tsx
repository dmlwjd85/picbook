import { Link, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useUserAccountStore } from '../state/userAccountStore'
import { usePlaySessionStore } from '../state/playSessionStore'
import { OFFICIAL_ORIGIN } from '../lib/hosts'
import '../pages/School.css'

export default function SchoolFrame({
  children,
  restoring = false,
}: {
  children: ReactNode
  restoring?: boolean
}) {
  const account = useUserAccountStore((s) => (restoring ? null : s.getActiveAccount()))
  const logout = useUserAccountStore((s) => s.logout)
  const navigate = useNavigate()
  return (
    <main className="sc-page">
      <header className="sc-top">
        <div className="sc-brand">
          <a href={OFFICIAL_ORIGIN + '/'} title="비춤넷 홈">
            <b>✦ 비춤 어휘 · 비춤 픽쳐북</b>
          </a>
          <Link to="/school/" title="학교용 첫 화면">
            <span>학교용</span>
          </Link>
        </div>
        {account ? (
          <button
            onClick={async () => {
              usePlaySessionStore.getState().clearSession()
              await logout()
              navigate('/school/', { replace: true })
            }}
          >
            로그아웃
          </button>
        ) : (
          <Link to="/school/login">로그인</Link>
        )}
      </header>
      {children}
    </main>
  )
}
