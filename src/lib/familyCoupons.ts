import {
  collection,
  doc,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { asPass, type PassInfo } from './membership'
import {
  terms,
  type Days,
  parseCoupon,
  readCoupon,
  keyPattern,
  voucherId,
  type Coupon,
} from './couponClock'

export function lookupCoupon(key: string) {
  const auth = getPicbookAuth()
  const project = auth?.app.options.projectId
  if (!auth?.currentUser || !project) throw Error('login')
  return readCoupon(key, auth.currentUser, project, import.meta.env.VITE_FIREBASE_EMULATOR === '1')
}

export async function verifiedPass(d: QueryDocumentSnapshot): Promise<PassInfo> {
  const raw = d.data()
  const base = asPass(d.id, raw)
  if (!d.id.startsWith('voucher_')) return base
  const key = String(raw.key)
  const denied = { ...base, state: 'unverified', grantedAt: '' }
  if (raw.source !== 'key' || d.id !== voucherId(key) || !keyPattern.test(key)) return denied
  const c = await lookupCoupon(key).catch(() => null)
  if (!c || c.state === 'issued') return denied
  return {
    ...base,
    source: c.channel === 'BM' ? 'masterCoupon' : 'smartstore',
    amount: c.amount,
    days: c.days,
    state: c.state,
    grantedAt: c.usedAt,
    expiresAt: c.expiresAt,
    orderId: '',
  }
}

async function session(uid: string) {
  const db = await getPicbookFirestore()
  if (!db || getPicbookAuth()?.currentUser?.uid !== uid) throw Error('session')
  return db
}

// Issuing a manual code never accepts a payment timestamp or an NP prefix.
export async function issueMaster(uid: string, days: Days) {
  if (!terms.includes(days)) throw Error('duration')
  const db = await session(uid)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const key =
    'BM' + Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => alphabet[n % 32]).join('')
  const createdAt = new Date().toISOString()
  const data = {
    channel: 'BM',
    days,
    category: voucherId(key),
    createdAt,
    couponIndex: 'BM:' + createdAt,
    uses: 0,
    maxUses: 1,
  }
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'pass_keys', key)
    if (!(await tx.get(doc(db, 'admins', uid))).exists() || (await tx.get(ref)).exists())
      throw Error('issue')
    tx.set(ref, data)
  })
  return key
}

export async function couponPage(
  uid: string,
  channel: Coupon['channel'],
  after?: QueryDocumentSnapshot,
) {
  const db = await session(uid)
  const prefix = channel + ':'
  const snap = await getDocsFromServer(
    query(
      collection(db, 'pass_keys'),
      where('couponIndex', '>=', prefix),
      where('couponIndex', '<', prefix + '~'),
      orderBy('couponIndex', 'desc'),
      ...(after ? [startAfter(after)] : []),
      limit(25),
    ),
  )
  const rows = await Promise.all(
    snap.docs.map((d) =>
      d.get('uses') === 1 && !d.get('revokedAt') ? lookupCoupon(d.id) : parseCoupon(d.id, d.data(), ''),
    ),
  )
  return {
    rows: rows.filter((c): c is Coupon => !!c && c.channel === channel),
    after: snap.size === 25 ? snap.docs.at(-1) : undefined,
  }
}

export async function revokeCoupon(uid: string, item: Coupon) {
  const db = await session(uid)
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'pass_keys', item.key)
    const role = await tx.get(doc(db, 'admins', uid))
    const snapshot = await tx.get(ref)
    if (
      !role.exists() ||
      !snapshot.exists() ||
      snapshot.get('revokedAt') ||
      snapshot.get('channel') !== item.channel ||
      snapshot.get('uses') !== (item.usedAt ? 1 : 0)
    )
      throw Error('refresh')
    tx.update(ref, { maxUses: 0, revokedAt: new Date().toISOString(), redeemedAt: item.usedAt })
  })
}

export function cleanCoupon(value: string) {
  return value.toUpperCase().replace(/[\s-]/g, '')
}

export async function claimCoupon(uid: string, raw: string) {
  const db = await session(uid)
  const key = cleanCoupon(raw)
  if (!keyPattern.test(key)) throw Error('쿠폰 번호를 다시 확인해 주세요.')
  const ref = doc(db, 'pass_keys', key)
  const category = voucherId(key)
  const receipt = doc(db, 'users', uid, 'passes', category)
  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref)
    if (!snapshot.exists()) throw Error('등록된 쿠폰 번호가 아니에요.')
    if (snapshot.get('revokedAt')) throw Error('회수된 쿠폰이에요.')
    if (snapshot.get('uses') !== 0) throw Error('이미 등록된 쿠폰이에요.')
    const coupon = parseCoupon(key, snapshot.data(), '')
    if (!coupon) throw Error('쿠폰 정보를 확인해 주세요.')
    if (coupon.state === 'expired') throw Error('등록 기한이 지난 쿠폰이에요.')
    if ((await tx.get(receipt)).exists()) throw Error('내 계정에 이미 등록된 쿠폰이에요.')
    if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('다시 로그인해 주세요.')
    tx.update(ref, { uses: 1 })
    tx.set(receipt, { category, source: 'key', key, grantedAt: serverTimestamp() })
    return coupon.days
  }).catch(async (error: unknown) => {
    // A competing registration may commit between the read and security-rule
    // evaluation. Recheck the ledger without attempting a second write.
    if (
      getPicbookAuth()?.currentUser?.uid === uid &&
      (error as { code?: string })?.code === 'permission-denied'
    ) {
      const current = await lookupCoupon(key).catch(() => null)
      if (current?.state === 'revoked') throw Error('회수된 쿠폰이에요.')
      if (current?.state === 'expired')
        throw Error(current.usedAt ? '이용 기간이 지난 쿠폰이에요.' : '등록 기한이 지난 쿠폰이에요.')
      if (current?.state === 'active') throw Error('이미 등록된 쿠폰이에요.')
    }
    throw error
  })
}
