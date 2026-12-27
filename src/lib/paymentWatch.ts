import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { getPicbookAuth } from './firebase'
import { verifiedDB } from './memberDirectory'
import { arrivals, paymentEvent, paymentFeed, type PaymentEvent } from './paymentEvents'

// Never store or pass redeemable numbers to the UI, service worker or storage.
async function fingerprint(key: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(bytes).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('')
}

export function watchPayments(uid: string, update: (events: PaymentEvent[], fresh: PaymentEvent[]) => void,
  status: (state: 'live' | 'offline' | 'error') => void) {
  let active = true
  const listeners: Array<() => void> = []
  const stop = () => { active = false; listeners.splice(0).forEach(off => off()) }
  const current = () => active && getPicbookAuth()?.currentUser?.uid === uid
  const fail = () => { if (active) status('error'); stop() }
  void verifiedDB(uid).then(db => {
    if (!current()) return fail()
    const keys = collection(db, 'pass_keys')
    const feeds = {
      paid: query(keys, where('couponIndex', '>=', 'NP:'), where('couponIndex', '<', 'NP:~'),
        orderBy('couponIndex', 'desc'), limit(50)),
      // Also catch a refund for an order older than the latest 50.
      cancelled: query(keys, orderBy('storeCancelledAt', 'desc'), limit(50)),
    }
    const batches: Partial<Record<PaymentEvent['kind'], PaymentEvent[]>> = {}
    const online = { paid: false, cancelled: false }
    let previous: PaymentEvent[] | undefined
    for (const kind of ['paid', 'cancelled'] as const) {
      let version = 0
      listeners.push(onSnapshot(feeds[kind], { includeMetadataChanges: true }, snapshot => {
        if (!current()) return fail()
        const v = ++version
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          online[kind] = false
          status('offline')
          return
        }
        void Promise.all(snapshot.docs.map(async d =>
          paymentEvent(d.id, d.data(), kind, await fingerprint(d.id)),
        )).then(rows => {
          if (!current() || version !== v) return
          online[kind] = true
          batches[kind] = rows.filter((r): r is PaymentEvent => !!r)
          if (!batches.paid || !batches.cancelled || !online.paid || !online.cancelled) return
          status('live')
          const all = paymentFeed(batches.paid, batches.cancelled)
          const fresh = arrivals(previous, all)
          previous = all
          update(all, fresh)
        }).catch(fail)
      }, fail))
    }
  }).catch(fail)
  return stop
}
