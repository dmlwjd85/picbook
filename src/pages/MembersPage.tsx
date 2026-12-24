import { GuestPanel } from './GuestPanel'
import { CouponDesk } from '../components/CouponDesk'
import SchoolAdmin from '../components/SchoolAdmin'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { studying } from '../lib/studyStatus'
import { SiteLayout } from '../components/site/SiteHeader'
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
import { MemberHistory } from '../components/MemberHistory'
import { matchesFamily, memberCounts, normalizeMember } from '../lib/membership'
import './Commerce.css'
import './Members.css'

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
}: {
  admin: string
  clock: number
  entry: DirectoryEntry
  selected?: string
  close: () => void
  refresh: () => void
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
                {c.days}일 완료 · {c.percent}%
              </small>
            </button>
          ))}
        </div>
        {child && <MemberHistory key={child.id} child={child} />}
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
  '학습 기록 있음',
  '학습 기록 없음',
]
function Directory({ admin }: { admin: string }) {
  const [view, setView] = useState<DirectoryState>({ rows: [] })
  const [shown, setShown] = useState(PAGE)
  const [allPasses, checkPasses] = useState(false)
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<'loading' | 'live' | 'reconnecting' | 'error'>('loading')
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
    ]
    return { m, active, paid, soon, visible, lamp }
  })
  const stats = memberCounts(data, now)
  const query = normalizeMember(search)
  const candidates = list.filter(({ m }) => matchesFamily(m, query))
  const byPass = filters.indexOf(filter) >= 1 && filters.indexOf(filter) <= 7
  const found = candidates.filter((item) => item.visible[filters.indexOf(filter)])
  const visible = found.slice(0, shown)
  // Live readers are always visible, even on the first page.
  if (found.length > shown) visible.push(...found.slice(shown).filter((item) => item.lamp))
  const passTargets = allPasses ? list : byPass ? candidates : visible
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
    setShown(PAGE)
  }
  function inspect(m: DirectoryEntry, id?: string) {
    select(id ?? (query ? m.people.find((c) => normalizeMember(c.name).includes(query))?.id : undefined))
    setDetail(m.uid)
  }
  return (
    <div className="mm-wrap">
      <div className="mm-between">
        <div>
          <small>비춤 어휘 · 비춤 픽쳐북 / 마스터</small>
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
        <span role="status">
          {state === 'live'
            ? '진도 실시간 반영 중'
            : error
              ? '연결 끊김'
              : busy
                ? '회원 정보 확인 중…'
                : '다시 연결 중 · 학습 상태 확인 대기'}
        </span>
        <button
          type="button"
          onClick={() => changeFilter(filter === '지금 학습 중' ? '전체' : '지금 학습 중')}
          aria-pressed={filter === '지금 학습 중'}
          disabled={state !== 'live'}
        >
          <i aria-hidden="true" />
          지금 학습 중 <b>{state === 'live' ? list.filter((item) => item.lamp).length : '—'}가족</b>
        </button>
      </div>
      {error && <p role="alert">회원 정보를 불러오지 못했어요. 관리자 권한과 네트워크를 확인해 주세요.</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="mm-stats">
        {[
          ['전체 가입 가족', data.length, '학습 기록 보유 ' + stats.families + '가족'],
          ['등록한 아이', stats.profiles, '가족 공용 기록 제외'],
          ['학습한 아이', stats.learners, '어휘 또는 픽쳐북 활동'],
          ['최근 7일 학습', stats.active, '아이별 최근 기록 기준'],
        ].map(([label, value, caption]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{count(Number(value))}</strong>
            <small>{total != null && caption}</small>
          </div>
        ))}
      </div>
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
          최근 7일 학습 가족 <b>{count(list.filter(({ m }) => m.last >= now - 7 * DAY).length)}</b>
        </span>
      </div>
      <p className="mm-caption">
        위 수치는 가입한 가족 기준이에요. 초록불은 90초간 활동이 없으면 꺼져요.
      </p>
      {total != null && !error && (
        <GuestPanel key={revision} admin={admin} now={now} connected={state === 'live'} />
      )}
      <details className="mm-fold">
        <summary>구간별 진도 통계</summary>
        <ProgressFunnel result={view.funnel} connected={state === 'live'} />
      </details>
      <details className="mm-fold">
        <summary>이용권 코드 · 학교 관리</summary>
        <CouponDesk uid={admin} onChange={() => void load()} />
        <SchoolAdmin uid={admin} />
      </details>
      <div className="mm-search">
        <input
          type="search"
          aria-label="회원 검색"
          placeholder="전체 회원에서 아이 이름, 보호자, 아이디 검색"
          maxLength={80}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setShown(PAGE)
          }}
        />
        <select aria-label="이용 상태" value={filter} onChange={(e) => changeFilter(e.target.value)}>
          {filters.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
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
          <span>비춤 어휘</span>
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
                  </span>
                  <span className="mm-lesson">
                    <small>
                      {c.days} / 365일 · 진행 중 {c.progress.inProgress}일
                    </small>
                    <Meter value={c.percent} />
                  </span>
                  <span>
                    <small className="mm-mobile">픽쳐북</small>
                    {c.written}문장
                  </span>
                  <span>
                    <small className="mm-mobile">최근 학습</small>
                    {when(c.lastStudy, true)}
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
      {detail && (
        <Detail
          admin={admin}
          entry={detail}
          selected={selected}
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
  if (!uid) return <Navigate to="/login" state={{ from: '/members' + location.hash }} replace />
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
