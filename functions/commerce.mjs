import { randomUUID } from 'node:crypto'
const LIFE = 30 * 86400000
const SKU = 'family30'
export const TITLE = '비춤 가족 통합 30일권'
export class Problem extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function assert(ok, status = 400, message = '올바르지 않은 요청입니다.') {
  if (!ok) throw new Problem(status, message)
}
export function config(env, secret) {
  const mode = env.STORE_MODE
  const amount = Number(env.STORE_PRICE_KRW)
  const clientKey = env.TOSS_CLIENT_KEY
  const seller = env.STORE_SELLER?.trim()
  const policy = env.STORE_POLICY_URL
  const support = env.STORE_SUPPORT?.trim()
  const valid =
    ['live', 'test'].includes(mode) &&
    Number.isSafeInteger(amount) &&
    amount >= 100 &&
    amount <= 1000000 &&
    clientKey?.startsWith(mode + '_ck_') &&
    secret?.startsWith(mode + '_sk_') &&
    seller &&
    support &&
    /^https:\/\//.test(policy) &&
    (mode === 'test' || env.STORE_LIVE_APPROVED === 'yes')
  assert(valid, 503, '카드 결제 서비스를 준비하고 있어요.')
  return { mode, amount, name: TITLE, clientKey, seller, support, policy }
}
export function toss(secret, send = fetch) {
  const call = async (path, order, body) => {
    const headers = { Authorization: 'Basic ' + Buffer.from(secret + ':').toString('base64') }
    if (body) {
      headers['Content-Type'] = 'application/json'
      headers['Idempotency-Key'] = order
    }
    const res = await send('https://api.tosspayments.com/v1/payments/' + path, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    })
    if (!body && res.status === 404 && (await res.json()).code === 'NOT_FOUND_PAYMENT') return null
    if (!res.ok) throw new Problem(502, '결제 결과를 확인하고 있어요. 잠시 후 다시 확인해 주세요.')
    return res.json()
  }
  return {
    confirm: (orderId, amount, paymentKey) => call('confirm', orderId, { orderId, amount, paymentKey }),
    query: (orderId) => call('orders/' + orderId, orderId),
  }
}
const nowISO = (t) => new Date(t).toISOString()
export function createStore(db, settings, provider, clock = Date.now) {
  const person = (uid) => db.collection('users').doc(uid)
  const lock = (uid) => db.collection('_checkoutLocks').doc(uid)
  function internal(id) {
    assert(typeof id === 'string' && /^pb_[0-9a-f]{32}$/.test(id))
    return db.collection('_checkout').doc(id)
  }
  const grant = (uid) => person(uid).collection('passes').doc(SKU)
  const purchase = (uid, id) => person(uid).collection('orders').doc(id)
  const uuid = () => randomUUID().replaceAll('-', '')
  async function start(uid, requested) {
    assert(requested === settings.amount, 409, '가격이 바뀌었어요. 새로고침 후 확인해 주세요.')
    const id = 'pb_' + uuid()
    return db.runTransaction(async (tx) => {
      const [user, role, busy, ...owned] = await tx.getAll(
        person(uid),
        db.collection('admins').doc(uid),
        lock(uid),
        grant(uid),
        ...['all', 'familyGift'].map((k) => person(uid).collection('passes').doc(k)),
      )
      assert(user.exists && !(await tx.get(db.collection('_accountClosures').doc(uid))).exists, 403)
      const family = user.get('wordverseV1') || {}
      const ready = Object.values(family).some(child => {
        const book = child && (Object.hasOwn(child,'bookV2') ? child.bookV2 : child.book)
        const steps = book?.week?.steps
        return Array.isArray(steps) && steps.length >= 99 && steps.slice(0,99).every(n => n === 6)
      })
      assert(ready, 403, '99일 차를 마친 뒤에 이용권을 선택할 수 있어요.')
      const enrollment = await tx.get(db.collection('school_members').doc(uid))
      if (enrollment.exists) {
        const room = await tx.get(db.collection('school_classes').doc(enrollment.get('code')))
        assert(!room.exists || !room.get('open') || room.get('until').toMillis() <= clock(),409,'학교 코드로 무료 이용 중이에요.')
      }
      // Only an administrator can use the test merchant outside the emulator.
      assert(
        settings.mode !== 'test' || role.exists || process.env.FIRESTORE_EMULATOR_HOST,
        403,
        '테스트 결제는 관리자만 할 수 있어요.',
      )
      const now = clock()
      for (const p of owned)
        assert(
          !p.exists ||
            (p.get('state') && p.get('state') !== 'active') ||
            Date.parse(p.get('expiresAt')) <= now,
          409,
          '이미 모든 책을 이용할 수 있어요.',
        )
      const current = busy.data()
      if (current) {
        const prev = await tx.get(internal(current.id))
        const p = prev.data()
        assert(p && p.uid === uid, 409)
        if (p.status === 'confirming')
          throw new Problem(409, '이전 결제를 확인하고 있어요. 다시 결제하지 마세요.')
        if (p.status === 'ready' && p.created + 15 * 60000 > now) {
          assert(
            p.amount === requested && p.mode === settings.mode,
            409,
            '이전 주문이 만료된 후 다시 시도해 주세요.',
          )
          return { orderId: current.id, amount: p.amount, customerKey: p.customerKey }
        }
        if (p.status === 'ready') {
          tx.update(prev.ref, { status: 'expired' })
          tx.update(purchase(uid, current.id), { status: 'expired' })
        }
      }
      const customerKey = 'buyer_' + uuid()
      const order = {
        uid,
        amount: settings.amount,
        mode: settings.mode,
        customerKey,
        created: now,
        status: 'ready',
      }
      tx.create(internal(id), order)
      tx.set(lock(uid), { id })
      tx.create(purchase(uid, id), {
        name: TITLE,
        amount: order.amount,
        mode: order.mode,
        status: 'ready',
        createdAt: nowISO(now),
        consentAt: nowISO(now),
      })
      return { orderId: id, amount: order.amount, customerKey }
    })
  }
  async function settle(id, payment) {
    return db.runTransaction(async (tx) => {
      const privateDoc = internal(id)
      const order = (await tx.get(privateDoc)).data()
      if (payment === null) {
        // Release only after Toss's authorization lifetime and a verified
        // not-found result. A timeout alone is never evidence of failure.
        assert(
          order?.status === 'confirming' &&
            order.mode === settings.mode &&
            clock() - order.started > 20 * 60000,
          409,
          '아직 승인 상태를 확인하고 있어요.',
        )
        const busy = await tx.get(lock(order.uid))
        if (busy.get('id') === id) tx.delete(busy.ref)
        tx.update(privateDoc, { status: 'failed' })
        tx.update(purchase(order.uid, id), { status: 'failed' })
        return { status: 'failed' }
      }
      assert(
        order &&
          order.mode === settings.mode &&
          order.amount === payment.totalAmount &&
          payment.orderId === id &&
          order.paymentKey &&
          order.paymentKey === payment.paymentKey &&
          payment.currency === 'KRW',
        409,
        '승인 정보가 주문과 일치하지 않아요.',
      )
      const { uid, status, amount } = order
      const [pass, hold] = await tx.getAll(grant(uid), lock(uid))
      const same = pass.get('orderId') === id
      const held = hold.get('id') === id
      const save = (state, fields = {}) => {
        tx.update(privateDoc, { status: state })
        tx.update(purchase(uid, id), { status: state, ...fields })
        if (held) tx.delete(lock(uid))
        return { status: state }
      }
      if (status === 'cancelled' || status === 'failed') return { status }
      if (payment.status === 'CANCELED' && payment.balanceAmount === 0) {
        if (same) tx.update(grant(uid), { state: 'cancelled' })
        return save('cancelled', { refunded: amount })
      }
      if (['ABORTED', 'EXPIRED'].includes(payment.status) && status === 'confirming')
        return save('failed')
      if (
        status === 'paid' &&
        payment.status === 'PARTIAL_CANCELED' &&
        payment.balanceAmount > 0 &&
        payment.balanceAmount < amount
      )
        return save('partial', { refunded: amount - payment.balanceAmount })
      if (status === 'partial' && payment.status === 'PARTIAL_CANCELED') {
        const refunded = amount - payment.balanceAmount
        if (refunded > 0 && refunded < amount)
          tx.update(purchase(uid, id), {
            refunded: Math.max((await tx.get(purchase(uid, id))).get('refunded') || 0, refunded),
          })
        return { status }
      }
      if (status === 'paid' || status === 'partial') return { status }
      assert(
        held &&
          status === 'confirming' &&
          payment.status === 'DONE' &&
          payment.balanceAmount === amount &&
          Number.isFinite(Date.parse(payment.approvedAt)),
        409,
        '결제 승인이 아직 확인되지 않았어요.',
      )
      const approvedAt = nowISO(Date.parse(payment.approvedAt))
      const expiresAt = nowISO(Date.parse(approvedAt) + LIFE)
      // A sandbox order must never confer production entitlements.
      if (order.mode === 'live' || process.env.FIRESTORE_EMULATOR_HOST)
        tx.set(grant(uid), {
          category: SKU,
          source: 'toss',
          state: 'active',
          orderId: id,
          amount,
          grantedAt: approvedAt,
          expiresAt,
        })
      return save('paid', { approvedAt, expiresAt })
    })
  }
  async function confirm(uid, { orderId: id, paymentKey, amount }) {
    assert(
      typeof paymentKey === 'string' &&
        /^[\w=-]{1,200}$/.test(paymentKey) &&
        Number.isSafeInteger(amount),
    )
    const ref = internal(id)
    const status = await db.runTransaction(async (tx) => {
      const [doc, hold] = await tx.getAll(ref, lock(uid))
      const order = doc.data()
      assert(order && order.uid === uid && order.mode === settings.mode, 403)
      assert(
        order.amount === amount && (!order.paymentKey || paymentKey === order.paymentKey),
        409,
        '주문 내역을 확인해 주세요.',
      )
      if (['paid', 'partial', 'cancelled', 'failed'].includes(order.status)) return order.status
      assert(
        hold.get('id') === id &&
          (order.status === 'confirming' ||
            (order.status === 'ready' && order.created + 15 * 60000 > clock())),
        409,
        '주문이 만료됐어요.',
      )
      if (order.status === 'ready') {
        tx.update(ref, { paymentKey, status: 'confirming', started: clock() })
        tx.update(purchase(uid, id), { status: 'confirming' })
      }
      return order.status
    })
    if (!['ready', 'confirming'].includes(status)) return { status }
    let payment
    try {
      payment = await provider.confirm(id, amount, paymentKey)
    } catch {
      payment = await provider.query(id)
    }
    return settle(id, payment)
  }
  async function reconcile(id, uid) {
    const order = (await internal(id).get()).data()
    if (uid) assert(order?.uid === uid, 403)
    if (!order || order.mode !== settings.mode) return { status: 'ignored' }
    if (!['paid', 'partial', 'confirming'].includes(order.status)) return { status: order.status }
    // Webhook content is only a lookup hint. Always read the actual Toss record.
    return settle(id, await provider.query(id))
  }
  return { start, confirm, reconcile }
}
