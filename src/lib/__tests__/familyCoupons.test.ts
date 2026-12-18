import { describe, expect, it } from 'vitest'
import { formatCoupon, parseCoupon, terms, voucherId } from '../couponClock'
import { isActive, openPasses, asPass } from '../membership'

const paidAt = '2026-07-01T00:00:00+09:00'
const usedAt = '2026-07-11T00:00:00+09:00'
const day = 86400000
const bm = 'BMABCDEFGH23456789'
const np = 'NPABCDEFGH23456789'

describe('family coupon ledger', () => {
  it.each(terms)('separates the two clocks for a %i-day coupon', (days) => {
    const common = { days, createdAt: paidAt, uses: 1, maxUses: 1 }
    const gift = { ...common, category: voucherId(bm), channel: 'BM' }
    const sale = { ...common, category: voucherId(np), channel: 'NP', paidAt, amount: 9900 }
    const boundary = Date.parse(paidAt) + days * day
    expect(parseCoupon(bm, gift, usedAt, boundary)?.state).toBe('active')
    expect(parseCoupon(bm, gift, usedAt, boundary + 10 * day)?.state).toBe('expired')
    expect(parseCoupon(bm, { ...gift, uses: 0 }, '', boundary)?.expiresAt).toBe('')
    expect(parseCoupon(np, sale, usedAt, boundary - 1)?.state).toBe('active')
    expect(parseCoupon(np, sale, usedAt, boundary)?.state).toBe('expired')
    expect(parseCoupon(np, { ...sale, uses: 0 }, '', boundary)?.state).toBe('expired')
    expect(parseCoupon(np, { ...sale, revokedAt: usedAt, maxUses: 0 }, '', boundary)?.state).toBe(
      'revoked',
    )
    expect(parseCoupon(np, gift, usedAt)).toBeNull()
    expect(parseCoupon(np, { ...sale, days: 0 }, usedAt)).toBeNull()
    expect(parseCoupon(np, { ...sale, paidAt: '' }, usedAt)).toBeNull()
  })
  it('requires verification and preserves other entitlements after a revocation', () => {
    expect(formatCoupon(bm)).toBe('BM-ABCD-EFGH-2345-6789')
    const plain = asPass(voucherId(bm), { source: 'key', key: bm })
    const gift = { ...plain, source: 'masterCoupon', state: 'active', expiresAt: usedAt }
    const now = Date.parse(paidAt)
    expect(isActive(plain, now)).toBe(false)
    expect(openPasses([gift, gift], now)).toEqual(['family30'])
    expect(openPasses([{ ...gift, state: 'revoked' }, asPass('curriculum', {})], now)).toEqual([
      'curriculum',
    ])
  })
})
