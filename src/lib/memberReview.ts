import type { FamilySummary } from './membership'

type Child = FamilySummary['people'][number]
export function reviewReason(c: Child) {
  const { progress: p } = c
  if (p.invalid) return '형식 확인 ' + p.invalid + '건'
  if (c.previousReach) return '이전 기록과 차이'
  if (p.skipped.length) return '앞 수업 미완료 ' + p.skipped.length + '개'
  return ''
}
export function mostAdvanced(family: FamilySummary) {
  return Math.max(0, ...family.people.map(c => c.progress.reached))
}
export function shortTime(time: number) {
  return new Date(time).toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}
export function dayLabel(day?: number) {
  return day ? day + '일 차' : '기록 없음'
}
