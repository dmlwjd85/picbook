import { collection, getDocsFromServer, query, Timestamp, where, type QuerySnapshot } from 'firebase/firestore'
import { everyone, rooms } from './classroom'
import { getPicbookAuth } from './firebase'
import { visits } from './guestKey'
import { periodStart } from './guestMetrics'
import { verifiedDB } from './memberDirectory'
import { koreaDay } from './roundCoins'
import { dayStart, familyFacts, history, logDays, type Loaded } from './siteStats'

// One read per visit or refresh, never a listener: these totals don't need to be live.
export async function loadStats(admin: string): Promise<Loaded> {
  const db = await verifiedDB(admin)
  const at = Date.now()
  const from = new Date(dayStart(koreaDay(at) - history + 1)).toISOString()
  const keys = collection(db, 'pass_keys')
  const issued = (channel: string) => getDocsFromServer(query(keys,
    where('couponIndex', '>=', channel + ':' + from), where('couponIndex', '<', channel + ':~')))
  const orders = (snap: QuerySnapshot) => snap.docs.map((d) => ({ id: d.id, data: d.data() }))
  const optional = <T>(part: Promise<T>) => part.catch(() => undefined)
  const [users, guests, sales, refunds, coupons, classes, seats] = await Promise.all([
    getDocsFromServer(collection(db, 'users')),
    optional(getDocsFromServer(query(collection(db, visits),
      where('seen', '>=', Timestamp.fromMillis(periodStart(at, logDays))))).then((snap) => snap.docs.map((d) => {
      const { firstAt, seen, day, done, outcome } = d.data()
      return { first: firstAt.toMillis(), seen: seen.toMillis(), day, done, outcome }
    }))),
    optional(issued('NP').then(orders)),
    optional(getDocsFromServer(query(keys, where('storeCancelledAt', '>=', from))).then(orders)),
    optional(issued('BM').then((snap) => snap.docs.map((d) => ({
      day: koreaDay(Date.parse(d.get('createdAt'))), used: d.get('uses') > 0,
    })))),
    optional(rooms(admin)),
    optional(everyone(admin)),
  ])
  if (getPicbookAuth()?.currentUser?.uid !== admin) throw Error('session')
  return {
    at, guests, sales, refunds, coupons, rooms: classes, seats,
    families: users.docs.map((d) => familyFacts(d.data(), at)),
  }
}
