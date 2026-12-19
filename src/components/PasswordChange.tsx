import { useState, type FormEvent } from 'react'
import { PASSWORD_HINT } from '../lib/accountRules'
import { changePassword, passwordChangeProblem } from '../lib/passwordChange'

const field =
  'mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-500 focus:outline-none'

/** 내 기록 화면 — 로그인한 본인이 비밀번호를 바꾼다. */
export default function PasswordChange({ uid }: { uid: string }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const problem = passwordChangeProblem(current, next, again)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    const failed = await changePassword(uid, current, next)
    setBusy(false)
    if (failed) return setError(failed)
    setCurrent('')
    setNext('')
    setAgain('')
    setOpen(false)
    setDone(true)
  }

  return (
    <section className="mt-8">
      <h2 className="text-base font-bold text-stone-900">비밀번호</h2>
      {done && (
        <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">
          비밀번호를 바꿨어요. 다음부터 새 비밀번호로 로그인해 주세요.
        </p>
      )}
      {open ? (
        <form onSubmit={submit} className="mt-2 max-w-sm rounded-xl border border-stone-200 bg-white p-4">
          <label className="block text-xs font-semibold text-stone-600">
            지금 쓰는 비밀번호
            <input
              type="password"
              autoComplete="current-password"
              className={field}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-xs font-semibold text-stone-600">
            새 비밀번호 ({PASSWORD_HINT})
            <input
              type="password"
              autoComplete="new-password"
              className={field}
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-xs font-semibold text-stone-600">
            새 비밀번호 한 번 더
            <input
              type="password"
              autoComplete="new-password"
              className={field}
              value={again}
              onChange={(e) => setAgain(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false)
                setError('')
              }}
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-bold text-stone-700"
            >
              취소
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setDone(false)
          }}
          className="mt-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-stone-800 hover:bg-stone-50"
        >
          비밀번호 바꾸기
        </button>
      )}
    </section>
  )
}
