import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUserAccountStore } from '../state/userAccountStore'
import { usePlaySessionStore } from '../state/playSessionStore'
import { activeChild, chooseReader, type Reader } from '../lib/familyProfile'
import { addReader, loadReaders } from '../lib/familyCloud'
import { picbookTrial, wordverseHome, wordverseTrial } from '../lib/trial'
import { useSchoolAccess } from '../hooks/useSchoolAccess'
import river from '../assets/together/river.webp'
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
      {!editing && list && (
        <p>
          {selected
            ? '두 곳에서 같은 아이로 이어가요.'
            : '픽북은 가족 기록으로, 말빛은 입장 후 아이를 골라요.'}
        </p>
      )}
    </section>
  )
}

function Mark({ kind }: { kind: 'brand' | 'planet' | 'pages' | 'code' | 'arrow' }) {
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
      {kind === 'brand' && (
        <>
          <path d="M24 24c-10-6-13-5-19-6v17q11 0 19 6 8-6 19-6V18q-9 0-19 6v17M10 31q7 0 10 3m18-3q-7 0-10 3" />
          <path
            fill="currentColor"
            stroke="none"
            d="M22 1q1 10 10 11-9 2-10 10-2-9-10-10Q21 11 22 1M36 4q0 5 5 6-5 1-5 5-1-4-5-5 4-1 5-6"
          />
        </>
      )}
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

export default function TogetherPage({ restoring = false }: { restoring?: boolean }) {
  const account = useUserAccountStore((s) => (restoring ? null : s.getActiveAccount()))
  const classroom = useSchoolAccess().access
  const admin = useUserAccountStore((s) => s.isAdmin)
  const logout = useUserAccountStore((s) => s.logout)
  useEffect(() => {
    const old = document.title
    document.title = '말빛 × 픽북 · 별 하나, 이야기 한 편'
    return () => {
      document.title = old
    }
  }, [])
  const local = account?.uid.startsWith('local:')
  const next = { from: '/together' }
  const end = async () => {
    usePlaySessionStore.getState().clearSession()
    await logout()
  }
  return (
    <main className={account ? 'together' : 'together tg-guest'}>
      <header>
        <Link to="/together" aria-label="통합 홈" className="tg-brand">
          <Mark kind="brand" /> 말빛 <em>×</em> 픽북
        </Link>
        <div className="tg-controls">
          <Link className="tg-code" to="/school/">
            <Mark kind="code" />
            {classroom ? '우리 교실' : '코드 등록'}
          </Link>
          {account ? (
            <>
              <span>{account.name}님</span>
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
                별 하나, <span>이야기 한 편</span>
              </>
            )}
          </h1>
          {account && !local ? (
            <Family key={account.uid} uid={account.uid} />
          ) : (
            <p className="tg-note">
              {local
                ? '두 곳을 연결하려면 픽북 온라인 계정으로 로그인해 주세요.'
                : '말빛에서 만난 낱말이 픽북에서 이야기로 피어나요.'}
            </p>
          )}
        </div>
        <div className="tg-landscape">
          <img
            src={river}
            alt="호수 위의 말빛 별에서 별, 빛, 숲, 강, 성 글자가 금빛으로 쏟아져 픽북의 그림책 속 강과 성으로 이어져요."
            width="1860"
            height="846"
            fetchPriority="high"
          />
          <svg viewBox="0 0 1860 846" aria-hidden="true">
            <defs>
              <path
                id="tg-stream"
                d="M428 233 C545 282 640 193 782 298 S1060 265 1172 405 S1330 548 1308 644"
              />
              <radialGradient id="tg-dust">
                <stop stopColor="#fff" />
                <stop offset=".25" stopColor="#fffce0" />
                <stop offset="1" stopColor="#ffc44d" stopOpacity="0" />
              </radialGradient>
            </defs>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
              <circle key={i} fill="url(#tg-dust)" cy={Math.sin(i * 2.1) * 19} r={i % 3 === 0 ? 10 : 5}>
                <animateMotion dur="5.2s" begin={-i * 0.43 + 's'} repeatCount="indefinite">
                  <mpath href="#tg-stream" />
                </animateMotion>
              </circle>
            ))}
            <g transform="translate(1308 644)">
              <circle fill="url(#tg-dust)" r="56">
                <animate
                  attributeName="opacity"
                  values=".25;.9;.25"
                  dur="2.6s"
                  repeatCount="indefinite"
                />
              </circle>
              <path d="M0 -38 Q2 -4 23 0 Q2 4 0 38 Q-2 4 -23 0 Q-2 -4 0 -38" fill="#fffef2">
                <animateTransform
                  attributeName="transform"
                  type="scale"
                  values=".24;1;.24"
                  dur="2.6s"
                  repeatCount="indefinite"
                />
              </path>
            </g>
          </svg>
        </div>
        <nav aria-label="서비스 선택">
          <div>
            <a href={account ? wordverseHome : wordverseTrial} className="tg-sky">
              <Mark kind="planet" />
              <span className="tg-service">
                <small>WORDVERSE</small>
                <strong>말빛</strong>
              </span>
              <b>
                {account ? '우주로 떠나기' : '바로 체험하기'} <Mark kind="arrow" />
              </b>
            </a>
            {!account && (
              <a className="tg-more" href={wordverseHome + '?start=1'}>
                99일 탐험 시작하기 <Mark kind="arrow" />
              </a>
            )}
          </div>
          <div>
            <Link to={account ? '/' : picbookTrial} className="tg-book">
              <Mark kind="pages" />
              <span className="tg-service">
                <small>PICBOOK</small>
                <strong>픽북</strong>
              </span>
              <b>
                {account ? '그림책 고르기' : '바로 체험하기'} <Mark kind="arrow" />
              </b>
            </Link>
            {!account && (
              <Link className="tg-more" to="/">
                픽북 책장 둘러보기 <Mark kind="arrow" />
              </Link>
            )}
          </div>
        </nav>
        <div className="tg-parent">
          {!account && (
            <>
              <p>회원가입 없이 말빛 99일 차까지 무료로 탐험해요.</p>
              <Link to="/signup" state={next}>
                회원가입하고 나만의 우주를 완성해 볼래? <Mark kind="arrow" />
              </Link>
            </>
          )}
          {account && <Link to="/passes">내 이용 내역</Link>}
          {account && admin && <Link to="/members">회원 관리 →</Link>}
        </div>
      </div>
    </main>
  )
}
