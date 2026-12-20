import { describe, expect, it } from 'vitest'
import { funnelSteps, summarizeFunnel } from '../progressFunnel'

describe('progress funnel', () => {
  it('counts children and families at each milestone', () => {
    // 가족 넷: 아이 없음 / 6일·30일 / 99일 / 100일·365일·0일
    const funnel = summarizeFunnel([[], [6, 30], [99], [100, 365, 0]])
    expect(funnel.families).toBe(4)
    expect(funnel.started).toBe(3)
    expect(funnel.children).toBe(6)
    expect(funnel.rows.map((r) => r.days)).toEqual(funnelSteps.map((s) => s.days))
    expect(funnel.rows.map((r) => r.children)).toEqual([5, 4, 4, 3, 2, 1])
    expect(funnel.rows.map((r) => r.families)).toEqual([3, 3, 3, 2, 1, 1])
    expect(funnel.rows[0].rate).toBe(83.3)
    expect(funnel.rows[5].rate).toBe(16.7)
  })
  it('stays at zero without any profile', () => {
    const funnel = summarizeFunnel([[], []])
    expect(funnel.children).toBe(0)
    expect(funnel.rows.every((r) => r.children === 0 && r.rate === 0 && r.families === 0)).toBe(true)
    expect(summarizeFunnel([]).families).toBe(0)
  })
})
