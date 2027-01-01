import { enterPicbook } from '../lib/picbookWelcome'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useUserAccountStore } from '../state/userAccountStore'
import { usePlaySessionStore } from '../state/playSessionStore'
import { activeChild, chooseReader, type Reader } from '../lib/familyProfile'
import { addReader, loadReaders } from '../lib/familyCloud'
import { picbookTrial, wordverseHome, wordverseTrial } from '../lib/trial'
import { useSchoolAccess } from '../hooks/useSchoolAccess'
import { WordStream } from '../components/WordStream'
import { IntroFilm } from '../components/IntroFilm'
import { BichumFilterDemo } from '../components/BichumFilterDemo'
import { InstallApp } from '../components/InstallApp'
import { HomeQr } from '../components/HomeQr'
import { CatchHunter } from '../components/CatchHunter'
import { LEGACY_PAGES_ORIGIN, OFFICIAL_ORIGIN } from '../lib/hosts'
import { BICHUM_HOME } from '../lib/cutover'
import './Together.css'

function Family({ uid }: { uid: string }) {
  const [list, setList] = useState<Reader[]>()
  const [selected, setSelected] = useState(activeChild(uid))
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, retry] = useState(0)
  useEffect(() => {
    let live = true
    loadReaders(uid)
      .then((rows) => {
        if (!live) return
        const profile = rows.find((c) => c.id === activeChild(uid))
        if (profile || activeChild(uid)) chooseReader(uid, profile)
        setSelected(profile?.id)
        setList(rows)
        setEditing(!rows.length)
      })
      .catch(() => {
        if (live) setError('아이 정보를 불러오지 못했어요.')
      })
    return () => {
      live = false
    }
  }, [uid, version])
  function pick(child?: Reader) {
    if (!chooseReader(uid, child)) {
      setError('아이 선택을 기억하려면 브라우저 저장 공간을 허용해 주세요.')
      return
    }
    usePlaySessionStore.getState().clearSession()
    setSelected(child?.id)
    setEditing(false)
    setError('')
    setInput('')
  }
  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const child = await addReader(uid, input)
      if (useUserAccountStore.getState().sessionKey !== uid) return
      setList((rows) => [...(rows ?? []), child])
      pick(child)
    } catch (err) {
      const reason = err instanceof Error ? err.message : ''
      setError(
        reason === 'duplicate'
          ? '같은 별명이 있어요.'
          : reason === 'invalid'
            ? '별명은 1~10글자로 적어 주세요.'
            : '저장하지 못했어요. 연결을 확인해 주세요.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section aria-label="가족 프로필" className="tg-family">
      {!list && !error && <p role="status">가족을 불러오고 있어요…</p>}
      {list && (
        <div className="tg-row">
          <button type="button" aria-pressed={!selected} disabled={busy} onClick={() => pick()}>
            가족 공용
          </button>
          {list.map((child) => (
            <button
              type="button"
              key={child.id}
              aria-pressed={selected === child.id}
              disabled={busy}
              onClick={() => pick(child)}
            >
              <i
                style={{
                  backgroundColor: [
                    '#62cfff',
                    '#ffb475',
                    '#86e8ae',
                    '#bda0ff',
                    '#f992b2',
                    '#ddd',
                    '#aac2cc',
                  ][child.planet],
                }}
              />
              {child.name}
            </button>
          ))}
          {!editing && <button onClick={() => setEditing(true)}>＋ 아이 추가</button>}
        </div>
      )}
      {editing && (
        <form className="tg-row" onSubmit={create}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="아이 별명 (실명 제외)"
            aria-label="아이 별명"
            required
            maxLength={20}
            autoComplete="off"
          />
          <button disabled={busy} type="submit">
            {busy ? '저장 중…' : '추가하기'}
          </button>
          <button
            disabled={busy}
            type="button"
            onClick={() => {
              setEditing(false)
              setError('')
            }}
          >
            취소
          </button>
        </form>
      )}
      {error && (
        <p role="alert">
          {error}{' '}
          {!list && (
            <button
              onClick={() => {
                setError('')
                retry(version + 1)
              }}
            >
              다시 시도
            </button>
          )}
        </p>
      )}
      {!editing && !!list?.length && <p><Link to="/mypage#growth" className="font-bold underline underline-offset-4">아이별 성장 기록 PDF 받기</Link></p>}
      {!editing && list && (
        <p>
          {selected
            ? '두 곳에서 같은 아이로 이어가요.'
            : '비춤 픽쳐북은 가족 기록으로 남아요. 비춤 어휘는 들어가서 아이를 골라요.'}
        </p>
      )}
    </section>
  )
}

function Mark({ kind }: { kind: 'planet' | 'pages' | 'code' | 'arrow' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'code' && (
        <path strokeWidth="3" d="M6 11h36v8a5 5 0 0 0 0 10v8H6v-8a5 5 0 0 0 0-10zm23 0v5m0 6v4m0 6v5" />
      )}
      {kind === 'planet' && (
        <>
          <circle cx="24" cy="24" r="14.5" />
          <path d="M10 24C0 33 1 38 11 36S42 23 45 16Q47 10 34 13M12 8h-7m3.5-3.5v7M40 31v8m-4-4h8" />
          <path fill="currentColor" stroke="none" d="M22 13q1 6 6 6-5 1-6 6-1-5-6-6 5 0 6-6" />
        </>
      )}
      {kind === 'pages' && (
        <>
          <path d="M24 41c-4-5-13-7-20-6V13q10-1 20 6 10-7 20-6v22c-7-1-16 1-20 6V19M9 23q5 0 10 3m-10 3q5 0 10 3m20-9q-5 0-10 3m10 3q-5 0-10 3" />
          <path fill="currentColor" stroke="none" d="M25 1q1 7 7 8-6 1-7 7-1-6-7-7 6-1 7-8" />
        </>
      )}
      {kind === 'arrow' && <path d="M6 24h35M26 9l15 15-15 15" strokeWidth="3.5" />}
    </svg>
  )
}

export default function TogetherPage() {
  const restoring = useOutletContext<{ restoring?: boolean } | null>()?.restoring
  const account = useUserAccountStore((s) => (restoring ? null : s.getActiveAccount()))
  const classroom = useSchoolAccess().access
  const admin = useUserAccountStore((s) => s.isAdmin)
  const logout = useUserAccountStore((s) => s.logout)
  useEffect(() => {
    const old = document.title
    document.title = '비춤 어휘 · 비춤 픽쳐북 · 캐치헌터 | 같은 글자, 비춰 보면 다른 색.'
    window.dispatchEvent(new Event('bichum:home'))
    // Deep links can arrive before React mounts the install section.
    if (window.location.hash === '#catchhunter') {
      document.getElementById('catchhunter')?.scrollIntoView({ block: 'center' })
    }
    return () => {
      document.title = old
    }
  }, [])
  const local = account?.uid.startsWith('local:')
  const next = { from: '/together' }
  const end = async () => {
    usePlaySessionStore.getState().clearSession()
    await logout()
    window.location.replace(BICHUM_HOME)
  }
  return (
    <main className={account ? 'together' : 'together tg-guest'}>
      <header>
        <a href={BICHUM_HOME} aria-label="비춤 연구소 홈" className="tg-brand">
          <img alt="비춤" width="118" height="40" src={import.meta.env.BASE_URL + 'bichum-logo.svg'} />
        </a>
        {account && (
          <div className="tg-account-links">
            <Link to="/passes/?view=usage">내 이용내역</Link>
            {admin && !local && <Link to="/members/" className="tg-manage">회원관리</Link>}
          </div>
        )}
        <div className="tg-controls">
          <InstallApp />
          <Link className="tg-code" to={classroom ? "/school/" : "/passes/"}>
            <Mark kind="code" />
            {classroom ? '우리 교실' : '코드 등록'}
          </Link>
          {account ? (
            <>
              <Link to="/mypage" aria-label="내 기록과 Google 계정 연결">{account.name}님 · 내 기록</Link>
              <button className="tg-in" onClick={end}>
                로그아웃
              </button>
            </>
          ) : (
            <>
              <Link to="/login" state={next}>
                로그인
              </Link>
              <Link state={next} to="/signup" className="tg-in">
                회원가입
              </Link>
            </>
          )}
        </div>
      </header>
      <div className="tg-main">
        <div className="tg-intro">
          <h1>
            {account ? (
              '오늘은 어디로 갈까?'
            ) : (
              <>
                같은 글자, <span>비춰 보면 다른 색.</span>
              </>
            )}
          </h1>
          {account && !local ? (
            <Family key={account.uid} uid={account.uid} />
          ) : (
            <p className="tg-note">
              {local
                ? '두 곳을 연결하려면 통합 온라인 계정으로 로그인해 주세요.'
                : (
                  <>
                    <span className="tg-names">봄이와 반디</span>가 찾은 낱말, 그림책에서 다시 만나요.
                  </>
                )}
            </p>
          )}
          <BichumFilterDemo />
          <a className="ch-jump" href="#catchhunter">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 8h2l2-3h6l2 3h2a3 3 0 0 1 3 3v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a3 3 0 0 1 3-3Z"/><circle cx="12" cy="13" r="3.4"/>
            </svg>
            캐치헌터<span>설치</span>
          </a>
          <HomeQr />
        </div>
        <WordStream />
        <nav aria-label="서비스 선택">
          <div>
            <a
              href={account ? wordverseHome : wordverseTrial}
              className="tg-sky"
            >
              <Mark kind="planet" />
              <span className="tg-service">
                <strong className="tg-rainbow">비춤 어휘</strong>
                <small>색으로 낱말 뜻 맞히기</small>
              </span>
              {!account && <span className="sr-only">바로 체험하기</span>}
              <b>
                <span>내 안에 우주로</span> <Mark kind="arrow" />
              </b>
            </a>
            <div className="tg-links">
              <IntroFilm name="wordverse" />
              {!account && (
                <a className="tg-more" href={wordverseHome + '?start=1'}>
                  99일 탐험 시작하기 <Mark kind="arrow" />
                </a>
              )}
            </div>
          </div>
          <div>
            <Link
              to={account ? '/' : picbookTrial}
              className="tg-book"
              onClick={enterPicbook}
            >
              <Mark kind="pages" />
              <span className="tg-service">
                <strong>비춤 픽쳐북</strong>
                <small>따라 쓰며 그림책 만들기</small>
              </span>
              {!account && <span className="sr-only">바로 체험하기</span>}
              <b>
                <span>손끝에서 피어나는 이야기</span> <Mark kind="arrow" />
              </b>
            </Link>
            <div className="tg-links">
              <IntroFilm name="picbook" />
              {!account && (
                <Link className="tg-more" to="/" onClick={enterPicbook}>
                  그림책 둘러보기 <Mark kind="arrow" />
                </Link>
              )}
            </div>
          </div>
        </nav>
        <CatchHunter />
        {!account && (
          <div className="tg-parent">
            <p>비춤 어휘는 가입 없이 99일 차까지 무료예요.</p>
            <Link to="/signup" state={next}>
              회원가입하고 나만의 우주를 완성해 볼래? <Mark kind="arrow" />
            </Link>
          </div>
        )}
        {window.location.origin === OFFICIAL_ORIGIN && (
          <p className="tg-migration">
            <a href={LEGACY_PAGES_ORIGIN + '/picbook/migrate/'} rel="noreferrer">이전 주소의 비회원 학습 기록 가져오기 →</a>
          </p>
        )}
      </div>
    </main>
  )
}
