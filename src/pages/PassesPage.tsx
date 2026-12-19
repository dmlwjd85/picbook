import CouponEntry from '../components/CouponEntry'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import FamilyOffer from '../components/FamilyOffer'
import { SiteLayout } from '../components/site/SiteHeader'
import { passLabel } from '../data/passProducts'
import { useUserAccountStore } from '../state/userAccountStore'

export default function PassesPage() {
  const uid = useUserAccountStore((s) => s.sessionKey)
  const [params] = useSearchParams()
  const loggedIn = !!uid
  const redeemPass = useUserAccountStore((s) => s.redeemPass)

  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const onRedeem = (e: FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setBusy(true)
    void redeemPass(code).then((r) => {
      setBusy(false)
      if (r.ok) {
        setCode('')
        setMessage({
          ok: true,
          text: `${passLabel(r.pass)}이 등록됐어요. 내 보관함에서 바로 읽을 수 있어요.`,
        })
      } else setMessage({ ok: false, text: r.error })
    })
  }

  if (uid && params.get('view') === 'usage') {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-4xl px-4 py-8">
          <FamilyOffer key={uid} uid={uid} usage />
        </div>
      </SiteLayout>
    )
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <CouponEntry key={'coupon-' + (uid ?? 'guest')} uid={uid} />
        <FamilyOffer key={uid ?? 'guest'} uid={uid} />
        {!loggedIn ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm font-semibold text-stone-800">
              회원가입하고 나만의 우주를 완성해 볼래?
            </p>
            <div className="flex gap-2">
              <Link
                to="/signup"
                className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700"
              >
                회원가입
              </Link>
              <Link
                to="/login"
                state={{ from: '/passes' }}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-stone-800"
              >
                로그인
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={onRedeem} className="mt-5 rounded-2xl border border-stone-200 bg-white p-4">
            <label className="block text-sm font-bold text-stone-800" htmlFor="pass-code">
              기존 픽쳐북 이용권 코드 등록
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                id="pass-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PB-XXXX-XXXX-XXXX-XXXX"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-xl border border-stone-300 px-4 py-2.5 font-mono text-sm uppercase text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
              <button
                type="submit"
                disabled={busy || !code.trim()}
                className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-stone-700 disabled:opacity-40"
              >
                {busy ? '확인하는 중…' : '등록'}
              </button>
            </div>
            {message ? (
              <p
                role="status"
                className={`mt-2 text-sm font-semibold ${message.ok ? 'text-emerald-700' : 'text-red-600'}`}
              >
                {message.text}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </SiteLayout>
  )
}
