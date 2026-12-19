import { percent } from './membership'

/**
 * 아이들이 비춤 어휘를 어디까지 갔는지 보는 구간.
 * 99일 차가 무료 구간의 끝이라, 그 앞에서 얼마나 빠지는지가 무료 구간 길이를 정하는 근거가 된다.
 */
export const funnelSteps = [
  { days: 1, label: '1일 차 마침' },
  { days: 7, label: '7일 차' },
  { days: 30, label: '30일 차' },
  { days: 99, label: '99일 차 · 무료 구간 끝' },
  { days: 100, label: '100일 차 이상 · 유료 구간' },
  { days: 365, label: '365일 완주' },
] as const

export type FunnelRow = {
  days: number
  label: string
  /** 이 구간에 도달한 아이 수 */
  children: number
  /** 아이 프로필 전체 대비 비율(%) */
  rate: number
  /** 도달한 아이가 한 명이라도 있는 가족 수 */
  families: number
}
export type Funnel = {
  /** 집계한 가족(계정) 수 */
  families: number
  /** 아이 프로필이 하나라도 있는 가족 수 */
  started: number
  /** 아이 프로필 수 */
  children: number
  rows: FunnelRow[]
}

/**
 * 가족별 "아이마다 마친 수업 수" 목록으로 구간별 도달 인원을 센다.
 * 마친 수업 수는 여섯 단계를 모두 끝낸 날의 수다(회원 목록의 진도율과 같은 기준).
 */
export function summarizeFunnel(families: readonly (readonly number[])[]): Funnel {
  const children = families.reduce((sum, days) => sum + days.length, 0)
  return {
    families: families.length,
    started: families.filter((days) => days.length > 0).length,
    children,
    rows: funnelSteps.map(({ days, label }) => {
      const reached = families.map((family) => family.filter((done) => done >= days).length)
      const count = reached.reduce((sum, n) => sum + n, 0)
      return {
        days,
        label,
        children: count,
        rate: percent(count, children),
        families: reached.filter((n) => n > 0).length,
      }
    }),
  }
}
