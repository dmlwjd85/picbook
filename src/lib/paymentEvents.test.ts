import { describe, expect, it } from 'vitest'
import { arrivals, paymentEvent, paymentFeed } from './paymentEvents'
import pricing from '../../functions/family-plans.json'

const key = 'NP' + 'A'.repeat(16)
const stamp = '2026-12-20T05:30:01.000Z'
const doc = { channel: 'NP', category: 'voucher_' + key, createdAt: stamp, paidAt: stamp, couponIndex: 'NP:' + stamp,
  amount: 25900, days: 180, uses: 0, maxUses: 1, orderTail: '0123' }
const sale = paymentEvent(key, doc, 'paid', 'public-id')!
const cancel = paymentEvent(key, { ...doc, maxUses: 0, revokedAt: stamp, storeCancelledAt: '2026-12-20T07:00:00.000Z' },
  'cancelled', 'public-id')!
describe('스마트스토어 결제 알림', () => {
  it('기간별 판매가를 영구 적용한다', () => {
    expect(pricing.plans.map(p => [p.days,p.amount])).toEqual([[30,5900],[90,14900],[180,25900],[365,49900]])
  })
  it('쿠폰 원문과 주문 전체 번호를 노출하지 않는다', () => {
    expect(sale).toMatchObject({ kind: 'paid', tail: '0123', days: 180, amount: 25900 })
    expect(JSON.stringify(sale)).not.toContain(key)
    expect(paymentEvent(key, { ...doc, orderTail: '123456789' }, 'paid', 'x')).toBeUndefined()
  })
  it('선물 쿠폰과 미결제 건, 관리자의 수동 회수는 결제나 취소로 표시하지 않는다', () => {
    expect(paymentEvent('BM' + key.slice(2), { ...doc, channel: 'BM' }, 'paid', 'x')).toBeUndefined()
    expect(paymentEvent(key, { ...doc, paidAt: '' }, 'paid', 'x')).toBeUndefined()
    expect(paymentEvent(key, { ...doc, maxUses: 0, revokedAt: stamp }, 'cancelled', 'x')).toBeUndefined()
    expect(paymentEvent(key, { ...doc, storeCancelledAt: stamp }, 'cancelled', 'x')).toBeUndefined()
  })
  it('과거 주문, 재등록, 재전송은 무음 처리하고 결제와 취소를 각각 한 번 알린다', () => {
    expect(arrivals(undefined, [sale])).toEqual([])
    expect(arrivals([], [sale])).toEqual([sale])
    const redeemed = paymentEvent(key, { ...doc, uses: 1 }, 'paid', 'public-id')!
    expect(arrivals([sale], [redeemed])).toEqual([])
    expect(paymentFeed([sale], [cancel])).toEqual([cancel, sale])
    expect(arrivals([sale], [cancel, sale])).toEqual([cancel])
    expect(arrivals([cancel, sale], [cancel, sale])).toEqual([])
  })
  it('주문 끝자리가 같아도 별개로 세고 최근 50건만 유지한다', () => {
    const rows = Array.from({ length: 51 }, (_, i) => ({ ...sale, id: String(i), time: i }))
    expect(arrivals([rows[0]], [rows[0], rows[1]])).toEqual([rows[1]])
    const feed = paymentFeed(rows, [])
    expect(feed).toHaveLength(50)
    expect(feed.at(-1)?.time).toBe(1)
  })
})
