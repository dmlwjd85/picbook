import { useGoogleAvailable } from '../hooks/useGoogleAvailable'
import { useState, type FormEvent, type ReactNode } from 'react'
import { getPicbookAuth } from '../lib/firebase'
import { googleError, hasGoogle, linkGoogle, verifyForLink } from '../lib/googleSignIn'
import { passwordChangeError } from '../lib/passwordChange'

export function GoogleButton({ children, onClick, disabled }: {
  children: ReactNode
  onClick: () => void
  disabled: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-400 bg-white px-4 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-60">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
        <path fill="#FFC107" d="M43.611 20H42V20H24v8h11.303C33.654 32.657 29.223 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-4z" />
        <path fill="#EA4335" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
        <path fill="#34A853" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.93 11.93 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
        <path fill="#4285F4" d="M43.611 20H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-4z" />
      </svg>
      {children}
    </button>
  )
}

export default function GoogleAccount({ uid }: { uid: string }) {
  const available = useGoogleAvailable()
  const [linked, setLinked] = useState(() => {
    const user = getPicbookAuth()?.currentUser
    return user?.uid === uid && hasGoogle(user)
  })
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [until, setUntil] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function check(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setUntil(await verifyForLink(uid, password))
    } catch (e) {
      setError(passwordChangeError(e))
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  async function connect() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await linkGoogle(uid, until)
      setLinked(true)
    } catch (e) {
      if (Date.now() >= until) setUntil(0)
      setError(googleError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700">
      <h2 className="font-bold text-stone-900">Google 계정 연결</h2>
      {linked ? (
        <p role="status" className="mt-1 font-medium text-emerald-700">연결됐어요. 다른 기기에서도 Google로 로그인하면 내 기록을 이어 갈 수 있어요.</p>
      ) : available === false ? <p className="mt-1">Google 계정 연결을 준비하고 있어요.</p> : <>
        <p className="mb-3 mt-1 leading-relaxed">부모님의 Google 계정을 연결하면 아이디를 잊어도 같은 가족 기록과 이용권을 쓸 수 있어요.</p>
        {!open ? <button disabled={!available} className="font-bold text-orange-700" onClick={() => setOpen(true)}>Google 계정 연결하기</button> : <>
          {until ? (
            <GoogleButton disabled={busy} onClick={connect}>연결할 Google 계정 선택</GoogleButton>
          ) : (
            <form onSubmit={check}>
              <label className="block font-semibold">지금 쓰는 비춤 비밀번호
                <input type="password" required autoComplete="current-password" value={password}
                  onChange={e => setPassword(e.target.value)} className="mt-2 block w-full rounded-xl border border-stone-300 p-3 text-base" />
              </label>
              <button className="mt-3 rounded-xl bg-stone-800 px-4 py-3 font-bold text-white" disabled={busy}>비밀번호 확인</button>
            </form>
          )}
          {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
          <button className="mt-3 text-stone-600 underline" disabled={busy}
            onClick={() => { setOpen(false); setPassword(''); setError(''); setUntil(0) }}>취소</button>
        </>}
      </>}
    </section>
  )
}
