import { InflowPanel } from './InflowPanel'
import AccountClosure from '../components/AccountClosure'
import type { Outcome } from '../lib/accountClosure'
import { PaymentInbox } from '../components/PaymentInbox'
import { GuestPanel } from './GuestPanel'
import { CouponDesk } from '../components/CouponDesk'
import SchoolAdmin from '../components/SchoolAdmin'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { dayLabel, mostAdvanced, reviewReason, shortTime } from '../lib/memberReview'
import { summarizeFunnel } from '../lib/progressFunnel'
import { liveDay, studying } from '../lib/studyStatus'
import { SiteLayout } from '../components/site/SiteHeader'
import { BICHUM_HOME } from '../lib/cutover'
import { useUserAccountStore } from '../state/userAccountStore'
import {
  PAGE,
  watchMembers,
  manageGift,
  type DirectoryEntry,
  type DirectoryState,
} from '../lib/memberDirectory'
import { GIFT, DAY, isActive, passName, passStatus, sourceName, when, money } from '../lib/membership'
import OrderList from '../components/OrderList'
import ProgressFunnel from '../components/ProgressFunnel'
import { MemberCoins } from '../components/MemberCoins'
import { MemberHistory } from '../components/MemberHistory'
import { matchesFamily, memberCounts, normalizeMember } from '../lib/membership'
import './Commerce.css'
import './Members.css'
import './MemberDesk.css'

function StudyLight({ label }: { label: string }) {
  return label ? (
    <span className="mm-light">
      <i aria-hidden="true" />
      {label} 학습 중
    </span>
  ) : null
}
function Meter({ value }: { value: number }) {
  return (
    <span className="mm-meter">
      <progress max={100} value={value} aria-label="비춤 어휘 기본 과정 진도율" />
      <b>{value}%</b>
    </span>
  )
}
function Detail({
  admin,
  entry: m,
  selected,
  clock,
  close,
  refresh,
  onClosed,
}: {
  admin: string
  clock: number
  entry: DirectoryEntry
  selected?: string
  close: () => void
  refresh: () => void
  onClosed: (result: Outcome) => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [days, setDays] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [childId, choose] = useState(selected)
  const child = m.people.find((c) => c.id === childId) ?? m.people[0]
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
    <dialog
      className="mm-dialog mm-family-detail"
      aria-labelledby="member-title"
      ref={modal}
      onCancel={close}
    >
      <header>
        <div>
          <small>
            {m.login} · {when(m.joined)} 가입
          </small>
          <h2 id="member-title">{m.name || m.login || '이름 미등록'} 가족</h2>
        </div>
        <button onClick={close} aria-label="상세 닫기">
          닫기
        </button>
      </header>
      <section>
        <h3>아이별 학습</h3>
        <div className="mh-children" role="group" aria-label="아이 선택">
          {m.people.map((c) => (
            <button type="button" key={c.id} aria-pressed={child?.id === c.id} onClick={() => choose(c.id)}>
              <strong>{c.name}</strong> <StudyLight label={studying(m.signals, clock, c.id)} />
              <small>
                {dayLabel(c.progress.reached)} · {c.days}개 완료
              </small>
            </button>
          ))}
        </div>
        {child && <MemberCoins key={m.uid + ':' + child.id} admin={admin} uid={m.uid} child={child} />}
        {child && <MemberHistory key={child.id} child={child} live={liveDay(m.signals, clock, child.id)} />}
        {!m.people.length && <p>아직 아이 프로필이 없어요.</p>}
        <p>
          <StudyLight label={studying(m.signals, clock, 'family')} /> 가족 공용 기록 · 비춤 픽쳐북{' '}
          {m.shared.written}문장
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
              <strong>
                {passName(p.id, p.days)}
                {p.id.startsWith('voucher_') && ' · ' + p.id.slice(-4)}
              </strong>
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
          <p>
            {m.passes === undefined
              ? '이용권 확인 중…'
              : m.passes
                ? '등록한 이용권이 없어요.'
                : '조회 실패 · 새로고침 후 다시 시도해 주세요.'}
          </p>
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
      <AccountClosure key={m.uid} actor={admin} target={m.uid} login={m.login} mode="master" onFinish={onClosed} />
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
  '14일 이상 미학습 가족',
  '지금 학습 중',
  '학습 기록 있음',
  '학습 기록 없음',
  '진도 확인 필요',
  '최근 7일 학습',
  '14일 이상 쉰 아이',
  '아이 미등록',
]
const sections = ['회원 · 진도', '진도 분석', '비회원 전환', '이용권 · 학교', '유입 경로']
const sorts = ['최근 학습순', '최근 가입순', '최고 도달순', '오래된 학습순', '이름순']
const review = (m: DirectoryEntry) => m.people.some(c => !!reviewReason(c))
function Directory({ admin }: { admin: string }) {
  const [view, setView] = useState<DirectoryState>({ rows: [] })
  const [section, setSection] = useState(() => location.hash === '#inflow' ? 4 : 0)
  const [sort, setSort] = useState(0)
  const [shown, setShown] = useState(PAGE)
  const [allPasses, checkPasses] = useState(false)
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<'loading' | 'live' | 'reconnecting' | 'error'>('loading')
  const [reachMode, setReachMode] = useState(true)
  const [filter, setFilter] = useState('전체')
  const [search, setSearch] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get('find')?.slice(0, 80) ?? '',
  )
  const [selected, select] = useState<string>()
  const [detailId, setDetail] = useState<string>()
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(Date.now)
  const listener = useRef<ReturnType<typeof watchMembers> | null>(null)
  const { rows: data, total } = view
  const detail = data.find((m) => m.uid === detailId)
  const error = state === 'error'
  const busy = state === 'loading'
  const clock = state === 'live' ? now : 0
  const load = () => {
    setRevision((v) => v + 1)
  }
  useEffect(() => {
    setState('loading')
    const source = watchMembers(
      admin,
      (result) => {
        setNow(Date.now())
        setView(result)
      },
      (mode) => {
        setState(mode)
        if (mode === 'error') {
          setView({ rows: [] })
          setDetail(undefined)
        }
      },
    )
    listener.current = source
    return () => {
      listener.current = null
      source.stop()
    }
  }, [admin, revision])
  useEffect(() => {
    // No network polling. Sweep expired lamps locally, even with no new writes.
    const tick = () => setNow(Date.now())
    const timer = window.setInterval(tick, 3000)
    const online = () => setRevision((n) => n + 1)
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
      m.people.some((c) => c.learned) || m.shared.written > 0,
      !m.people.some((c) => c.learned) && !m.shared.written,
      review(m),
      m.people.some(c => c.learned && c.lastStudy >= now - 7 * DAY),
      m.people.some(c => c.learned && c.lastStudy > 0 && c.lastStudy < now - 14 * DAY && !studying(m.signals, clock, c.id)),
      !m.people.length,
    ]
    return { m, active, paid, soon, visible, lamp }
  })
  const stats = memberCounts(data, now)
  const query = normalizeMember(search)
  const candidates = list.filter(({ m }) => matchesFamily(m, query))
  const byPass = filters.indexOf(filter) >= 1 && filters.indexOf(filter) <= 7
  const found = candidates.filter((item) => item.visible[filters.indexOf(filter)])
  found.sort((a, b) => {
    if (sort === 1) return 0
    if (sort === 2) return mostAdvanced(b.m) - mostAdvanced(a.m)
    if (sort === 3) return (a.m.last || Infinity) - (b.m.last || Infinity)
    if (sort === 4) return a.m.name.localeCompare(b.m.name, 'ko')
    return Number(!!b.lamp) - Number(!!a.lamp) || b.m.last - a.m.last
  })
  const visible = found.slice(0, shown)
  // Live readers are always visible, even on the first page.
  if (found.length > shown) visible.push(...found.slice(shown).filter((item) => item.lamp))
  const passTargets = allPasses ? list : section !== 0 ? [] : byPass ? candidates : visible
  const needsPasses = passTargets.filter(({ m }) => m.passes === undefined)
  const failures = passTargets.filter(({ m }) => m.passes === null).length
  useEffect(() => {
    if (state === 'live')
      listener.current?.inspect([...(detail ? [detail.uid] : []), ...needsPasses.map(({ m }) => m.uid)])
  }, [state, detail, needsPasses])
  const completePasses = list.every(({ m }) => m.passes != null)
  const count = (n: number) => (total == null ? '—' : n.toLocaleString('ko-KR'))
  function changeFilter(next: string) {
    setFilter(next)
    setSection(0)
    setShown(PAGE)
  }
  function inspect(m: DirectoryEntry, id?: string) {
    select(id ?? (query ? m.people.find((c) => normalizeMember(c.name).includes(query))?.id : undefined))
    setDetail(m.uid)
  }
  const matchingChildren = candidates.reduce((n, { m }) => n + m.people.filter(
    c => normalizeMember(c.name).includes(query),
  ).length, 0)
  const tab = (n: number) => {
    if(n === 4 || location.hash === '#inflow') history.replaceState(history.state, '', location.pathname + location.search + (n === 4 ? '#inflow' : ''))
    setSection(n)
    setShown(PAGE)
  }
  const children = data.flatMap(m => m.people)
  const liveFamilies = list.filter(v => v.lamp).length
  const flagged = children.filter(c => reviewReason(c)).length
  const mode = state === 'live' ? '실시간 연결' : error ? '연결 끊김' : busy ? '확인 중' : '재연결 중'
  const analysis = section === 1 && view.funnel && reachMode
    ? { ...summarizeFunnel(data.map(m => m.people.map(c => c.progress.reached))), at: view.funnel.at }
    : view.funnel
  const jump = (next: string) => { setSearch(''); changeFilter(next) }
  return (
    <div className="mm-wrap md-desk">
      <div className="md-heading">
        <div>
          <a href={BICHUM_HOME} className="md-back">‹ 비춤 연구소</a>
          <h1>회원 관리</h1>
        </div>
        <div className="md-status">
          <div role="status" data-state={state}><i />{mode}
            <small>{view.checked && !error ? '최근 수신 ' + shortTime(view.checked) : '서버 확인 중'}</small>
          </div>
          <Link to="/stats" className="mm-refresh md-stats">통계</Link>
          <button aria-label="새로고침" className="mm-refresh" onClick={() => { setNotice(''); load() }} disabled={busy}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 4v6h-6M3 20v-6h6M4 10a8.2 8.2 0 0 1 15-3l2 3M20 14a8.2 8.2 0 0 1-15 3l-2-3" />
            </svg>새로고침
          </button>
        </div>
      </div>
      {error && <p role="alert">회원 정보를 불러오지 못했어요. 관리자 권한과 네트워크를 확인해 주세요.</p>}
      {state === 'reconnecting' && <p role="status" className="md-warning">연결을 기다리고 있어요. 마지막으로 확인한 기록이며 지금 학습 상태는 잠시 숨겼어요.</p>}
      {notice && <p role="status">{notice}</p>}
      <PaymentInbox key={admin} admin={admin} />
      <div className="md-cards">
        {[
          { title: '가입 가족', n: count(data.length), sub: '등록한 아이 ' + count(stats.profiles) + '명', filter: '전체' },
          { title: '지금 학습 중', n: clock ? count(liveFamilies) : '—', sub: '최근 90초 · 가족 기준', filter: '지금 학습 중' },
          { title: '최근 7일 학습', n: count(stats.active), sub: '학습 경험 ' + count(stats.learners) + '명', filter: '최근 7일 학습' },
          { title: '진도 확인 필요', n: count(flagged), sub: '이전 수업 미완료 등', filter: '진도 확인 필요' },
        ].map((c, i) => <button key={c.title} type="button" disabled={!clock} onClick={() => jump(c.filter)}
          aria-pressed={section === 0 && filter === c.filter && !query}>
          <span>{i === 1 && <i/>}{c.title}</span>
          <strong>{c.n} <em>{i < 2 ? '가족' : '명'}</em></strong>
          <small>{c.sub}</small>
        </button>)}
      </div>
      <nav className="md-tabs" aria-label="회원 관리 메뉴">
        {sections.map((s,i) => <button key={s} aria-current={section === i ? 'page' : undefined}
          onClick={() => tab(i)}>{s}</button>)}
      </nav>
      {section === 4 && total != null && !error && <InflowPanel key={revision} admin={admin} now={now} members={data} connected={state === 'live'} />}
      {section === 2 && total != null && !error && <GuestPanel key={revision} admin={admin} now={now} connected={state === 'live'} />}
      {section === 1 && <div className="md-analysis">
        <div className="md-split">
          <h2>아이별 학습 분포</h2>
          <div className="md-toggle">
            <button aria-pressed={reachMode} onClick={() => setReachMode(true)}>최고 도달</button>
            <button aria-pressed={!reachMode} onClick={() => setReachMode(false)}>완료 수</button>
          </div>
        </div>
        <p>{reachMode ? '풀이 기록이 있는 가장 높은 일차예요. 앞 수업을 다시 풀어도 낮아지지 않아요.' : '여섯 문제를 모두 푼 수업의 개수예요. 순서와 관계없이 수업마다 한 번씩 세요.'}</p>
        <ProgressFunnel result={analysis} connected={state === 'live'} reached={reachMode} />
        <h2>기록 점검</h2>
        <p>지금 서버에 저장된 아이 프로필 {count(children.length)}개를 비교했어요. 아래 항목은 한 아이에게 함께 나타날 수 있어요.</p>
        <div className="md-audit">
          <span>앞 수업 미완료<b>{children.filter(c => c.progress.skipped.length).length}명</b></span>
          <span>초기화 전 진도가 더 높음<b>{children.filter(c => c.previousReach).length}명</b></span>
          <span>풀이 수 형식 이상<b>{children.filter(c => c.progress.invalid).length}명</b></span>
        </div>
        <button className="mm-refresh" onClick={() => jump('진도 확인 필요')}>확인할 아이 보기 ›</button>
      </div>}
      {section === 3 && <>
        <CouponDesk uid={admin} onChange={() => void load()} />
        <SchoolAdmin uid={admin} />
      </>}
      {section === 0 && <>
      <div className="mm-totals">
        <span>
          유료 이용 중{' '}
          {completePasses && total != null ? (
            list.filter((v) => v.paid).length + '가족'
          ) : allPasses ? (
            failures ? (
              '일부 조회 실패'
            ) : (
              '확인 중…'
            )
          ) : (
            <button type="button" disabled={state !== 'live'} onClick={() => checkPasses(true)}>
              전체 확인
            </button>
          )}
        </span>
        <span>
          최근 7일 학습 <b>{count(list.filter(v => v.visible[13]).length)}가족</b>
        </span>
      </div>
      <div className="md-tools">
        <div className="mm-search">
          <label className="md-input">
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
            </svg>
            <input type="search" aria-label="회원 검색" placeholder="아이 이름, 보호자, 아이디 검색" maxLength={80}
              value={search} onChange={e => { setSearch(e.target.value); setShown(PAGE) }} />
          </label>
          <select aria-label="이용 상태" value={filter} onChange={e => changeFilter(e.target.value)}>
            {filters.map(f => <option key={f}>{f}</option>)}
          </select>
          <select aria-label="정렬 기준" value={sort} onChange={e => { setSort(Number(e.target.value)); setShown(PAGE) }}>
            {sorts.map((s,i) => <option key={s} value={i}>{s}</option>)}
          </select>
        </div>
        <div className="md-chips">
          {[0,9,12,14,7,11].map(i => <button key={i} aria-pressed={filter === filters[i]} onClick={() => changeFilter(filters[i])}>
            {i === 14 ? '14일 이상 쉼' : filters[i]}
            {i !== 7 && total != null && (i !== 9 || clock > 0) && <b>{candidates.filter(v => v.visible[i]).length}</b>}
          </button>)}
        </div>
      </div>
      {filter === '진도 확인 필요' && <p className="md-warning">표시가 붙은 아이의 상세 화면에서 미완료 수업과 이전 기록을 확인하세요. 복습이나 초기화 이력도 함께 살펴보세요.</p>}
      {filter === '학습 중단 14일 이상' && <p className="md-warning">학습 경험이 있고 마지막 기록이 14일 이상 지난 아이가 있는 가족이에요.</p>}
      <div className="mm-found">
        <span role="status">
          {busy ? (
            '회원 확인 중…'
          ) : error ? (
            '회원 목록을 확인해 주세요.'
          ) : (
            <>
              {query || filter !== '전체' ? '검색 결과' : '전체 목록'} <b>{found.length}가족</b> ·{' '}
              {visible.length}가족 표시
              {query && filter === '전체' && matchingChildren > 0 && ' · 이름 일치 ' + matchingChildren + '명'}
              {byPass && needsPasses.length > 0 && ' · 이용권 확인 중…'}
            </>
          )}
        </span>
        {(query || filter !== '전체') && (
          <button
            type="button"
            onClick={() => {
              setSearch('')
              changeFilter('전체')
            }}
          >
            조건 초기화
          </button>
        )}
      </div>
      {failures > 0 && (
        <p role="alert">이용권 {failures}건을 확인하지 못했어요. 새로고침 후 다시 확인해 주세요.</p>
      )}
      <div className="mm-table">
        <div className="mm-columns">
          <span>가족 · 아이</span>
          <span>이용권</span>
          <span>비춤 어휘 · 최고 도달</span>
          <span>픽쳐북</span>
          <span>최근 학습</span>
          <span />
        </div>
        {visible.map(({ m, active, soon, lamp }) => (
          <div className="mm-family" key={m.uid}>
            <button className="mm-summary" type="button" onClick={() => inspect(m)}>
              <span>
                <strong>{m.name || '이름 미등록'}</strong>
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
                ) : m.passes === undefined ? (
                  '확인 중…'
                ) : (
                  '조회 실패'
                )}
              </span>
              <span className="mm-family-avg">
                {m.people.length ? '가족 평균 ' + m.percent + '%' : '아이 미등록'} · 픽쳐북 {m.written}문장
                <StudyLight label={lamp} />
              </span>
              <span className="mm-open">가족 상세 ›</span>
            </button>
            {m.people.map((c) => {
              const match = !!query && normalizeMember(c.name).includes(query)
              const day = liveDay(m.signals, clock, c.id)
              const check = reviewReason(c)
              return (
                <button
                  key={c.id}
                  className={'mm-reader' + (match ? ' mm-match' : '')}
                  type="button"
                  onClick={() => inspect(m, c.id)}
                >
                  <span className="mm-child-name">
                    <span aria-hidden="true">{c.name.slice(0, 1)}</span>
                    <strong>{match ? <mark>{c.name}</mark> : c.name}</strong>
                    <StudyLight label={studying(m.signals, clock, c.id)} />
                    {day > 0 && <span className="md-now">지금 {day}일 차</span>}
                    {check && <small className="md-flag">{check}</small>}
                  </span>
                  <span className="mm-lesson">
                    <strong>{dayLabel(c.progress.reached)}</strong>
                    {c.progress.reached > 0 && <span className="md-steps">{c.progress.solvedByDay.get(c.progress.reached)} / 6문제</span>}
                    <small>완료 {c.days}개 · 진행 중 {c.progress.inProgress}개</small>
                    <Meter value={c.percent} />
                  </span>
                  <span>
                    <small className="mm-mobile">픽쳐북</small>
                    {c.written}문장
                  </span>
                  <span>
                    <small className="mm-mobile">최근 학습</small>
                    {when(c.lastStudy, true)}
                    {c.progress.lastDay && <small>최근 풀이 {dayLabel(c.progress.lastDay)}</small>}
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              )
            })}
          </div>
        ))}
        {!busy &&
          !found.length &&
          !error &&
          state === 'live' &&
          !(byPass && (needsPasses.length || failures)) && (
            <p className="p-8 text-center">
              {data.length ? '조건에 맞는 회원이 없어요.' : '아직 가입한 회원이 없어요.'}
            </p>
          )}
      </div>
      {visible.length < found.length && (
        <button className="mm-refresh mt-4" onClick={() => setShown((n) => n + PAGE)} disabled={busy}>
          다음 회원 불러오기
        </button>
      )}
      </>}
      {detail && (
        <Detail
          admin={admin}
          entry={detail}
          selected={selected}
          clock={clock}
          close={() => setDetail(undefined)}
          onClosed={(result) => {
            setDetail(undefined)
            setNotice(result === 'done' ? '회원 삭제가 완료됐어요.' : '회원 삭제를 접수했어요. 서버에서 남은 기록을 정리하고 있어요.')
          }}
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
  if (!uid) return <Navigate to="/login" state={{ from: '/members' + location.hash }} replace />
  return (
    <SiteLayout>
      {admin && !uid.startsWith('local:') ? (
        <Directory key={uid} admin={uid} />
      ) : (
        <div className="mm-wrap">
          <h1>관리자 전용 화면이에요</h1>
          <a href={BICHUM_HOME}>통합 홈으로 돌아가기</a>
        </div>
      )}
    </SiteLayout>
  )
}
