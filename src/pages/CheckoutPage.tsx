import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SiteLayout } from '../components/site/SiteHeader'
import { onShop, confirmPayment, syncOrder, loadOffer } from '../lib/store'
import { useUserAccountStore } from '../state/userAccountStore'
import './Commerce.css'

export default function CheckoutPage() {
  const uid = useUserAccountStore((s) => s.sessionKey)
  const search = useLocation().search
  const [test, setTest] = useState(false)
  const [state, setState] = useState('checking')
  const promise = useRef<Promise<{ status: string }> | null>(null)
  const orderId = useRef('')
  useEffect(() => {
    const params = new URLSearchParams(search)
    const clean = location.pathname
    if (!onShop || params.get('result') !== 'success') {
      window.history.replaceState(window.history.state, '', clean)
      setState('failed')
      return
    }
    if (!uid) {
      setState('login')
      return
    }
    orderId.current = params.get('orderId') || ''
    void loadOffer()
      .then((offer) => setTest(offer.mode === 'test'))
      .catch(() => {})
    promise.current ??= confirmPayment(params, uid)
    window.history.replaceState(window.history.state, '', clean)
    let live = true
    promise.current
      .then((r) => {
        if (live) setState(r.status)
      })
      .catch(() => {
        if (live) setState('unknown')
      })
    return () => {
      live = false
    }
  }, [uid, search])
  const sync = async () => {
    if (!uid) return
    setState('checking')
    try {
      setState((await syncOrder(orderId.current, uid)).status)
    } catch {
      setState('unknown')
    }
  }
  return (
    <SiteLayout>
      <section className="store mx-auto max-w-xl px-5 py-14">
        <small>비춤 어휘 · 비춤 픽쳐북</small>
        <h1>
          {{
            checking: '결제를 확인하고 있어요',
            paid: test ? '테스트 승인이 완료됐어요' : '결제가 승인됐어요',
            login: '구매한 계정으로 로그인해 주세요',
            failed: '결제가 완료되지 않았어요',
            cancelled: '취소된 결제예요',
            partial: '일부 금액이 취소됐어요',
          }[state] || '승인 결과를 확인할 수 없어요'}
        </h1>
        {state === 'paid' && (
          <p>
            {test
              ? '테스트 결제는 실제로 청구되지 않아요.'
              : '이용 기간과 결제 내역은 가족 이용권에서 확인할 수 있어요.'}
          </p>
        )}
        {state === 'login' && (
          <Link state={{ from: '/checkout/' + search }} to="/login">
            로그인
          </Link>
        )}
        {['unknown', 'ignored'].includes(state) && (
          <>
            <p>중복 결제를 피하려면 구매 내역부터 확인해 주세요.</p>
            <button onClick={sync} className="mm-refresh">
              승인 결과 다시 확인
            </button>
          </>
        )}
        {state !== 'checking' && (
          <p className="mt-6">
            <Link replace to="/passes" className="font-bold text-indigo-800">
              가족 이용권 · 구매 내역 →
            </Link>
          </p>
        )}
      </section>
    </SiteLayout>
  )
}
