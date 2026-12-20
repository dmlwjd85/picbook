import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getCountFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  onSnapshot,
  Timestamp,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { verifiedPass } from './familyCoupons'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { idleTime, readSignals, type Signal } from './studyStatus'
import { summarizeFunnel } from './progressFunnel'
import {
  DAY,
  GIFT,
  asPass,
  isActive,
  summarizeFamily,
  type FamilySummary,
  type PassInfo,
} from './membership'
export type DirectoryEntry = FamilySummary & { passes: PassInfo[] | null | undefined; signals: Signal[] }

async function verifiedDB(uid: string) {
  const db = await getPicbookFirestore()
  if (
    !db ||
    getPicbookAuth()?.currentUser?.uid !== uid ||
    !(await getDocFromServer(doc(db, 'admins', uid))).exists()
  )
    throw Error('admin')
  return db
}
export const PAGE = 40
export const FUNNEL_LIMIT = 6000
export type DirectoryState = {
  rows: DirectoryEntry[]
  total?: number
  more: boolean
  funnel?: ReturnType<typeof summarizeFunnel> & { partial: boolean; at: number }
}

// One query for the open directory. Increasing the limit preserves sort order
// when a newly registered family moves the page boundary. Passes are separate
// and must not be re-read on every answer or activity signal.
export function watchMembers(
  uid: string,
  shown: number,
  aggregate: boolean,
  cache: Map<string, PassInfo[] | null>,
  publish: (data: DirectoryState) => void,
  status: (state: 'live' | 'reconnecting' | 'error') => void,
) {
  let stopped = false
  let unsubscribe: (() => void) | undefined
  let unsubscribeRecent: (() => void) | undefined
  const current = () => !stopped && getPicbookAuth()?.currentUser?.uid === uid
  function fail() {
    if (stopped) return
    status('error')
    stopped = true
    unsubscribe?.()
    unsubscribeRecent?.()
  }
  void verifiedDB(uid).then(db => {
    if (!current()) return fail()
    const users = collection(db, 'users')
    const cap = aggregate ? Math.max(shown, FUNNEL_LIMIT) : shown
    const ordered: Omit<DirectoryEntry, 'passes'>[] = []
    type Summary = Omit<DirectoryEntry, 'passes'>
    const recent = new Map<string, Summary>()
    let displayed: Summary[] = []
    let mainReady = false, recentReady = true
    let rebuild = true
    const connection = () => status(mainReady && recentReady ? 'live' : 'reconnecting')
    function summary(d: QueryDocumentSnapshot): Summary {
      const data = d.data()
      return { ...summarizeFamily(d.id, data), signals: readSignals(data.studyNowV1) }
    }
    let total: number | undefined
    let funnel: DirectoryState['funnel']
    let fetching = false, counting = false
    const emit = () => {
      if (!current()) return
      publish({
        rows: displayed.map(m => ({ ...m, passes: cache.get(m.uid) })),
        total, more: ordered.length > shown, funnel,
      })
    }
    const loadPasses = async () => {
      if (fetching) return
      fetching = true
      try {
        while (current()) {
          const next = displayed.filter(m => !cache.has(m.uid)).slice(0, 8)
          if (!next.length) break
          await Promise.all(next.map(async ({ uid: id }) => {
            const passes = await getDocsFromServer(collection(users, id, 'passes'))
              .then(items => Promise.all(items.docs.map(verifiedPass)))
              .catch(() => null)
            if (current()) cache.set(id, passes)
          }))
          emit()
        }
      } finally {
        fetching = false
      }
    }
    const refresh = () => {
      displayed = ordered.slice(0, shown)
      const known = new Set(displayed.map(m => m.uid))
      for (const [id, entry] of recent) if (!known.has(id)) displayed.push(entry)
      emit()
      connection()
      void loadPasses()
    }
    // Keep families seen during this visit in the list even after their lamp
    // turns off. A selected child's detail must stay open on lesson completion.
    function watchRecent() {
      if (unsubscribeRecent) return
      recentReady = false
      const since = Timestamp.fromMillis(Date.now() - idleTime)
      unsubscribeRecent = onSnapshot(query(users, where('studyLastV1', '>', since)),
        { includeMetadataChanges: true }, snapshot => {
          if (!current()) return fail()
          if (snapshot.metadata.fromCache) {
            recentReady = false
            return connection()
          }
          if (!recentReady) {
            recent.clear()
            for (const d of snapshot.docs) recent.set(d.id, summary(d))
          } else {
            for (const change of snapshot.docChanges()) {
              if (change.type === 'removed') recent.delete(change.doc.id)
              else recent.set(change.doc.id, summary(change.doc))
            }
          }
          recentReady = true
          refresh()
        }, fail)
    }
    unsubscribe = onSnapshot(query(users, orderBy('createdAt', 'desc'), limit(cap + 1)),
      { includeMetadataChanges: true }, snapshot => {
        if (!current()) return fail()
        if (snapshot.metadata.fromCache) {
          mainReady = false
          rebuild = true
          return connection()
        }
        // Cached snapshots can precede the first server event. Rebuild from
        // server order, reusing summaries for unchanged documents.
        const changed = new Set(snapshot.docChanges().map(c => c.doc.id))
        const prior = new Map(ordered.map(m => [m.uid, m]))
        const entries = snapshot.docs.map(d => {
          const before = prior.get(d.id)
          if (!rebuild && before && !changed.has(d.id)) return before
          return summary(d)
        })
        const moved = entries.length !== ordered.length || entries.some((m,i) => m.uid !== ordered[i].uid)
        ordered.splice(0, ordered.length, ...entries)
        const partial = ordered.length > cap
        if (!partial) total = ordered.length
        else if (moved && !counting) {
          counting = true
          void getCountFromServer(users).then(count => {
            if (ordered.length > cap) total = count.data().count
            emit()
          }).catch(() => { /* A count failure must not interrupt live progress. */ })
            .finally(() => { counting = false })
        }
        if (aggregate || !partial) {
          const families = ordered.slice(0, FUNNEL_LIMIT).map(m => m.people.map(child => child.days))
          funnel = { ...summarizeFunnel(families), partial: ordered.length > FUNNEL_LIMIT, at: Date.now() }
        } else funnel = undefined
        rebuild = false
        mainReady = true
        if (ordered.length > shown) watchRecent()
        refresh()
      }, fail)
  }).catch(fail)
  return () => {
    stopped = true
    unsubscribe?.()
    unsubscribeRecent?.()
  }
}

// Gifts have a separate document. The master cannot replace a code or a paid
// pass here. Check the displayed version to avoid revoking a newly issued gift.
export async function manageGift(admin: string, member: string, days: number, version?: string) {
  const db = await verifiedDB(admin)
  if (![0, 7, 30].includes(days)) throw Error('days')
  const ref = doc(db, 'users', member, 'passes', GIFT)
  await runTransaction(db, async (tx) => {
    const [user, previous, role] = await Promise.all([
      tx.get(doc(db, 'users', member)),
      tx.get(ref),
      tx.get(doc(db, 'admins', admin)),
    ])
    if (!role.exists() || !user.exists() || getPicbookAuth()?.currentUser?.uid !== admin)
      throw Error('session')
    const old = previous.exists() ? asPass(GIFT, previous.data()) : null
    if (old?.grantedAt !== version || Boolean(old && isActive(old)) !== (days === 0))
      throw Error('conflict')
    const now = Date.now()
    if (days) {
      tx.set(ref, {
        category: GIFT,
        source: 'gift',
        grantedBy: admin,
        state: 'active',
        grantedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + days * DAY).toISOString(),
      })
    } else {
      tx.update(ref, { state: 'revoked', revokedBy: admin, revokedAt: new Date(now).toISOString() })
    }
  })
}
export type OrderRow = {
  id: string
  name: string
  amount: number
  status: string
  createdAt: string
  approvedAt?: string
  expiresAt?: string
  refunded?: number
  mode: string
}
export async function orderRows(uid: string) {
  const db = await getPicbookFirestore()
  if (!db) throw Error('offline')
  const snap = await getDocsFromServer(
    query(collection(db, 'users', uid, 'orders'), orderBy('createdAt', 'desc'), limit(50)),
  )
  return snap.docs.map((d) => {
    const order = { ...d.data(), id: d.id } as OrderRow
    if (order.status === 'ready' && Date.parse(order.createdAt) + 15 * 60000 < Date.now())
      order.status = 'expired'
    return order
  })
}
