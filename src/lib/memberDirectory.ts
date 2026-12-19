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
  startAfter,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { verifiedPass } from './familyCoupons'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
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
export type DirectoryEntry = FamilySummary & { passes: PassInfo[] | null }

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
export async function members(uid: string, after?: QueryDocumentSnapshot) {
  const db = await verifiedDB(uid)
  const users = collection(db, 'users')
  const [total, found] = await Promise.all([
    getCountFromServer(users),
    getDocsFromServer(
      query(users, orderBy('createdAt', 'desc'), ...(after ? [startAfter(after)] : []), limit(40)),
    ),
  ])
  const rows: DirectoryEntry[] = []
  for (let i = 0; i < found.size; i += 8) {
    const group = await Promise.all(
      found.docs.slice(i, i + 8).map(async (user) => {
        const profile = summarizeFamily(user.id, user.data())
        const passes = await getDocsFromServer(collection(user.ref, 'passes'))
          .then((items) => Promise.all(items.docs.map(verifiedPass)))
          .catch(() => null)
        return { ...profile, passes }
      }),
    )
    rows.push(...group)
  }
  if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('session')
  return { total: total.data().count, rows, cursor: found.docs.at(-1), more: found.size === 40 }
}

// 진도 구간 집계는 모든 가족 문서를 한 번씩 읽는다(가족 수만큼 읽기 비용).
// 이용권과 학습 문장은 읽지 않는다. 너무 커지면 상한에서 멈추고 일부만 센 것을 알린다.
const FUNNEL_PAGE = 300
export const FUNNEL_LIMIT = 6000
export async function progressFunnel(uid: string) {
  const db = await verifiedDB(uid)
  const users = collection(db, 'users')
  const families: number[][] = []
  let cursor: QueryDocumentSnapshot | undefined
  let partial = false
  for (;;) {
    const page = await getDocsFromServer(
      query(
        users,
        orderBy('createdAt', 'desc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(FUNNEL_PAGE),
      ),
    )
    if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('session')
    for (const user of page.docs)
      families.push(summarizeFamily(user.id, user.data()).people.map((child) => child.days))
    cursor = page.docs.at(-1)
    if (page.size < FUNNEL_PAGE) break
    if (families.length >= FUNNEL_LIMIT) {
      partial = true
      break
    }
  }
  return { ...summarizeFunnel(families), partial, at: Date.now() }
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
