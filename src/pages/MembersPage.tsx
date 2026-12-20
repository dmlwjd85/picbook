import { CouponDesk } from '../components/CouponDesk'
import SchoolAdmin from '../components/SchoolAdmin'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { studying } from '../lib/studyStatus'
import { SiteLayout } from '../components/site/SiteHeader'
import { useUserAccountStore } from '../state/userAccountStore'
import { PAGE, watchMembers, manageGift, type DirectoryEntry, type DirectoryState } from '../lib/memberDirectory'
import { GIFT, DAY, isActive, passName, passStatus, sourceName, when, money } from '../lib/membership'
import OrderList from '../components/OrderList'
import ProgressFunnel from '../components/ProgressFunnel'
import './Commerce.css'

function StudyLight({ label }: { label: string }) {
  return label ? <span className="mm-light"><i aria-hidden="true" />{label} 학습 중</span> : null
}
function Meter({ value }: { value: number }) {
  return (
    <div className="mm-meter">
      <progress max={100} value={value} aria-label="비춤 어휘 기본 과정 진도율" />
      <b>{value}%</b>
    </div>
  )
}
function Detail({
  admin,
  entry: m,
  clock,
  close,
  refresh,
}: {
  admin: string
  clock: number
  entry: DirectoryEntry
  close: () => void
  refresh: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [days, setDays] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const gift = m.passes?.find((p) => p.id === GIFT)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  const act = async () => {
    if (busy || days === undefined) return
    setBusy(true)
    setError(false)
    try {
      await manageGift(admin, m.uid, days, gift?.grantedAt)
      refresh()
    } catch {
      setError(true)
      setBusy(false)
    }
  }
  return (
    <dialog className="mm-dialog" aria-labelledby="member-title" ref={modal} onCancel={close}>
      <header>
        <div>
          <small>
            {m.login} · {when(m.joined)} 가입
          </small>
          <h2 id="member-title">{m.name} 가족</h2>
        </div>
        <button onClick={close} aria-label="상세 닫기">
          닫기
        </button>
      </header>
      <section>
        <h3>아이별 학습</h3>
        {m.people.map((c) => (
          <article key={c.id}>
            <div className="mm-between">
              <div><strong>{c.name}</strong> <StudyLight label={studying(m.signals, clock, c.id)} /></div>
              <small>최근 학습 {when(Math.max(c.updated, c.last))}</small>
            </div>
            <Meter value={c.percent} />
            <p>
              비춤 어휘 {c.days} / 365일 · 비춤 픽쳐북 {c.written}문장
              {c.written > 0 ? ' · 정확도 ' + c.accuracy + '%' : ''}
            </p>
          </article>
        ))}
        {!m.people.length && <p>아직 아이 프로필이 없어요.</p>}
        <p>
          <StudyLight label={studying(m.signals, clock, 'family')} /> 가족 공용 기록 · 비춤 픽쳐북 {m.shared.written}문장
          {m.shared.written > 0 ? ' · 정확도 ' + m.shared.accuracy + '%' : ''}
        </p>
        <small>
          {m.backfilled
            ? '비춤 픽쳐북은 이전 기록까지 포함했어요.'
            : '비춤 픽쳐북은 집계를 시작한 뒤 완료한 횟수예요.'}{' '}
          반복 연습도 포함해요.
        </small>
      </section>
      <section>
        <h3>보유 이용권</h3>
        {m.passes?.map((p) => (
          <article key={p.id}>
            <div className="mm-between">
              <strong>{passName(p.id, p.days)}{p.id.startsWith('voucher_') && ' · ' + p.id.slice(-4)}</strong>
              <b>{passStatus(p)}</b>
            </div>
            <p>
              {sourceName(p)}
              {p.amount ? ' · ' + money(p.amount) : ''}
            </p>
            <small>
              {when(p.grantedAt, true)}
              {p.expiresAt ? ' ~ ' + when(p.expiresAt, true) : ' 등록'}
            </small>
          </article>
        ))}
        {!m.passes?.length && (
          <p>{m.passes === undefined ? '이용권 확인 중…' : m.passes ? '등록한 이용권이 없어요.' : '조회 실패 · 새로고침 후 다시 시도해 주세요.'}</p>
        )}
        {m.passes && (
          <div className="mm-action">
            {days === undefined ? (
              <>
                {gift && isActive(gift) ? (
                  <button onClick={() => setDays(0)}>초대권 회수</button>
                ) : (
                  <>
                    {[7, 30].map((n) => (
                      <button key={n} onClick={() => setDays(n)}>
                        {n}일 초대권 지급
                      </button>
                    ))}
                  </>
                )}
              </>
            ) : (
              <>
                <p>
                  {m.name}({m.login}) 가족의{' '}
                  {days ? days + '일 초대권을 지급할까요?' : '초대권을 지금 회수할까요?'}
                </p>
                <small>결제 내역과 기존 코드 이용권은 유지돼요.</small>
                <button disabled={busy} onClick={act}>
                  {days ? '지급 확정' : '회수 확정'}
                </button>
                <button disabled={busy} onClick={() => setDays(undefined)}>
                  취소
                </button>
              </>
            )}
            {error && <p role="alert">변경하지 못했어요. 새로고침 후 다시 확인해 주세요.</p>}
          </div>
        )}
        {import.meta.env.VITE_STORE_ORIGIN && <OrderList uid={m.uid} />}
      </section>
    </dialog>
  )
}
const filters = [
  '전체',
  '스마트스토어 구매',
  '마스터 쿠폰',
  '카드 결제',
  '코드 등록',
  '초대권',
  '이용권 없음',
  '만료 임박',
  '14일 이상 미학습',
  '지금 학습 중',
]
function Directory({ admin }: { admin: string }) {
  const [view, setView] = useState<DirectoryState>({ rows: [], more: false })
  const [shown, setShown] = useState(PAGE)
  const [aggregate, setAggregate] = useState(false)
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<'loading' | 'live' | 'reconnecting' | 'error'>('loading')
  const [filter, setFilter] = useState('전체')
  const [search, setSearch] = useState('')
  const [detailId, setDetail] = useState<string>()
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(Date.now)
  const cache = useRef(new Map<string, NonNullable<DirectoryEntry['passes']> | null>())
  const { rows: data, total } = view
  const detail = data.find(m => m.uid === detailId)
  const error = state === 'error'
  const busy = state === 'loading'
  const clock = state === 'live' ? now : 0
  const load = () => {
    cache.current.clear()
    setRevision(v => v + 1)
  }
  useEffect(() => {
    setState('loading')
    return watchMembers(admin, shown, aggregate, cache.current, result => {
      setNow(Date.now())
      setView(result)
    }, mode => {
      setState(mode)
      if (mode === 'error') {
        setView({ rows: [], more: false })
        setDetail(undefined)
        cache.current.clear()
      }
    })
  }, [admin, shown, revision, aggregate])
  useEffect(() => {
    // No network polling. Sweep expired lamps locally, even with no new writes.
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, 3000)
    const online = () => setRevision(n => n + 1)
    const offline = () => setState('reconnecting')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const list = data.map((m) => {
    const active = m.passes
      ?.filter((p) => isActive(p, now))
      .sort((a, b) => Number(b.source === 'toss') - Number(a.source === 'toss'))
    const paid = active?.some((p) => p.source === 'toss' || p.source === 'smartstore')
    const soon = active?.some((p) => Date.parse(p.expiresAt) < now + 7 * DAY)
    const lamp = studying(m.signals, clock)
    const visible = [
      true,
      active?.some((p) => p.source === 'smartstore'),
      active?.some((p) => p.source === 'masterCoupon'),
      active?.some((p) => p.source === 'toss'),
      active?.some((p) => p.source === 'key'),
      active?.some((p) => p.source === 'gift'),
      active?.length === 0,
      soon,
      !lamp && (m.last || Date.parse(m.joined)) < now - 14 * DAY,
      !!lamp,
    ]
    return { m, active, paid, soon, visible, lamp }
  })
  const found = list.filter(
    ({ m, visible }) =>
      visible[filters.indexOf(filter)] &&
      [m.login, m.name, ...m.people.map((p) => p.name)].some((s) =>
        s.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  )
  return (
    <div className="mm-wrap">
      <div className="mm-between">
        <div>
          <small>비춤 어휘 · 비춤 픽쳐북  /  마스터</small>
          <h1>회원 관리</h1>
        </div>
        <button
          className="mm-refresh"
          onClick={() => {
            setNotice('')
            void load()
          }}
          disabled={busy}
        >
          {busy ? '불러오는 중…' : '새로고침'}
        </button>
      </div>
      <div className="mm-livebar">
        <span role="status">{state === 'live' ? '진도 실시간 반영 중' : error ? '연결 끊김' : busy ? '회원 정보 확인 중…' : '다시 연결 중 · 학습 상태 확인 대기'}</span>
        <button type="button" onClick={() => setFilter(filter === '지금 학습 중' ? '전체' : '지금 학습 중')}
          aria-pressed={filter === '지금 학습 중'} disabled={state !== 'live'}>
          <i aria-hidden="true" />지금 학습 중 <b>{state === 'live' ? list.filter(item => item.lamp).length : '—'}가족</b>
        </button>
      </div>
      {error && (
        <p role="alert">회원 정보를 불러오지 못했어요. 관리자 권한과 네트워크를 확인해 주세요.</p>
      )}
      {notice && <p role="status">{notice}</p>}
      <CouponDesk uid={admin} onChange={() => void load()} />
      <SchoolAdmin uid={admin} />
      <div className="mm-stats">
        {[
          ['전체 가족', total],
          ['등록한 아이', data.reduce((s, m) => s + m.people.length, 0)],
          ['유료 이용 중', list.filter((v) => v.paid).length],
          ['최근 7일 학습', list.filter(({ m }) => m.last >= now - 7 * DAY).length],
        ].map(([s, n]) => (
          <div key={s}>
            <span>{s}</span>
            <strong>{total === undefined ? '—' : n}</strong>
          </div>
        ))}
      </div>
      <p className="mm-caption">
        학습을 시작하면 가입 순서와 관계없이 목록에 나타나요. 초록불은 어휘 수업이나 픽쳐북 타자 활동이 90초간 없으면 꺼져요.
        검색과 이용 현황은 불러온 {data.length}가족 기준이고, 어휘 진도는 아이별 365일 과정의 평균이에요.
      </p>
      <ProgressFunnel result={view.funnel} expanded={aggregate} connected={state === 'live'} toggle={() => setAggregate(v => !v)} />
      <div className="mm-search">
        <input
          type="search"
          aria-label="회원 검색"
          placeholder="아이디, 보호자 또는 아이 별명 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="이용 상태" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {filters.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <div className="mm-table">
        <div className="mm-columns">
          <span>가족 · 아이디</span>
          <span>이용권</span>
          <span>비춤 어휘 진도</span>
          <span>비춤 픽쳐북 연습</span>
          <span>최근 학습</span>
        </div>
        {found.map(({ m, active, soon, lamp }) => (
          <button key={m.uid} className="mm-columns" onClick={() => setDetail(m.uid)}>
            <span>
              <strong>{m.name}</strong> <StudyLight label={lamp} />
              <small>
                {m.login} · 아이 {m.people.length}명
              </small>
            </span>
            <span>
              {active?.length ? (
                <>
                  <b className="mm-badge">
                    {sourceName(active[0])}
                    {active.length > 1 ? ' 외 ' + (active.length - 1) : ''}
                  </b>
                  <small>{soon ? '7일 내 만료' : passName(active[0].id, active[0].days)}</small>
                </>
              ) : active ? (
                '무료'
              ) : (
                m.passes === undefined ? '확인 중…' : '조회 실패'
              )}
            </span>
            <span>
              <small className="mm-mobile">비춤 어휘</small>
              {m.people.length ? <Meter value={m.percent} /> : '—'}
            </span>
            <span>
              <small className="mm-mobile">비춤 픽쳐북</small>
              {m.written}문장
            </span>
            <span>
              <small className="mm-mobile">최근 학습</small>
              {when(m.last)}
            </span>
            <span aria-hidden>›</span>
          </button>
        ))}
        {!busy && !found.length && !error && (
          <p className="p-8 text-center">
            {data.length ? '조건에 맞는 회원이 없어요.' : '아직 가입한 회원이 없어요.'}
          </p>
        )}
      </div>
      {view.more && (
        <button className="mm-refresh mt-4" onClick={() => setShown(n => n + PAGE)} disabled={busy}>
          다음 회원 불러오기
        </button>
      )}
      {detail && (
        <Detail
          admin={admin}
          entry={detail}
          clock={clock}
          close={() => setDetail(undefined)}
          refresh={() => {
            setDetail(undefined)
            setNotice('초대권을 변경했어요.')
            void load()
          }}
        />
      )}
    </div>
  )
}
export default function MembersPage() {
  const uid = useUserAccountStore((s) => s.sessionKey)
  const admin = useUserAccountStore((s) => s.isAdmin)
  if (!uid) return <Navigate to="/login" state={{ from: '/members' }} replace />
  return (
    <SiteLayout>
      {admin && !uid.startsWith('local:') ? (
        <Directory key={uid} admin={uid} />
      ) : (
        <div className="mm-wrap">
          <h1>관리자 전용 화면이에요</h1>
          <Link to="/together">통합 홈으로 돌아가기</Link>
        </div>
      )}
    </SiteLayout>
  )
}
