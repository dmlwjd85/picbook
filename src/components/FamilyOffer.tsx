import SmartStorePlans from './SmartStorePlans'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, doc, getDocFromServer, getDocsFromServer } from 'firebase/firestore'
import { useUserAccountStore } from '../state/userAccountStore'
import {
  FAMILY_PASS,
  GIFT,
  isActive,
  passName,
  sourceName,
  money,
  when,
  summarizeFamily,
  type PassInfo,
  type FamilySummary,
} from '../lib/membership'
import { verifiedPass } from '../lib/familyCoupons'
import { getPicbookFirestore } from '../lib/firebase'
import { loadOffer, onShop, purchase, shop, type Offer } from '../lib/store'
import { useSchoolAccess } from '../hooks/useSchoolAccess'
import { readyForDay100 } from '../lib/membership'
import { wordverseHome } from '../lib/trial'
import OrderList from './OrderList'
import '../pages/Commerce.css'

function FamilyReport({ uid, showStatus = false }: { uid: string; showStatus?: boolean }) {
  const [info, setInfo] = useState<FamilySummary | null>()
  useEffect(() => {
    let live = true
    void getPicbookFirestore()
      .then(async (db) => {
        if (!db) {
          if (live) setInfo(null)
          return
        }
        const profile = await getDocFromServer(doc(db, 'users', uid))
        if (live) setInfo(summarizeFamily(uid, profile.data() || {}))
      })
      .catch(() => {
        if (live) setInfo(null)
      })
    return () => {
      live = false
    }
  }, [uid])
  if (!info) return showStatus ? (
    <p role="status" className="my-5 text-sm">
      {info === null ? '가족 학습 기록을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.' : '가족 학습 기록을 불러오고 있어요.'}
    </p>
  ) : null
  return (
    <section className="my-5 rounded-2xl border bg-white p-5">
      <h2 className="font-bold">우리 가족 학습 기록</h2>
      {info.people.map((p) => (
        <div key={p.id} className="my-3 border-t pt-3 text-sm">
          <strong>{p.name}</strong> · 비춤 어휘 {p.days} / 365일 · 비춤 픽쳐북 {p.written}문장
          <div className="mm-meter">
            <progress aria-label={p.name + '의 진도'} max={100} value={p.percent} />
            <b>{p.percent}%</b>
          </div>
        </div>
      ))}
      <p className="text-sm">
        가족 공용 비춤 픽쳐북 기록 {info.shared.written}문장 ·{' '}
        {info.backfilled ? '이전 기록 포함' : '집계 시작 이후 기준'}
      </p>
    </section>
  )
}

export default function FamilyOffer({ uid, usage = false }: { uid: string | null; usage?: boolean }) {
  const [offer, setOffer] = useState<Offer | null>()
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<PassInfo[]>([])
  const passes = useUserAccountStore((s) => s.passes)
  const isAdmin = useUserAccountStore((s) => s.isAdmin)
  const classroom = useSchoolAccess().access
  const [ready, setReady] = useState(false)
  const owns = passes.some((id) => [FAMILY_PASS, GIFT, 'all'].includes(id))
  const local = uid?.startsWith('local:')
  useEffect(() => {
    let live = true
    if (usage || !ready || owns || classroom) return
    loadOffer()
      .then((o) => {
        if (live) setOffer(o)
      })
      .catch(() => {
        if (live) setOffer(null)
      })
    return () => {
      live = false
    }
  }, [usage, ready, owns, classroom])
  useEffect(() => {
    let live = true
    if (uid && !local)
      void getPicbookFirestore()
        .then(async (db) => {
          if (!db) return
          const profile = await getDocFromServer(doc(db, 'users', uid))
          if (live) setReady(readyForDay100(profile.data() ?? {}))
          const list = await getDocsFromServer(collection(db, 'users', uid, 'passes'))
          const checked = await Promise.all(list.docs.map(verifiedPass))
          if (live) setDetails(checked.filter((p) => isActive(p)))
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [uid, local, passes])
  const buy = async () => {
    if (!offer || !consent || !uid || busy || owns) return
    setBusy(true)
    setMessage('')
    try {
      await purchase(offer, uid)
    } catch (e) {
      setBusy(false)
      setMessage(
        e instanceof Error && /[가-힣]/.test(e.message)
          ? e.message
          : '결제를 마치지 못했어요. 주문 내역을 확인해 주세요.',
      )
    }
  }
  const passDetails = details
    .filter((p) => !p.id.startsWith('voucher_') || owns)
    .map((p) => (
      <p className="mt-2 font-bold" key={p.id}>
        {passName(p.id, p.days)} · {sourceName(p)}{' '}
        {p.expiresAt && ' · ' + when(p.expiresAt, true) + '까지'}
      </p>
    ))
  if (usage && uid) {
    return (
      <div className="store">
        <h1>내 이용내역</h1>
        {!local && <FamilyReport uid={uid} showStatus />}
        <section className="my-5 rounded-2xl border bg-white p-5">
          <h2 className="font-bold">내 이용권</h2>
          {classroom && <p>학교 코드로 무료 이용 중이에요.</p>}
          {passDetails.length ? passDetails : (
            <p className="mt-2">{passes.length ? passes.map((id) => passName(id)).join(' · ') : '현재 표시할 이용권이 없어요.'}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-4 font-bold text-blue-800">
            <Link to="/mypage">비춤 픽쳐북 학습 기록 →</Link>
            <Link to="/passes/">이용권 및 코드 등록 →</Link>
          </div>
        </section>
        {!local && shop && <OrderList uid={uid} />}
      </div>
    )
  }
  if (classroom || (!ready && !owns))
    return (
      <div className="store">
        <h1>{classroom ? '학교 코드로 무료 이용 중이에요' : uid ? '무료 탐험 중이에요' : '나만의 우주를 완성해 볼래?'}</h1>
        <p className="mt-4">
          {classroom
            ? '비춤 어휘와 비춤 픽쳐북을 모두 이용할 수 있어요.'
            : uid ? '비춤 어휘는 99일 차까지 무료예요. 지금은 이용권 없이 탐험을 계속할 수 있어요.'
            : '비춤 어휘는 99일 차까지 가입 없이 무료로 탐험해요. 회원가입하면 다른 기기에서도 내 별을 이어서 모을 수 있어요.'}
        </p>
        {!classroom && (
          <details className="vc-info">
            <summary>가족 이용권 가격과 등록 방법</summary>
            <p>비춤 어휘 100~365일 차와 비춤 픽쳐북의 비춤 동화가 포함돼요. 일반 그림책은 무료예요.</p>
            <SmartStorePlans preview />
          </details>
        )}
        <a
          className="mt-4 inline-block rounded-2xl bg-amber-100 px-5 py-3 font-bold"
          href={wordverseHome + '?start=1'}
        >
          내 우주로 가기 →
        </a>
        {uid && <FamilyReport uid={uid} />}
        {uid && !local && shop && <OrderList uid={uid} />}
      </div>
    )
  const available =
    offer && (offer.mode === 'live' || isAdmin || import.meta.env.VITE_FIREBASE_EMULATOR === '1')
  return (
    <div className="store">
      <h1>가족 이용권</h1>
      <section className="offer">
        <div className="offer-head">
          <small>비춤 어휘 · 비춤 픽쳐북</small>
          <h2>한 가족, 두 개의 책장</h2>
          <p>
            비춤 어휘에서 배운 낱말을
            <br />
            비춤 픽쳐북 속 이야기로 다시 만나요.
          </p>
        </div>
        <div className="offer-body">
          <div className="mm-between">
            <h3>{owns || !available ? '가족 통합 이용권' : '가족 통합 30일권'}</h3>
            {owns ? (
              <b>이용 중</b>
            ) : available ? (
              <strong>{money(offer!.amount)}</strong>
            ) : (
              <span>자동 갱신 없음</span>
            )}
          </div>
          <ul>
            <li>비춤 픽쳐북의 비춤 동화와 가족 학습 리포트</li>
            <li>비춤 어휘 100~365일 차까지 순서대로 학습</li>
            <li>보호자 계정의 모든 아이가 함께 이용</li>
          </ul>
          {!owns && available && <p>결제 시점부터 30일 · 1회 결제 · 자동 갱신 없음</p>}
          {passDetails}
          {!owns &&
            (available && offer ? (
              <>
                {offer.mode === 'test' && (
                  <p className="test-notice">테스트 결제 · 실제 청구와 실서비스 이용권 지급은 없어요.</p>
                )}
                {!onShop ? (
                  <>
                    <a className="buy" href={shop + '/picbook/passes/'}>
                      결제 전용 페이지 열기 →
                    </a>
                    <p className="mt-2">결제 페이지에서 같은 통합 아이디로 로그인해 주세요.</p>
                  </>
                ) : !uid ? (
                  <Link className="buy" to="/login" state={{ from: '/passes' }}>
                    로그인하고 구매하기
                  </Link>
                ) : local ? (
                  <p>온라인 계정으로 로그인해 주세요.</p>
                ) : (
                  <>
                    <div className="seller">
                      판매자 {offer.seller} · 문의 {offer.support}
                      <br />
                      <a rel="noopener noreferrer" target="_blank" href={offer.policy}>
                        이용 조건 · 환불 규정 · 개인정보 처리 안내 ↗
                      </a>
                    </div>
                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />{' '}
                      보호자로서 총 결제 금액과 이용 기간, 환불 규정을 확인하고 즉시 이용에 동의합니다.
                    </label>
                    <button disabled={!consent || busy} className="buy" onClick={buy}>
                      {busy
                        ? '결제창을 열고 있어요…'
                        : money(offer.amount) + (offer.mode === 'test' ? ' 테스트 결제' : ' 카드 결제')}
                    </button>
                  </>
                )}
              </>
            ) : (
              <SmartStorePlans />
            ))}
          {message && <p role="alert">{message}</p>}
        </div>
      </section>
      {uid && owns && <FamilyReport uid={uid} />}
      {uid && !local && shop && <OrderList uid={uid} />}
    </div>
  )
}
