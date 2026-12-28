import { useGoogleAvailable } from '../hooks/useGoogleAvailable'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { wordverseHome } from '../lib/trial'
import { validateNickname } from '../lib/accountRules'
import { googleOnly, maskedId, rememberedIds } from '../lib/loginHints'
import { cancelGoogle, finishGoogleSignup, googleError, googleLogin, type PendingGoogle } from '../lib/googleSignIn'
import { GoogleButton } from '../components/GoogleAccount'
import { reviewDeviceStudy } from '../lib/deviceStudy'
import SchoolFrame from '../components/SchoolFrame'
import { SiteLayout } from '../components/site/SiteHeader'
import { isFirebaseEnabled } from '../lib/firebase'
import { guestOffers, practiceStars } from '../lib/gameProgress'
import { useDiaryReturn } from './useDiaryReturn'
import { usePlaygroundReturn } from './usePlaygroundReturn'
import { useUserAccountStore } from '../state/userAccountStore'

export const fieldClass =
  'mt-1.5 w-full rounded-xl border border-stone-300 px-4 py-3 text-base text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200'

export function LocalModeNotice() {
  if (isFirebaseEnabled()) return null
  return (
    <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
      지금은 체험 모드예요. 계정이 이 기기에만 저장되고, 다른 기기에서는 로그인할 수 없어요.
    </p>
  )
}

export default function LoginPage({ school = false }: { school?: boolean }) {
  const available = useGoogleAvailable()
  const Frame = school ? SchoolFrame : SiteLayout
  const navigate = useNavigate()
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const universe = !school && params.get('universe') === '1'
  const from = school ? '/school/'
    : ((location.state as { from?: string } | null)?.from ?? (params.get('from') === 'lab' ? '/together' : '/bookshelf'))
  const sessionKey = useUserAccountStore(s => s.sessionKey)
  const account = useUserAccountStore(s => s.getActiveAccount())
  const login = useUserAccountStore(s => s.login)
  const [ids] = useState(() => rememberedIds(Object.values(useUserAccountStore.getState().accounts)))
  const [mode, setMode] = useState<'login' | 'find' | 'google'>(
    params.get('find') === '1' ? 'find' : params.get('google') === '1' && isFirebaseEnabled() ? 'google' : 'login',
  )
  const find = mode === 'find'
  const [selected, setSelected] = useState(0)
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState<PendingGoogle | null>(null)
  const [nickname, setNickname] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [continued, setContinued] = useState(false)
  const [closed] = useState(() => {
    // Signing out can mount a login route before the final document loads.
    if (params.get('after') !== 'closure') return null
    try { return sessionStorage.getItem('bichum:closure-result') } catch { return null }
  })
  useEffect(() => {
    if (closed) sessionStorage.removeItem('bichum:closure-result')
  }, [closed])
  const [guestFamily, setGuestFamily] = useState('')
  const showId = find && !continued && !!account && !loading
  const playground = usePlaygroundReturn(school ? '' : location.search, sessionKey, loading || showId)
  const diary = useDiaryReturn(school ? '' : location.search, sessionKey, loading || showId)
  const goToUniverse = universe && !playground && !diary
  const back = () => {
    setError('')
    setPassword('')
    setMode('login')
  }

  function afterLogin() {
    const uid = useUserAccountStore.getState().sessionKey
    if (!school && !playground && !diary && uid && !uid.startsWith('local:') && (guestOffers(uid).length || practiceStars())) {
      setGuestFamily(uid)
      return
    }
    proceed()
  }

  function proceed() {
    const uid = useUserAccountStore.getState().sessionKey
    if (diary) {
      setContinued(true)
    } else if (playground) {
      if (uid?.startsWith('local:')) setError('놀이터에 들어가려면 비춤 통합 계정으로 로그인해 주세요.')
      else setContinued(true)
    } else if (goToUniverse) {
      window.location.replace(wordverseHome + '?start=1')
    } else if (!reviewDeviceStudy(from, uid)) {
      navigate(from, { replace: true })
    }
  }

  if (guestFamily && sessionKey === guestFamily && !loading) return (
    <Frame>
      <div className="mx-auto max-w-md px-5 py-12">
        <h1 className="font-display text-2xl text-stone-900">비회원으로 놀던 기록이 있어요</h1>
        <p className="mt-3 leading-relaxed text-stone-600">놀이터에서 게임마다 받을 아이를 고를 수 있어요. 원래 하던 게임 기록은 그대로 남아요.</p>
        <a className="mt-6 block rounded-xl bg-orange-600 py-3 text-center font-bold text-white" href="/playground/?guest=review">받을 아이 고르기</a>
        <button className="mt-2 w-full py-3 font-bold text-stone-700" onClick={() => { setGuestFamily(''); proceed() }}>나중에</button>
      </div>
    </Frame>
  )

  if (sessionKey && !loading && !playground && !diary && !showId && !goToUniverse) return <Navigate to={from} replace />

  async function run(task: () => Promise<void>) {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      await task()
    } catch (e) {
      setError(googleError(e))
    } finally {
      setLoading(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      const result = await login(find ? ids[selected] : loginId, password)
      if (!result.ok) return setError(result.error)
      setPassword('')
      if (!find) afterLogin()
    })
  }

  function google() {
    void run(async () => {
      setPassword('')
      const next = await googleLogin()
      if (next) setPending(next)
      else if (!find) afterLogin()
    })
  }

  const mainButton = 'mt-5 w-full rounded-xl bg-orange-600 py-3.5 text-base font-bold text-white hover:bg-orange-700 disabled:opacity-60'
  const textButton = 'py-2 text-sm font-bold text-orange-700 hover:underline'
  const title = pending ? (find ? '연결된 아이디가 없어요' : '비춤이 처음인가요?')
    : showId ? '내 계정 확인' : find ? '아이디 찾기' : school ? '우리 교실 로그인' : '비춤 통합 로그인'
  return (
    <Frame>
      <div className="mx-auto w-full max-w-md px-4 py-8 sm:py-12">
        <h1 className="font-display text-3xl text-stone-900">{title}</h1>
        {closed && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-emerald-900">
          {closed === 'done' ? '비춤 회원 탈퇴가 완료됐어요.' : '탈퇴를 접수했어요. 서버에서 남은 기록을 정리하고 있어요.'}
        </p>}
        {!pending && !showId && <p className="mt-2 text-sm leading-relaxed text-stone-600">
          {find ? '이 브라우저에 남은 아이디를 골라 비밀번호를 확인하면 전체 아이디가 보여요.'
            : diary ? '비춤 계정으로 로그인하면 쨈 교실로 돌아가요.' : playground ? '놀이터로 돌아가면 방금 한 게임을 원하는 아이에게 남길 수 있어요.' : universe ? '로그인하면 비춤 어휘에서 탐험을 이어 가요.'
              : '비춤 어휘와 픽쳐북은 같은 계정으로 이용해요.'}
        </p>}
        <div className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6" aria-busy={loading}>
          {showId || (goToUniverse && account && !loading) ? <>
            <p className="text-sm text-stone-600">{googleOnly(account.loginId) ? 'Google로 가입한 계정이에요. 다음에도 Google로 로그인해 주세요.' : '내 비춤 통합 아이디'}</p>
            {!googleOnly(account.loginId) && <p className="mt-2 break-all text-2xl font-bold text-orange-700">{account.loginId}</p>}
            <button className={mainButton} onClick={proceed}>{goToUniverse ? '비춤 어휘로 돌아가기' : '계속하기'}</button>
          </> : pending ? <>
            <p className="text-sm leading-relaxed text-stone-700">이 Google 계정에 연결된 비춤 기록이 없어요. 기존 회원은 아이디로 로그인한 뒤 <strong>내 기록 → Google 계정 연결</strong>을 선택해 주세요.</p>
            <button className={textButton} disabled={loading} onClick={() => void run(async () => {
              await cancelGoogle(pending)
              setPending(null)
              setAgreed(false)
              setNickname('')
              back()
            })}>{pending.fresh ? '임시 가입 취소하고 아이디 로그인으로' : '아이디 로그인으로 돌아가기'}</button>
            {!find && <form className="mt-3 border-t border-stone-200 pt-4" onSubmit={e => {
              e.preventDefault()
              const problem = validateNickname(nickname)
              if (problem || !agreed) return setError(problem ?? '보호자와 함께 동의해 주세요.')
              void run(async () => {
                await finishGoogleSignup(pending.uid, nickname, agreed)
                setPending(null)
                proceed()
              })
            }}>
              <label className="block text-sm font-semibold text-stone-700">새 계정 닉네임
                <input required maxLength={10} autoComplete="off" placeholder="실명 대신 별명 2~10자" value={nickname}
                  onChange={e => setNickname(e.target.value)} className={fieldClass} />
              </label>
              <p className="mt-3 text-xs leading-relaxed text-stone-600">Google의 이름과 이메일은 Firebase 인증에 사용해요. 비춤에는 회원 번호, 닉네임, 아이 별명, 학습 기록과 이용권을 저장해요. 닉네임은 랭킹에 보여요.</p>
              <label className="mt-3 flex items-start gap-2 text-sm text-stone-700">
                <input className="mt-1" type="checkbox" required checked={agreed} onChange={e => setAgreed(e.target.checked)} />
                위 내용에 동의해요. 만 14세 미만이면 보호자와 함께 가입하고 동의를 받았어요.
              </label>
              <button className={mainButton} disabled={loading}>새 비춤 계정 만들기</button>
            </form>}
          </> : <>
            {(mode !== 'google' || available === false) && (!find || ids.length > 0 ? <form onSubmit={submit}>
              {find ? <fieldset className="max-h-44 overflow-y-auto">
                <legend className="mb-2 text-sm font-semibold text-stone-700">이 기기에 남은 아이디</legend>
                {ids.map((id, i) => <label key={i} className="mb-1 flex cursor-pointer items-center gap-3 rounded-xl bg-orange-50 px-4 py-3 font-semibold text-stone-800">
                  <input type="radio" name="account" checked={i === selected} onChange={() => { setSelected(i); setPassword(''); setError('') }} />
                  {maskedId(id)}
                </label>)}
              </fieldset> : <label className="block text-sm font-semibold text-stone-700">
                {school ? '아이디' : '비춤 통합 아이디'}
                <input value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username"
                  autoCapitalize="none" spellCheck={false} className={fieldClass} />
              </label>}
              <label className="mt-4 block text-sm font-semibold text-stone-700">
                비밀번호
                <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password" className={fieldClass} />
              </label>
              <button type="submit" disabled={loading} className={mainButton}>
                {loading ? '확인하는 중…' : find ? '아이디 확인하고 로그인' : '로그인'}
              </button>
            </form> : <p className="rounded-xl bg-orange-50 p-4 text-sm leading-relaxed text-stone-700">
              이 브라우저에 남은 아이디가 없어요. 전에 로그인한 기기에서 <strong>내 기록</strong>을 열어 보세요.
            </p>)}
            {mode !== 'login' && !(mode === 'google' && available === false) ? <button disabled={loading} className={textButton + ' mt-1'} onClick={back}>아이디 로그인으로 돌아가기</button>
              : <div className="mt-1 flex items-center justify-between">
                <button type="button" disabled={loading} className={textButton} onClick={() => { setMode('find'); setPassword(''); setError('') }}>아이디 찾기</button>
                <Link state={{ from }} to={school ? '/school/signup' : '/signup' + (playground?.query ?? (diary ? '?from=diary' : universe ? '?universe=1' : ''))}
                  className={textButton}>회원가입</Link>
              </div>}
            {isFirebaseEnabled() && <div className="mt-3 border-t border-stone-200 pt-4">
              <GoogleButton disabled={loading || !available} onClick={google}>
                {available === false ? 'Google 로그인 준비 중' : find ? '연결한 Google로 아이디 찾기' : 'Google로 로그인'}
              </GoogleButton>
              <p className="mt-2.5 text-xs leading-relaxed text-stone-600">{available === false
                ? '지금은 비춤 아이디와 비밀번호로 로그인할 수 있어요.' : find
                ? '미리 연결해 둔 Google 계정으로는 다른 기기에서도 아이디를 확인할 수 있어요.'
                : '기존 회원은 아이디로 먼저 로그인한 뒤 내 기록에서 Google을 연결해 주세요.'}</p>
            </div>}
          </>}
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
        </div>
        {!diary && !playground && !pending && !account && !find && <Link to={school ? '/school/' : '/together'}
          className="mt-3 block rounded-xl border border-stone-300 py-3 text-center text-sm font-bold text-stone-700 hover:bg-stone-50">
          회원가입 없이 체험해 보기
        </Link>}
        <LocalModeNotice />
      </div>
    </Frame>
  )
}
