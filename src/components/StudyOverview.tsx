import { useState } from 'react'
import lessons from '../data/memberLessons.json'
import { when, type FamilySummary } from '../lib/membership'
import { dayLabel } from '../lib/memberReview'
const months = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335, 366]
const chapter = (day: number) => Math.max(0, months.findIndex(n => n > day) - 1)
type Child = FamilySummary['people'][number]
export default function StudyOverview({child, live, select}: {
  child: Child; live: number; select: (day: number) => void
}) {
  const p = child.progress
  const [part, change] = useState<number>()
  const [focus, choose] = useState<number>()
  const index = part ?? chapter(live || p.reached || 1)
  const days = Array.from({length: months[index + 1] - months[index]}, (_, i) => months[index] + i)
  const active = focus ?? (days.includes(live) ? live : days.includes(p.reached) ? p.reached : days[0])
  const solved = p.solvedByDay.get(active)
  const today = Math.floor((Date.now() + 32400000) / 86400000)
  const recent = Array.from({length: 14}, (_, i) => today - 13 + i)
  const visits = recent.filter(d => p.studyDays.includes(d)).length
  function open(day: number) {
    choose(day)
    change(chapter(day))
    select(day)
  }
  return <>
    <div className="mh-course">
      <div className="mm-between"><b>비춤 어휘 · 기본편</b><strong>{child.percent}%</strong></div>
      <progress max={365} value={child.days} aria-label={child.name + ' 완료 수업'} />
      <div className="ch-facts">
        <span>최고 도달<b>{dayLabel(p.reached)}</b></span>
        <span>최근 풀이<b>{dayLabel(p.lastDay)}</b></span>
        <span>수업 완료<b>{child.days} / 365</b></span>
      </div>
      <p>진행 중 {p.inProgress}개 · 푼 문제 {p.answers.toLocaleString('ko-KR')}개</p>
      <small>기기 기록 {when(child.updated, true)}</small>
      <small>서버 저장 {child.savedAt ? when(child.savedAt, true) : '저장 시각 기록 없음'}</small>
      {!!live && <button type="button" className="ch-live" onClick={() => open(live)}>지금 {live}일 차 화면 · 저장된 풀이 {p.solvedByDay.get(live) ?? 0}/6 ›</button>}
    </div>
    {!!(p.skipped.length || child.previousReach || p.invalid || (p.lastDay && p.lastDay < p.reached)) &&
      <div className="ch-note"><b>기록을 이렇게 읽어 주세요</b>
        {!!p.skipped.length && <p>{p.reached}일 차까지 도달했어요. 그 전에 미완료 수업이 {p.skipped.length}개 있어요.{' '}
          <button onClick={() => open(p.skipped[0])}>{p.skipped[0]}일 차 확인 ›</button></p>}
        {!!p.lastDay && p.lastDay < p.reached && <p>최근에 푼 {p.lastDay}일 차는 최고 도달 일차보다 앞에 있어요. 복습할 때도 이렇게 보여요.</p>}
        {!!child.previousReach && <p>이전 기록에 {child.previousReach}일 차까지 남아 있어요. 초기화 또는 예전 버전 사용 여부를 확인해 주세요.</p>}
        {!!p.invalid && <p>저장된 값이 범위를 벗어난 수업 {p.invalid}개는 완료 수에서 제외했어요.</p>}
      </div>}
    <div className="ch-calendar">
      <div className="mm-between">
        <b>365일 학습 지도</b>
        <select aria-label="학습 지도 챕터" value={index} onChange={e => {change(Number(e.target.value)); choose(undefined); select(0)}}>
          {months.slice(0,-1).map((d,i) => <option key={d} value={i}>{i + 1}장 · {d}~{months[i+1]-1}일 차</option>)}
        </select>
      </div>
      <div className="ch-key"><span>미기록</span><span>진행 중</span><span>완료</span></div>
      <div className="ch-grid">
        {days.map(day => {
          const n = p.solvedByDay.get(day)
          const state = n === 6 ? '완료' : n != null ? '진행 중' : '미기록'
          return <button key={day} data-state={state} aria-pressed={active === day}
            aria-label={day + '일 차 ' + lessons[day-1][0] + ' ' + state} onClick={() => open(day)}>{day}</button>
        })}
      </div>
      <div className="ch-selected">
        <b>{active}일 차 · {lessons[active-1][0]}</b>
        <span>{solved == null ? '풀이 기록 없음' : solved === 6 ? '6문제 완료' : solved + '/6문제'}</span>
      </div>
      {p.studyDays.length > 0 && <div className="ch-visits">
        <span>최근 14일 출석 · {visits}일</span>
        <div>{recent.map(d => <i key={d} data-on={p.studyDays.includes(d)} title={new Date(d*86400000).toISOString().slice(0,10)} />)}</div>
      </div>}
    </div>
  </>
}
