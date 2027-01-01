import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { SiteLayout } from '../components/site/SiteHeader'
import { BICHUM_HOME } from '../lib/cutover'
import { StatColumns, type Column } from '../components/StatColumns'
import lessons from '../data/memberLessons.json'
import { dateText } from '../lib/coinStatement'
import { money, when } from '../lib/membership'
import { siteStats, spans, type Loaded, type Metric, type Series, type SiteStats } from '../lib/siteStats'
import { loadStats } from '../lib/siteStatsCloud'
import { storeReady } from '../lib/smartStore'
import { useUserAccountStore } from '../state/userAccountStore'
import './Commerce.css'
import './Members.css'
import './MemberDesk.css'
import './Stats.css'

const number = (n: number) => n.toLocaleString('ko-KR')
const short = (day: number) => { const d = new Date(day * 86_400_000); return d.getUTCMonth() + 1 + '.' + d.getUTCDate() }

function columns(series: Series): Column[] {
  const last = series.length - 1
  const step = Math.max(1, Math.round(last / 4))
  return series.map(({ day, value }, i) => ({
    value, open: i === last,
    label: i === last ? '오늘 지금까지' : dateText(day),
    // Count back from today so its label never meets another one.
    tick: i === last ? '오늘' : (last - i) % step === 0 ? short(day) : undefined,
  }))
}

function Change({ now, before, span }: { now: number; before?: number; span: number }) {
  if (before === undefined) return null
  const diff = now - before
  return <small className="st-change" data-up={diff > 0 || undefined}>
    {diff ? (diff > 0 ? '▲ ' : '▼ ') + number(Math.abs(diff)) : '그대로'} · 앞 {span}일 {number(before)}
  </small>
}

function Tile({ title, metric, unit, span, extra }: {
  title: string; metric: Metric; unit: string; span: number; extra?: string
}) {
  return <div className="st-tile">
    <span>{title}</span>
    <strong>{number(metric.total)}<em>{unit}</em></strong>
    <Change now={metric.total} before={metric.before} span={span} />
    <small>오늘 {number(metric.today)}{unit}{extra && ' · ' + extra}</small>
  </div>
}

function Card({ title, note, children, tall }: { title: string; note?: string; children: ReactNode; tall?: boolean }) {
  return <section className="st-card" data-tall={tall || undefined}>
    <h2>{title}</h2>
    {note && <p>{note}</p>}
    {children}
  </section>
}

function Daily({ title, note, series, unit, top }: {
  title: string; note: string; series: Series; unit: string; top?: number
}) {
  return <Card title={title} note={note}>
    {series.some((s) => s.value)
      ? <StatColumns title={title} unit={unit} columns={columns(series)} top={top} />
      : <p className="st-empty">이 기간에는 없었어요.</p>}
  </Card>
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="st-facts">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
}
const failed = <p role="alert">불러오지 못했어요. 새로고침을 눌러 주세요.</p>

function Report({ s }: { s: SiteStats }) {
  const { logs, span } = s
  const most = s.games[0]?.plays ?? 1
  const peak = Math.max(...s.stops.map((x) => x.count), 1)
  const people = Math.max(...[...s.visits.series, ...s.study.series].map((x) => x.value ?? 0))
  const dated = new Map<number, (number | null | undefined)[]>()
  const parts = [s.visits, s.study, s.plays, s.joins, s.guests?.daily]
  parts.forEach((metric, at) => metric?.series.forEach(({ day, value }) => {
    if (!dated.has(day)) dated.set(day, Array(parts.length).fill(undefined))
    dated.get(day)![at] = value
  }))
  return <>
    {span > logs && <p className="st-hint">접속, 놀이터, 별, 비회원 기록은 {logs}일까지만 남아 있어서 최근 {logs}일로 보여요.</p>}
    <div className="st-tiles">
      <Tile title="접속한 아이" metric={s.visits} unit="명" span={logs} />
      <Tile title="공부한 아이" metric={s.study} unit="명" span={span} />
      <Tile title="놀이터에서 끝낸 판" metric={s.plays} unit="판" span={logs} />
      <Tile title="새로 가입한 가족" metric={s.joins} unit="가족" span={span}
        extra={'모두 ' + number(s.families) + '가족, 아이 ' + number(s.children) + '명'} />
    </div>
    <div className="st-grid">
      <Daily title="날마다 접속한 아이" note="로그인해서 출석 별을 받은 아이예요." series={s.visits.series} unit="명" top={people} />
      <Daily title="날마다 공부한 아이" note="비춤 어휘에서 문제를 푼 아이예요." series={s.study.series} unit="명" top={people} />
      <Daily title="날마다 끝낸 놀이터 판" note="로그인한 아이가 비춤넷에서 끝낸 판만 세요." series={s.plays.series} unit="판" />
      <Card title="많이 한 게임" tall note={'최근 ' + logs + '일에 끝낸 판이 많은 순서예요.'}>
        {s.games.length ? <ol className="st-rank">
          {s.games.map((g) => <li key={g.name}>
            <span>{g.name} <small>{number(g.kids)}명</small></span>
            <i style={{ width: `max(3px, ${(78 * g.plays) / most}%)` }} /><b>{number(g.plays)}판</b>
          </li>)}
        </ol> : <p className="st-empty">이 기간에는 끝낸 판이 없어요.</p>}
      </Card>
      <Card title="많이 오는 시간" note={'최근 ' + logs + '일 동안 그 시간에 접속, 수업, 놀이터 기록을 남긴 아이 수예요. 한 아이는 한 시간에 한 번만 세요.'}>
        {s.hours.some(Boolean) ? <StatColumns title="많이 오는 시간" unit="명" columns={s.hours.map((value, h) => ({
          value, label: h + '시~' + (h + 1) + '시', tick: h % 6 === 0 ? h + '시' : undefined,
        }))} /> : <p className="st-empty">이 기간에는 기록이 없어요.</p>}
      </Card>
    </div>
    <h2 className="st-section">공부가 이어지나요</h2>
    <div className="st-grid">
      <Card title="다시 와서 공부한 아이" note="처음 공부한 날부터 꼭 그만큼 지난 날에 다시 공부한 비율이에요. 그날이 지난 아이만 세요.">
        <ul className="st-meters">{s.returns.map((r) => <li key={r.offset}>
          <span>{r.offset === 1 ? '다음 날' : r.offset + '일 뒤'}</span>
          <progress max={100} value={r.rate ?? 0} aria-label={r.offset + '일 뒤 다시 공부한 비율'} />
          <b>{r.rate === undefined ? '—' : r.rate + '%'}</b>
          <small>{r.due ? `${number(r.due)}명 중 ${number(r.back)}명` : '아직 그날이 지난 아이가 없어요'}</small>
        </li>)}</ul>
      </Card>
      <Card title="많이 멈춘 수업" note={'14일 넘게 쉬고 있는 아이 ' + number(s.resting) + '명이 마지막으로 도달한 수업이에요.'}>
        {s.stops.length ? <ol className="st-rank">
          {s.stops.map((x) => <li key={x.day}>
            <span>{x.day}일 차 <small>{lessons[x.day - 1]?.[0]}</small></span>
            <i style={{ width: `max(3px, ${(78 * x.count) / peak}%)` }} /><b>{number(x.count)}명</b>
          </li>)}
        </ol> : <p className="st-empty">오래 쉬고 있는 아이가 없어요.</p>}
      </Card>
      <Card title="수업과 별">
        <Facts rows={[
          ['마친 수업', number(s.lessons) + '개'],
          ['받은 별', <>{number(s.stars.daily + s.stars.lesson + s.stars.voyage + s.stars.gold + s.stars.gift)}개
            <small>출석 {number(s.stars.daily)} · 수업 {number(s.stars.lesson)} · 별 도전 {number(s.stars.voyage)} · 금별 교환 {number(s.stars.gold)} · 마스터 선물 {number(s.stars.gift)}</small></>],
          ['놀이터에 쓴 별', number(s.stars.used) + '개'],
          ['지금 아이들이 가진 별', number(s.stars.held) + '개'],
        ]} />
      </Card>
      <Card title="비춤 픽쳐북">
        <Facts rows={[
          ['최근 ' + span + '일에 따라 쓴 아이', number(s.picbook.kids) + '명'],
          ['지금까지 따라 쓴 문장', number(s.picbook.written) + '문장'],
        ]} />
        <Link to="/members" className="st-more">아이별 진도는 회원 관리에서 봐요 ›</Link>
      </Card>
    </div>
    <h2 className="st-section">새 손님과 이용권</h2>
    <div className="st-grid">
      <Daily title="날마다 가입한 가족" note="새로 만든 가족 계정이에요." series={s.joins.series} unit="가족" />
      {s.guests ? <Daily title="날마다 처음 온 비회원" note="가입하지 않고 비춤 어휘 문제에 처음 답한 브라우저예요." series={s.guests.daily.series} unit="개" />
        : <Card title="날마다 처음 온 비회원">{failed}</Card>}
    </div>
    <div className="st-grid st-three">
      <Card title="비회원에서 가입까지">
        {s.guests ? <Facts rows={[
          ['처음 답한 브라우저', number(s.guests.first) + '개'],
          ['새로 가입', number(s.guests.signed) + '개'],
          ['있던 계정으로 로그인', number(s.guests.login) + '개'],
          ['가입 전환율', s.guests.rate],
        ]} /> : failed}
      </Card>
      <Card title="이용권 판매">
        {!s.sales ? failed : s.sales.paid || s.sales.cancelled || storeReady() ? <Facts rows={[
          ['결제', <>{money(s.sales.amount)}<small>{number(s.sales.paid)}건</small></>],
          ['취소', <>{money(s.sales.refunds)}<small>{number(s.sales.cancelled)}건</small></>],
          ['취소를 뺀 금액', money(s.sales.amount - s.sales.refunds)],
        ]} /> : <p className="st-empty">스마트스토어 판매를 시작하면 여기에 나와요.</p>}
        {s.coupons && <Facts rows={[['마스터 쿠폰', <>{number(s.coupons.issued)}장 발급<small>그중 {number(s.coupons.used)}장 등록</small></>]]} />}
      </Card>
      <Card title="학교 학급">
        {!s.school ? failed : s.school.rooms ? <Facts rows={[
          ['열려 있는 학급', number(s.school.rooms) + '개'],
          ['등록한 학생', <>{number(s.school.total)}명<small>정원 {number(s.school.seats)}명</small></>],
          ['최근 ' + span + '일에 공부한 학생', <>{number(s.school.active)}명<small>{s.school.rate}%</small></>],
        ]} /> : <p className="st-empty">지금 열려 있는 학급이 없어요.</p>}
      </Card>
    </div>
    <details className="st-table">
      <summary>날짜별 숫자 표로 보기</summary>
      <div><table>
        <thead><tr>{['날짜', '접속', '공부', '놀이터 판', '가입 가족', '새 비회원'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{[...dated].sort(([a], [b]) => b - a).map(([day, cells]) => <tr key={day}>
          <th scope="row">{dateText(day)}{day === s.today && ' (오늘)'}</th>
          {cells.map((v, i) => <td key={i}>{v == null ? '—' : number(v)}</td>)}
        </tr>)}</tbody>
      </table></div>
      <p>—는 그날 기록을 시작하지 않았거나 보관 기간이 지난 숫자예요.</p>
    </details>
    <details className="st-table">
      <summary>어떻게 세나요?</summary>
      <ul>
        <li>날짜는 한국 시간 자정에 바뀌어요. 최근 {span}일에는 오늘이 들어가고, 오늘은 아직 다 지나지 않아서 앞 기간보다 적게 보일 수 있어요.</li>
        <li>접속, 놀이터, 별은 12월 27일부터, 비회원은 12월 24일부터 기록이 있어요. 그 전은 ‘기록 전’으로 비워 둬요.</li>
        <li>마스터 계정과 설치한 앱에서 한 판은 별을 쓰지 않아 놀이터 판에 들어가지 않아요. 비회원이 해 본 판도 빠져요.</li>
        <li>공부한 아이에는 비춤 어휘만 들어가요. 비춤 픽쳐북은 마지막으로 쓴 날만 남아서 날마다 셀 수 없어요.</li>
        <li>비춤 수학, 쨈 교실, 반배정 노트와 로그인하지 않은 방문은 기록하지 않아서 이 화면에 없어요.</li>
      </ul>
    </details>
  </>
}

function Stats({ admin }: { admin: string }) {
  const [data, setData] = useState<Loaded>()
  const [span, choose] = useState<number>(7)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [version, reload] = useState(0)
  useEffect(() => {
    let live = true
    setState('loading')
    loadStats(admin).then((loaded) => {
      if (!live) return
      setData(loaded)
      setState('ready')
    }).catch(() => { if (live) setState('error') })
    return () => { live = false }
  }, [admin, version])
  const stats = useMemo(() => data && siteStats(data, span), [data, span])
  return (
    <div className="mm-wrap md-desk st-page">
      <div className="md-heading">
        <div>
          <Link to="/members" className="md-back">‹ 회원 관리</Link>
          <h1>비춤넷 통계</h1>
        </div>
        <div className="md-status">
          <div role="status">{state === 'loading' ? '세는 중' : state === 'error' ? '불러오지 못함' : '마스터 전용'}
            {data && <small>{when(data.at, true)} 기준</small>}</div>
          <button aria-label="새로고침" className="mm-refresh" disabled={state === 'loading'} onClick={() => reload((n) => n + 1)}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 4v6h-6M3 20v-6h6M4 10a8.2 8.2 0 0 1 15-3l2 3M20 14a8.2 8.2 0 0 1-15 3l-2-3" />
            </svg>새로고침
          </button>
        </div>
      </div>
      <div className="md-toggle st-span" role="group" aria-label="기간">
        {spans.map((n) => <button key={n} type="button" aria-pressed={span === n} onClick={() => choose(n)}>최근 {n}일</button>)}
      </div>
      {state === 'error' && <p role="alert" className="md-warning">통계를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.{data && ' 아래는 앞서 센 숫자예요.'}</p>}
      {stats ? <div aria-busy={state === 'loading'} className="st-report"><Report s={stats} /></div>
        : state === 'loading' && <p className="st-hint">전체 기록을 세고 있어요.</p>}
    </div>
  )
}

export default function StatsPage() {
  const uid = useUserAccountStore((s) => s.sessionKey)
  const admin = useUserAccountStore((s) => s.isAdmin)
  if (!uid) return <Navigate to="/login" state={{ from: '/stats' }} replace />
  return (
    <SiteLayout>
      {admin && !uid.startsWith('local:') ? <Stats key={uid} admin={uid} /> : (
        <div className="mm-wrap">
          <h1>마스터 전용 화면이에요</h1>
          <a href={BICHUM_HOME}>통합 홈으로 돌아가기</a>
        </div>
      )}
    </SiteLayout>
  )
}
