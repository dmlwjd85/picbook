import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { doc, getDocFromServer } from 'firebase/firestore'
import { claimCoupon, cleanCoupon, lookupCoupon } from '../lib/familyCoupons'
import { keyPattern, registerDays } from '../lib/couponClock'
import { getPicbookFirestore } from '../lib/firebase'
import { readyForDay100, when } from '../lib/membership'
import { fetchPasses } from '../lib/passes'
import { useUserAccountStore } from '../state/userAccountStore'
import { storeReady } from '../lib/smartStore'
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
  // 비춤 어휘는 99일 차까지 무료다. 그 전에 등록하면 이용 기간만 먼저 흐르므로 한 번 더 묻는다.
  // 확인하지 못했을 때(undefined)는 등록을 막지 않는다.
  const [ready, setReady] = useState<boolean>()
  const [early, setEarly] = useState<{ key: string; registerBy: string } | null>(null)
  useEffect(() => {
    let live = true
    if (!uid || uid.startsWith('local:')) return
    void getPicbookFirestore()
      .then(async (db) => {
        if (!db) return
        const profile = await getDocFromServer(doc(db, 'users', uid))
        if (live) setReady(readyForDay100(profile.data() ?? {}))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [uid])
  async function register(confirmed: boolean) {
    if (!online || !uid || busy) return
    setOk(false)
    setNotice('')
    if (!keyPattern.test(key)) {
      setNotice('BM 또는 NP로 시작하는 쿠폰 번호를 모두 입력해 주세요.')
      return
    }
    setBusy(true)
    try {
      if (ready === false && !confirmed) {
        const coupon = await lookupCoupon(key).catch(() => null)
        // 등록할 수 있는 쿠폰일 때만 묻는다. 그 밖에는 아래 등록 절차가 알맞은 안내를 보여 준다.
        if (coupon?.state === 'issued') {
          setEarly({ key, registerBy: coupon.registerBy })
          return
        }
      }
      setEarly(null)
      const days = await claimCoupon(uid, key)
      setCode('')
      setOk(true)
      setNotice(
        (key.startsWith('NP') ? '구매 쿠폰' : '마스터 쿠폰') +
          '을 등록했어요. 지금부터 ' +
          days +
          '일 동안 가족 모두 이용할 수 있어요.',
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
  function submit(e: FormEvent) {
    e.preventDefault()
    void register(false)
  }
  return (
    <section className="vc-entry">
      <div className="vc-heading">
        <h2>가족 쿠폰 등록</h2>
        <Link to="/school/">학교 코드 등록 →</Link>
      </div>
      {!overlap && !storeReady() && <p className="vc-hold">스마트스토어 판매 준비 중 · 이미 받은 쿠폰은 등록할 수 있어요.</p>}
      <p>한 번 등록하면 이 계정의 모든 아이가 함께 쓸 수 있어요.</p>
      <p>
        쿠폰을 등록한 순간부터 이용 기간이 시작돼요. 스마트스토어에서 산 쿠폰은 결제 후 {registerDays}일
        안에 등록해 주세요.
      </p>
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
                setEarly(null)
              }}
            />
            <button className="vc-primary" type="submit" disabled={!code.trim() || busy}>
              {busy ? '확인 중' : '쿠폰 등록'}
            </button>
          </div>
          {early && early.key === key && (
            <div role="alert" className="vc-confirm">
              <p>
                아직 무료 구간이에요. 비춤 어휘는 99일 차까지 무료라서, 지금 등록하면 이용 기간이 먼저
                흘러가요. 99일 차를 마친 뒤에 등록하는 걸 권해요.
                {early.registerBy && ' 이 쿠폰은 ' + when(early.registerBy) + '까지 등록할 수 있어요.'}
              </p>
              <button type="button" disabled={busy} onClick={() => setEarly(null)}>
                나중에 등록
              </button>
              <button type="button" disabled={busy} onClick={() => void register(true)}>
                지금 등록
              </button>
            </div>
          )}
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
