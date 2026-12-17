import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUserAccountStore } from '../state/userAccountStore'
import { usePlaySessionStore } from '../state/playSessionStore'
import { activeChild, chooseReader, type Reader } from '../lib/familyProfile'
import { addReader, loadReaders } from '../lib/familyCloud'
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
                  backgroundColor: ['#62cfff', '#ffb475', '#86e8ae', '#bda0ff', '#f992b2', '#ddd', '#aac2cc'][
                    child.planet
                  ],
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

export default function TogetherPage() {
  const account = useUserAccountStore((s) => s.getActiveAccount())
  const admin = useUserAccountStore(s => s.isAdmin)
  const logout = useUserAccountStore((s) => s.logout)
  useEffect(() => {
    const old = document.title
    document.title = '말빛과 픽북 · 우리 집 책장'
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
    <main className="together">
      <header>
        <Link to="/together" aria-label="통합 홈">
          <span aria-hidden="true">✦</span> 말빛 <em>×</em> 픽북
        </Link>
        {account ? (
          <div>
            <span>{account.name}님</span>
            <button onClick={end}>로그아웃</button>
          </div>
        ) : (
          <div>
            <Link state={next} to="/signup">
              회원가입
            </Link>
            <Link to="/login" state={next} className="tg-in">
              로그인
            </Link>
          </div>
        )}
      </header>
      <div className="tg-main">
        <h1>{account ? '오늘은 어디로 갈까?' : '별 하나, 이야기 한 편'}</h1>
        {account && !local ? (
          <Family key={account.uid} uid={account.uid} />
        ) : (
          <p className="tg-note">
            {local
              ? '기기 전용 계정이에요. 두 곳을 연결하려면 픽북 온라인 계정으로 로그인해 주세요.'
              : '픽북 아이디 하나로 말빛과 픽북을 함께 이용해요.'}
          </p>
        )}
        <nav aria-label="서비스 선택">
          <a href={location.hostname.endsWith('.web.app') || location.hostname.endsWith('.firebaseapp.com') ? 'https://dmlwjd85.github.io/wordverse/':'/wordverse/'} className="tg-sky">
            <span className="tg-label">WORDVERSE</span>
            <strong>말빛</strong>
            <span>낱말을 이으며 별을 모아요.</span>
            <b>
              우주로 떠나기 <span>→</span>
            </b>
          </a>
          <Link to="/" className="tg-book">
            <span className="tg-label">PICBOOK</span>
            <strong>픽북</strong>
            <span>쓰는 대로 그림이 펼쳐져요.</span>
            <b>
              그림책 고르기 <span>→</span>
            </b>
          </Link>
        </nav>
        <div className="tg-parent">
          <Link to="/passes">가족 이용권 · 구매 내역</Link>
          {account && admin && <Link to="/members">회원 관리 →</Link>}
        </div>
        {!account && <p className="tg-help">로그인 없이도 두 곳을 둘러볼 수 있어요.</p>}
      </div>
    </main>
  )
}
