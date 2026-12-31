import {readOrigin, type Origin} from './inflow'
import { starPrefix } from './starGifts'
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  onSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { verifiedPass } from './familyCoupons'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { readSignals, type Signal } from './studyStatus'
import { summarizeFunnel } from './progressFunnel'
import { DAY, GIFT, asPass, isActive, summarizeFamily, type FamilySummary, type PassInfo } from './membership'
export type DirectoryEntry = FamilySummary & { origin?: Origin; passes: PassInfo[] | null | undefined; signals: Signal[] }

export async function verifiedDB(uid: string) {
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
export type DirectoryState = {
  rows: DirectoryEntry[]
  total?: number
  checked?: number
  funnel?: ReturnType<typeof summarizeFunnel> & { at: number }
}

// Firestore can't search a nested nickname under a dynamic child ID. One
// admin-only subscription indexes the family summaries for this visit.
// Sorting locally also includes older documents without a createdAt field.
// Page size limits rendered rows, never the search or the progress counts.
export function watchMembers(
  uid: string,
  publish: (data: DirectoryState) => void,
  status: (state: 'live' | 'reconnecting' | 'error') => void,
) {
  const families = new Map<string, DirectoryEntry>()
  let ordered: DirectoryEntry[] = []
  let funnel: DirectoryState['funnel']
  let checked = 0
  let stopped = false,
    rebuild = true,
    busy = false
  let requests: string[] = []
  let unsubscribe: (() => void) | undefined
  const current = () => !stopped && getPicbookAuth()?.currentUser?.uid === uid
  const stop = () => {
    stopped = true
    unsubscribe?.()
    requests = []
    families.clear()
    ordered = []
  }
  const fail = () => {
    if (!stopped) status('error')
    stop()
  }
  const emit = () => {
    if (current()) publish({ rows: ordered.slice(), total: ordered.length, checked, funnel })
  }
  let loadPasses = () => {}
  void verifiedDB(uid)
    .then((db) => {
      if (!current()) return fail()
      const users = collection(db, 'users')
      // Only visible families require entitlement reads, unless the operator
      // explicitly filters by pass. The queue is shared across search terms.
      loadPasses = async () => {
        if (busy) return
        busy = true
        try {
          while (current() && requests.length) {
            const batch = requests
              .splice(0, 8)
              .filter((id) => families.get(id)?.passes === undefined && families.has(id))
            if (!batch.length) continue
            await Promise.all(
              batch.map(async (id) => {
                const passes = await getDocsFromServer(collection(users, id, 'passes'))
                  .then((items) => Promise.all(items.docs.filter(d => !d.id.startsWith(starPrefix)).map(verifiedPass)))
                  .catch(() => null)
                const entry = families.get(id)
                if (current() && entry) families.set(id, { ...entry, passes })
              }),
            )
            ordered = ordered.map((m) => families.get(m.uid) ?? m)
            emit()
          }
        } finally {
          busy = false
        }
      }
      unsubscribe = onSnapshot(
        users,
        { includeMetadataChanges: true },
        (snap) => {
          if (!current()) return fail()
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
            rebuild = true
            return status('reconnecting')
          }
          const save = (d: QueryDocumentSnapshot) => {
            const data = d.data()
            families.set(d.id, {
              ...summarizeFamily(d.id, data),
              origin: readOrigin(data.originV1),
              signals: readSignals(data.studyNowV1),
              passes: families.get(d.id)?.passes,
            })
          }
          if (rebuild) {
            const present = new Set(snap.docs.map((d) => d.id))
            for (const id of families.keys()) if (!present.has(id)) families.delete(id)
            snap.docs.forEach(save)
          } else {
            for (const change of snap.docChanges()) {
              if (change.type === 'removed') families.delete(change.doc.id)
              else save(change.doc)
            }
          }
          checked = Date.now()
          rebuild = false
          ordered = [...families.values()].sort(
            (a, b) => (Date.parse(b.joined) || 0) - (Date.parse(a.joined) || 0) || a.uid.localeCompare(b.uid),
          )
          funnel = { ...summarizeFunnel(ordered.map((m) => m.people.map((c) => c.days))), at: Date.now() }
          emit()
          status('live')
        },
        fail,
      )
    })
    .catch(fail)
  return {
    stop,
    inspect(ids: string[]) {
      requests = [...new Set(ids)].filter((id) => families.has(id) && families.get(id)?.passes === undefined)
      loadPasses()
    },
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
    if (old?.grantedAt !== version || Boolean(old && isActive(old)) !== (days === 0)) throw Error('conflict')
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
