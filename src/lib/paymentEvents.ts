import { keyPattern, terms, type Days } from './couponClock'

export type PaymentEvent = {
  id: string; kind: 'paid' | 'cancelled'; time: number
  days: Days; amount: number; tail: string
}

// The NP namespace is issued only by the seller bridge. A BM gift, a claim
// and an operator withdrawal are not payment/refund notifications.
export function paymentEvent(key: string, data: Record<string, unknown>, kind: PaymentEvent['kind'], id: string): PaymentEvent | undefined {
  if (!keyPattern.test(key) || !key.startsWith('NP') || data.channel !== 'NP' ||
      data.category !== 'voucher_' + key || data.couponIndex !== 'NP:' + data.createdAt ||
      typeof data.orderTail !== 'string' || !/^\d{4}$/.test(data.orderTail) ||
      !terms.includes(data.days as Days) || typeof data.amount !== 'number' ||
      !Number.isSafeInteger(data.amount) || data.amount < 1 ||
      !Number.isFinite(Date.parse(String(data.paidAt))) || !Number.isFinite(Date.parse(String(data.createdAt)))) return
  if (kind === 'cancelled' && (!data.revokedAt || data.maxUses !== 0)) return
  const time = Date.parse(String(kind === 'paid' ? data.createdAt : data.storeCancelledAt))
  if (!Number.isFinite(time)) return
  return { id: kind + '-' + id, kind, time, amount: data.amount, days: data.days as Days, tail: data.orderTail }
}

export function paymentFeed(paid: PaymentEvent[], cancelled: PaymentEvent[]) {
  return [...paid, ...cancelled].sort((a, b) => b.time - a.time || a.id.localeCompare(b.id)).slice(0, 50)
}
export function arrivals(previous: PaymentEvent[] | undefined, current: PaymentEvent[]) {
  // Don't ring for historical orders on first load. Keep them in the inbox.
  if (!previous) return []
  const known = new Set(previous.map(row => row.id))
  return current.filter(row => !known.has(row.id))
}
