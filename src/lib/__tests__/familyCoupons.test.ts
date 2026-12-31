import { describe, expect, it } from 'vitest'
import pricing from '../../../functions/family-plans.json'
import { formatCoupon, parseCoupon, registerDays, terms, voucherId } from '../couponClock'
import { isActive, openPasses, asPass } from '../membership'

const paidAt = '2026-07-01T00:00:00+09:00'
const usedAt = '2026-07-11T00:00:00+09:00'
const day = 86400000
const bm = 'BMABCDEFGH23456789'
const np = 'NPABCDEFGH23456789'

describe('family coupon ledger', () => {
  it.each(terms)('starts both channels at registration for a %i-day coupon', (days) => {
    const common = { days, createdAt: paidAt, uses: 1, maxUses: 1 }
    const gift = { ...common, category: voucherId(bm), channel: 'BM' }
    const sale = { ...common, category: voucherId(np), channel: 'NP', paidAt, amount: pricing.plans.find(plan => plan.days === days)!.amount }
    const used = Date.parse(usedAt)
    const boundary = used + days * day
    expect(parseCoupon(bm, gift, usedAt, boundary - 1)?.state).toBe('active')
    expect(parseCoupon(bm, gift, usedAt, boundary)?.state).toBe('expired')
    expect(parseCoupon(bm, { ...gift, uses: 0 }, '', boundary)?.expiresAt).toBe('')
    expect(parseCoupon(bm, gift, usedAt)?.registerBy).toBe('')
    // A purchased coupon no longer loses the days between payment and registration.
    const active = parseCoupon(np, sale, usedAt, boundary - 1)
    expect(active?.state).toBe('active')
    expect(active?.expiresAt).toBe(new Date(boundary).toISOString())
    expect(parseCoupon(np, sale, usedAt, boundary)?.state).toBe('expired')
    expect(parseCoupon(np, { ...sale, revokedAt: usedAt, maxUses: 0 }, '', boundary)?.state).toBe(
      'revoked',
    )
    expect(parseCoupon(np, gift, usedAt)).toBeNull()
    expect(parseCoupon(np, { ...sale, days: 0 }, usedAt)).toBeNull()
    expect(parseCoupon(np, { ...sale, paidAt: '' }, usedAt)).toBeNull()
  })
  it('keeps an unregistered purchase open until its registration deadline', () => {
    const waiting = {
      days: 30,
      createdAt: paidAt,
      uses: 0,
      maxUses: 1,
      category: voucherId(np),
      channel: 'NP',
      paidAt,
      amount: 5900,
    }
    const paid = Date.parse(paidAt)
    // Without a stored deadline the shared default applies.
    const fallback = paid + registerDays * day
    expect(parseCoupon(np, waiting, '', paid + 31 * day)?.state).toBe('issued')
    expect(parseCoupon(np, waiting, '', fallback - 1)?.registerBy).toBe(new Date(fallback).toISOString())
    expect(parseCoupon(np, waiting, '', fallback)?.state).toBe('expired')
    // The order service stores the deadline as an ISO string (REST) or a Timestamp (SDK).
    const deadline = paid + 100 * day
    const iso = { ...waiting, validUntil: new Date(deadline).toISOString() }
    const stamp = { ...waiting, validUntil: { toMillis: () => deadline } }
    for (const record of [iso, stamp]) {
      expect(parseCoupon(np, record, '', deadline - 1)?.state).toBe('issued')
      expect(parseCoupon(np, record, '', deadline)?.state).toBe('expired')
      expect(parseCoupon(np, record, '', paid)?.registerBy).toBe(new Date(deadline).toISOString())
    }
    // Once registered in time, the deadline no longer matters.
    const late = new Date(deadline - day).toISOString()
    expect(parseCoupon(np, { ...iso, uses: 1 }, late, deadline + day)?.state).toBe('active')
    expect(pricing.registerDays).toBe(registerDays)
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
