import { describe, it, expect } from 'vitest'
import { asPass, openPasses, summarizeFamily, FAMILY_PASS, GIFT, percent } from '../membership'

describe('family progress', () => {
  it('reads the reset journal and keeps a shared record separate', () => {
    const a = 'a'.repeat(32),
      b = 'b'.repeat(32)
    const profile = summarizeFamily('parent', {
      wordverseV1: {
        [a]: {
          name: '가람',
          planet: 0,
          book: { week: { steps: [6, 6, 6, 6] } },
          bookV2: { week: { steps: [6, 6, 2, '6', 7] }, updatedAt: 32 },
        },
        [b]: { name: '보람', planet: 1, book: { week: { steps: Array(375).fill(6) } } },
      },
      typingSummary: { [a]: { written: 3, correct: 271, last: 10 }, family: { written: 1, last: 12 } },
    })
    expect(profile.people.map((p) => p.days)).toEqual([2, 365])
    expect(profile.written).toBe(4)
    expect(profile.last).toBe(32)
    expect(profile.people[0].accuracy).toBe(90)
    expect(profile.people[1].written).toBe(0)
    expect(percent(364, 365)).toBeLessThan(100)
  })
  it('ignores malformed profiles', () =>
    expect(summarizeFamily('x', { wordverseV1: { x: 'bad' } }).people).toHaveLength(0))
})
describe('access', () => {
  it('preserves permanent codes and fails closed on invalid, expired or revoked orders', () => {
    const good = asPass(FAMILY_PASS, {
      source: 'toss',
      state: 'active',
      expiresAt: '2026-01-01T00:00:00Z',
    })
    const code = asPass('curriculum', { source: 'key' })
    const t = Date.parse(good.expiresAt)
    expect(openPasses([code, good], t - 1)).toEqual(['curriculum', FAMILY_PASS])
    expect(openPasses([code, good], t)).toEqual(['curriculum'])
    expect(
      openPasses(
        [
          { ...good, expiresAt: '' },
          { ...good, source: 'key' },
          { ...good, state: 'cancelled' },
          asPass(GIFT, { source: 'gift', state: 'revoked', expiresAt: good.expiresAt }),
        ],
        t - 1,
      ),
    ).toEqual([])
  })
})
