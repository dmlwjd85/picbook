import { useCallback, useEffect, useState } from 'react'
import type { QueryDocumentSnapshot } from 'firebase/firestore'
import { couponPage, issueMaster, revokeCoupon, cleanCoupon } from '../lib/familyCoupons'
import { terms, type Days, formatCoupon, type Coupon } from '../lib/couponClock'
import { when } from '../lib/membership'
import './Coupons.css'

const status = { issued: '미등록', active: '사용 중', revoked: '회수', expired: '만료' }
const channels = { BM: '마스터 발급', NP: '스마트스토어 구매' }
type Source = keyof typeof channels
export function CouponDesk({ uid, onChange }: { uid: string; onChange: () => void }) {
  const [tab, setTab] = useState<Source>('BM')
  return (
    <section className="vc-desk" id="coupons">
      <div className="vc-heading">
        <h2>가족 쿠폰 관리</h2>
        <span>한 계정에 한 번 등록 · 가족 공용</span>
      </div>
      <div className="vc-tabs">
        {(['BM', 'NP'] as const).map((id) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {channels[id]} <small>{id}</small>
          </button>
        ))}
      </div>
      <CouponList key={tab} uid={uid} tab={tab} onChange={onChange} />
    </section>
  )
}
function CouponList({ uid, tab, onChange }: { uid: string; tab: Source; onChange: () => void }) {
  const [days, setDays] = useState<Days>(30)
  const [rows, setRows] = useState<Coupon[]>([])
  const [cursor, setCursor] = useState<QueryDocumentSnapshot>()
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [result, setResult] = useState('')
  const [selected, setSelected] = useState('')
  const [fresh, setFresh] = useState('')
  const [copied, setCopied] = useState('')
  const reload = useCallback(
    async (from?: QueryDocumentSnapshot) => {
      setBusy(true)
      try {
        const page = await couponPage(uid, tab, from)
        setRows((prev) => (from ? [...prev, ...page.rows] : page.rows))
        if (!from)
          setFresh((id) => (page.rows.some((c) => c.key === id && c.state === 'issued') ? id : ''))
        setCursor(page.after)
      } catch {
        setResult('쿠폰 내역을 불러오지 못했어요. 관리자 권한과 연결을 확인해 주세요.')
      } finally {
        setBusy(false)
      }
    },
    [uid, tab],
  )
  useEffect(() => {
    void reload()
  }, [reload])
  const counts = rows.reduce(
    (n, c) => {
      n[c.state] = (n[c.state] || 0) + 1
      return n
    },
    {} as Record<string, number>,
  )
  const visible = rows.filter(
    (c) =>
      (!filter || c.state === filter) &&
      (c.key.includes(cleanCoupon(query)) || (c.orderTail && c.orderTail.includes(query.trim()))),
  )
  async function issue() {
    setResult('')
    setFresh('')
    setBusy(true)
    try {
      const id = await issueMaster(uid, days)
      setFilter('')
      setQuery('')
      setFresh(id)
      await reload()
    } catch {
      setResult('발급 결과를 확인하지 못했어요. 새로고침 후 발급 목록을 먼저 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  async function revoke(c: Coupon) {
    setBusy(true)
    try {
      await revokeCoupon(uid, c)
      setSelected('')
      if (fresh === c.key) setFresh('')
      setResult('끝자리 ' + c.key.slice(-4) + ' 쿠폰을 회수했어요.')
      onChange()
      await reload()
    } catch {
      setResult('회수하지 못했어요. 새로고침 후 쿠폰 상태를 확인해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  async function copy(key: string) {
    try {
      await navigator.clipboard.writeText(formatCoupon(key))
      setCopied(key)
      setResult('쿠폰 번호를 복사했어요. 받을 분에게만 전달해 주세요.')
    } catch {
      setResult('번호를 길게 눌러 직접 복사해 주세요.')
    }
  }
  return (
    <>
      <div className="vc-heading vc-help">
        <p>
          {tab === 'BM'
            ? '선물용 쿠폰은 처음 등록한 시각부터 선택한 기간 동안 유효해요.'
            : '구매 쿠폰도 처음 등록한 시각부터 시작해요. 결제 후 등록 기한 안에 등록해야 하고, 승인된 스마트스토어 주문으로만 발급돼요.'}
        </p>
        <div>
          <button
            className="vc-secondary"
            disabled={busy}
            onClick={() => {
              setSelected('')
              setResult('')
              void reload()
            }}
          >
            목록 갱신
          </button>
          {tab === 'BM' && (
            <select
              aria-label="선물 쿠폰 기간"
              disabled={busy}
              value={days}
              onChange={(e) => setDays(Number(e.target.value) as Days)}
            >
              {terms.map((n) => (
                <option key={n} value={n}>
                  {n}일권
                </option>
              ))}
            </select>
          )}
          {tab === 'BM' && (
            <button className="vc-primary" disabled={busy} onClick={issue}>
              + BM 쿠폰 발급
            </button>
          )}
        </div>
      </div>
      {fresh && (
        <div className="vc-new">
          <b>새 마스터 쿠폰</b>
          <code>{formatCoupon(fresh)}</code>
          <button className="vc-secondary" onClick={() => void copy(fresh)}>
            번호 복사
          </button>
        </div>
      )}
      <div className="vc-filters">
        <button aria-pressed={!filter} onClick={() => setFilter('')}>
          전체 {rows.length}
        </button>
        {Object.entries(status).map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label} {counts[key] || 0}
          </button>
        ))}
        <input
          type="search"
          aria-label="쿠폰 검색"
          placeholder={tab === 'NP' ? '쿠폰 번호 또는 주문 끝 4자리' : '쿠폰 번호 검색'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {cursor && <small>지금까지 불러온 쿠폰 기준이에요.</small>}
      {result && (
        <p role="status" className="vc-message">
          {result}
        </p>
      )}
      {!visible.length && (
        <div className="vc-empty">
          {busy
            ? '목록을 확인하고 있어요.'
            : rows.length
              ? '조건에 맞는 쿠폰이 없어요.'
              : tab === 'BM'
                ? '아직 발급한 마스터 쿠폰이 없어요.'
                : '구매로 발급된 쿠폰이 없어요.'}
        </div>
      )}
      {visible.map((c) => (
        <article className="vc-line" key={c.key}>
          <div className="vc-heading">
            <div>
              <b className={'vc-status ' + c.state}>{status[c.state]}</b>
              <code>
                {c.state === 'issued'
                  ? formatCoupon(c.key)
                  : c.channel + '-••••-••••-••••-' + c.key.slice(-4)}
              </code>
              {c.orderTail && <small>상품주문 끝자리 {c.orderTail}</small>}
            </div>
            <div>
              {c.state === 'issued' && (
                <button className="vc-secondary" onClick={() => void copy(c.key)}>
                  {copied === c.key ? '복사됨' : '복사'}
                </button>
              )}
              {(c.state === 'active' || c.state === 'issued') && (
                <button className="vc-cancel" disabled={busy} onClick={() => setSelected(c.key)}>
                  회수
                </button>
              )}
            </div>
          </div>
          <div className="vc-dates">
            <strong>
              {c.days}일권{c.amount > 0 && ' · ' + c.amount.toLocaleString('ko-KR') + '원'}
            </strong>
            <span>발급 {when(c.createdAt, true)}</span>
            {c.paidAt && <span>결제 {when(c.paidAt, true)}</span>}
            {c.registerBy && !c.usedAt && <span>등록 기한 {when(c.registerBy, true)}</span>}
            {c.usedAt && <span>등록 {when(c.usedAt, true)}</span>}
            {c.expiresAt && <span>만료 {when(c.expiresAt, true)}</span>}
          </div>
          {selected === c.key && (
            <div className="vc-confirm">
              <p>
                회수하면 이 쿠폰을 더 이상 쓸 수 없어요.{' '}
                {tab === 'NP' && '환불은 스마트스토어에서 별도로 처리해 주세요.'}
              </p>
              <button disabled={busy} className="vc-secondary" onClick={() => setSelected('')}>
                취소
              </button>
              <button disabled={busy} className="vc-cancel" onClick={() => void revoke(c)}>
                회수 확정
              </button>
            </div>
          )}
        </article>
      ))}
      {cursor && (
        <button className="vc-secondary" disabled={busy} onClick={() => void reload(cursor)}>
          쿠폰 더 보기
        </button>
      )}
      <small>
        시각은 한국 시간 기준이에요. 회원 목록에서 발급 유형별로 사용 중인 가족을 확인할 수 있어요.
      </small>
    </>
  )
}
