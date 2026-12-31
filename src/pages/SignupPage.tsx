import { currentVisit } from '../lib/inflow'
import { setMeasuring } from '../lib/guestKey'
import { useGoogleAvailable } from '../hooks/useGoogleAvailable'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { wordverseHome } from '../lib/trial'
import { reviewDeviceStudy } from '../lib/deviceStudy'
import SchoolFrame from '../components/SchoolFrame'
import { SiteLayout } from '../components/site/SiteHeader'
import { LOGIN_ID_HINT, NICKNAME_HINT, PASSWORD_HINT } from '../lib/accountRules'
import { useDiaryReturn } from './useDiaryReturn'
import { usePlaygroundReturn } from './usePlaygroundReturn'
import { useUserAccountStore } from '../state/userAccountStore'
import { LocalModeNotice, fieldClass } from './LoginPage'

export default function SignupPage({ school = false }: { school?: boolean }) {
  const available = useGoogleAvailable()
  const Frame = school ? SchoolFrame : SiteLayout
  const navigate = useNavigate()
  const { search } = useLocation()
  const fromUniverse = !school && new URLSearchParams(search).get('universe') === '1'
  const from = school ? '/school/' : '/together'
  const sessionKey = useUserAccountStore((s) => s.sessionKey)
  const register = useUserAccountStore((s) => s.register)

  const [loginId, setLoginId] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [track, toggleTrack] = useState(() => !!currentVisit())
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const playground = usePlaygroundReturn(school ? '' : search, sessionKey, loading)
  const diary = useDiaryReturn(school ? '' : search, sessionKey, loading)
  if (sessionKey && !loading && !playground && !diary) return <Navigate to={from} replace />

  const loginUrl = school ? '/school/login' : '/login' + (playground?.query ?? (diary ? '?from=diary' : fromUniverse ? '?universe=1' : ''))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('비밀번호가 서로 달라요. 다시 확인해 주세요.')
      return
    }
    if (!agreed) {
      setError('아래 안내를 읽고 동의에 표시해 주세요.')
      return
    }
    setLoading(true)
    void register(loginId, nickname, password).then((result) => {
      setLoading(false)
      if (!result.ok) setError(result.error)
      else if (diary) return
      else if (playground) {
        if (useUserAccountStore.getState().sessionKey?.startsWith('local:'))
          setError('놀이터에 들어가려면 비춤 통합 계정으로 로그인해 주세요.')
      } else if (fromUniverse) window.location.assign(wordverseHome + '?start=1')
      else if (!reviewDeviceStudy(from, useUserAccountStore.getState().sessionKey))
        navigate(from, { replace: true })
    })
  }

  return (
    <Frame>
      <div className="mx-auto w-full max-w-md px-4 py-12">
        <h1 className="font-display text-3xl text-stone-900">회원가입</h1>
        <p className="mt-2 text-sm text-stone-600">
          {diary ? '비춤 통합 계정을 만들면 쨈 교실로 돌아가요. 이미 가입했다면 로그인해 주세요.' : playground ? '이 창에서 가입하면 방금 마친 게임 기록을 새 계정에 저장해요. 기존 회원은 로그인 후 받을 아이를 고를 수 있어요.' : school
            ? '가입 후 선생님이 준 코드를 등록해 주세요. 실명 대신 별명을 써요.'
            : '하나의 아이디로 비춤 어휘와 픽쳐북을 이용하고 학습 기록을 이어 가요.'}
        </p>
        {available && <Link state={{ from }} to={loginUrl + (loginUrl.includes('?') ? '&' : '?') + 'google=1'}
          className="mt-5 block rounded-xl border border-stone-300 bg-white py-3 text-center text-sm font-bold text-stone-800 hover:bg-stone-50">
          Google로 계속하기
        </Link>}
        <form
          onSubmit={onSubmit}
          className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <label className="block text-sm font-semibold text-stone-700">
            {school ? '아이디' : '비춤 통합 아이디'} <span className="font-normal text-stone-500">· {LOGIN_ID_HINT}</span>
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={16}
              className={fieldClass}
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-stone-700">
            닉네임{' '}
            <span className="font-normal text-stone-500">
              · {school ? '2~10자 (실명은 쓰지 마세요)' : NICKNAME_HINT}
            </span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={10}
              className={fieldClass}
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-stone-700">
            비밀번호 <span className="font-normal text-stone-500">· {PASSWORD_HINT}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              className={fieldClass}
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-stone-700">
            비밀번호 확인
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              className={fieldClass}
            />
          </label>

          <div className="mt-5 rounded-xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-600">
            <p className="font-bold text-stone-800">비춤이 저장하는 정보</p>
            <p className="mt-1">
              아이디, 닉네임, 타자 기록, 이용권을 저장해요. 아이를 등록하면 별명과 학습 기록도 저장해요.
              별명에는 실명을 쓰지 마세요.
            </p>
            <p className="mt-1">비밀번호를 잊으면 되찾을 수 없으니 꼭 기억해 주세요.</p>
            {track && <p className="mt-2">가입 시 유입처와 경로 유형, 첫 화면의 종류를 기록해요. <button type="button" className="underline" onClick={() => { setMeasuring(false); toggleTrack(false) }}>이 기기에서 통계 끄기</button></p>}
            <label className="mt-3 flex items-start gap-2 text-sm font-semibold text-stone-800">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5"
              />
              <span>위 내용에 동의해요. 만 14세 미만이면 보호자와 함께 가입하고 동의를 받았어요.</span>
            </label>
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className="mt-5 w-full rounded-xl bg-orange-600 py-3.5 text-base font-bold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {loading ? '만드는 중…' : school ? '가입하고 코드 등록하기' : '가입하기'}
          </button>
        </form>
        {playground ? (
          <a className="mt-3 block rounded-xl border border-stone-300 py-3 text-center text-sm font-bold text-stone-700 hover:bg-stone-50" href="/playground/">
            다른 게임 맛보기
          </a>
        ) : <Link
          to={school ? '/school/' : '/together'}
          className="mt-3 block rounded-xl border border-stone-300 py-3 text-center text-sm font-bold text-stone-700 hover:bg-stone-50"
        >
          회원가입 없이 체험해 보기
        </Link>}
        <LocalModeNotice />
        <p className="mt-6 text-center text-sm text-stone-600">
          이미 계정이 있나요?{' '}
          <Link
            state={{ from }}
            to={loginUrl}
            className="font-bold text-orange-700 hover:underline"
          >
            로그인
          </Link>
        </p>
      </div>
    </Frame>
  )
}
