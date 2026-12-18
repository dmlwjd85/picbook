import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { claimCoupon, cleanCoupon } from '../lib/familyCoupons'
import { keyPattern } from '../lib/couponClock'
import { fetchPasses } from '../lib/passes'
import { useUserAccountStore } from '../state/userAccountStore'
import './Coupons.css'

export default function CouponEntry({ uid }: { uid: string | null }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [ok, setOk] = useState(false)
  const key = cleanCoupon(code)
  const online = uid && !uid.startsWith('local:')
  const overlap = useUserAccountStore((s) =>
    s.passes.some((p) => ['family30', 'all', 'familyGift'].includes(p)),
  )
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!online || !uid || busy) return
    setOk(false)
    setNotice('')
    if (!keyPattern.test(key)) {
      setNotice('BM 또는 NP로 시작하는 쿠폰 번호를 모두 입력해 주세요.')
      return
    }
    setBusy(true)
    try {
      const days = await claimCoupon(uid, key)
      setCode('')
      setOk(true)
      setNotice(
        key.startsWith('NP')
          ? '구매 쿠폰을 등록했어요. 결제 시각부터 ' + days + '일 동안 가족 모두 이용할 수 있어요.'
          : '마스터 쿠폰을 등록했어요. 지금부터 ' + days + '일 동안 가족 모두 이용할 수 있어요.',
      )
      const passes = await fetchPasses(uid)
      if (useUserAccountStore.getState().sessionKey === uid) useUserAccountStore.setState({ passes })
    } catch (err) {
      setNotice(
        err instanceof Error && /[가-힣]/.test(err.message)
          ? err.message
          : '등록 결과를 확인하지 못했어요. 인터넷 연결과 내 이용권을 확인해 주세요.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="vc-entry">
      <div className="vc-heading">
        <h2>가족 쿠폰 등록</h2>
        <Link to="/school/">학교 코드 등록 →</Link>
      </div>
      <p>한 번 등록하면 이 계정의 모든 아이가 함께 쓸 수 있어요.</p>
      <div className="vc-times">
        <span>
          <b>BM</b> 마스터 선물 · 등록 시 시작
        </span>
        <span>
          <b>NP</b> 스마트스토어 · 결제 시 시작
        </span>
      </div>
      {online ? (
        <form onSubmit={submit}>
          {overlap && !ok && (
            <p className="vc-warning">
              이용 중인 이용권이 있어요. 기간이 겹쳐도 남은 일수는 합산되지 않아요.
            </p>
          )}
          <div className="vc-field">
            <input
              aria-label="가족 쿠폰 번호"
              placeholder="BM 또는 NP로 시작하는 번호"
              autoCapitalize="characters"
              spellCheck={false}
              autoComplete="off"
              maxLength={40}
              value={code}
              onChange={(e) => {
                setCode(e.target.value)
                setNotice('')
                setOk(false)
              }}
            />
            <button className="vc-primary" type="submit" disabled={!code.trim() || busy}>
              {busy ? '확인 중' : '쿠폰 등록'}
            </button>
          </div>
          {notice && (!ok || overlap) && (
            <div role="status" className={ok ? 'vc-message' : 'vc-warning'}>
              {notice}
            </div>
          )}
          {ok && overlap && <a href="/wordverse/">비춤 어휘로 돌아가기 →</a>}
        </form>
      ) : (
        <Link className="vc-login" to="/login" state={{ from: '/passes/' }}>
          로그인하고 쿠폰 등록하기 →
        </Link>
      )}
    </section>
  )
}
