import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac, randomInt } from 'node:crypto'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { authenticate, validate, processOrder } from '../smartstore.mjs'

const day = 86400000,
  open = '2026-11-01T00:00:00+09:00',
  start = Date.parse(open),
  now = start + 31 * day
const env = {
  SMARTSTORE_ENABLED: 'yes',
  SMARTSTORE_OPEN_AT: open,
  SMARTSTORE_PRODUCT_30: '111111',
  SMARTSTORE_PRODUCT_90: '222222',
  SMARTSTORE_PRODUCT_180: '333333',
  SMARTSTORE_PRODUCT_365: '444444',
}
const event = {
  event: 'paid',
  productOrderId: String(randomInt(10 ** 12, 10 ** 13)),
  productId: '222222',
  paymentDate: open,
  quantity: 1,
  amount: 14900,
}
const status = (code) => (err) => err.status === code

test('only fresh signatures of the exact UTF-8 bytes are accepted', () => {
  const secret = 'x'.repeat(64),
    stamp = String(now / 1000),
    raw = Buffer.from(JSON.stringify(event))
  const mac = createHmac('sha256', secret)
    .update(stamp + '.')
    .update(raw)
    .digest('hex')
  assert.deepEqual(authenticate(raw, stamp, mac, secret, now), event)
  assert.throws(() => authenticate(Buffer.from('{"amount":1}'), stamp, mac, secret, now), status(401))
  assert.throws(() => authenticate(raw, stamp, mac, secret, now + 301000), status(401))
  assert.throws(() => authenticate(raw, stamp, '', secret, now), status(401))
})
test('each term keeps its fixed price and registration deadline after launch', () => {
  for (const [days, amount, previous] of [
    [30, 5900, 9900],
    [90, 14900, 24000],
    [180, 25900, 29900],
    [365, 49900, 79900],
  ]) {
    for (const offset of [0, 30 * day - 1, 30 * day]) {
      const t = start + offset
      const order = {
        ...event,
        paymentDate: new Date(t).toISOString(),
        amount,
        productId: env['SMARTSTORE_PRODUCT_' + days],
      }
      const result = validate(order, env, now)
      assert.equal(result.days, days)
      assert.equal(Date.parse(result.registerBy), t + 365 * day)
      assert.equal(result.expiresAt, undefined)
      assert.throws(() => validate({ ...order, amount: order.amount + 1 }, env, now), status(422))
      assert.throws(() => validate({ ...order, amount: previous }, env, now), status(422))
    }
  }
})
test('ignore unapproved stores, invalid time, mismatched products and quantity', () => {
  assert.throws(() => validate(event, { ...env, SMARTSTORE_ENABLED: 'no' }, now), status(503))
  assert.throws(() => validate(event, { ...env, SMARTSTORE_PRODUCT_30: '222222' }, now), status(503))
  for (const patch of [
    { quantity: 2 },
    { productId: '000000' },
    { paymentDate: '2026-11-31T00:00:00Z' },
    { paymentDate: new Date(start - 1).toISOString() },
    { paymentDate: new Date(now + 1).toISOString() },
    { event: 'pending' },
    { productOrderId: 123 },
  ]) {
    assert.throws(() => validate({ ...event, ...patch }, env, now), status(422))
  }
})
test(
  'concurrent order, retries, refund before or after use and late notifications',
  {
    skip: process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8790',
  },
  async (t) => {
    const app = initializeApp({ projectId: 'demo-wordverse' }, 'smartstore-test')
    t.after(() => deleteApp(app))
    const db = getFirestore(app)
    const apply = (patch = {}) => processOrder(db, { ...event, ...patch }, env, now)
    const replies = await Promise.all([apply(), apply(), apply()])
    assert.equal(replies.filter((r) => r.duplicate === false).length, 1)
    assert.equal(new Set(replies.map((r) => r.code)).size, 1)
    const reply = replies[0]
    assert.match(reply.code, /^NP(-[A-HJ-NP-Z2-9]{4}){4}$/)
    assert.equal(Date.parse(reply.registerBy), start + 365 * day)
    assert.equal(reply.expiresAt, undefined)
    const ref = db.collection('pass_keys').doc(reply.code.replaceAll('-', ''))
    const data = (await ref.get()).data()
    assert.equal(data.validUntil.toMillis(), start + 365 * day)
    assert.equal(data.maxUses, 1)
    assert.equal(data.uses, 0)
    assert.equal(data.orderTail, event.productOrderId.slice(-4))
    assert.equal(data.productOrderId, undefined)
    assert.equal(data.storeCancelledAt, undefined)
    await assert.rejects(apply({ productId: '111111', amount: 5900 }), status(409))
    await ref.update({ uses: 1 })
    assert.deepEqual(await apply(), { status: 'used' })
    assert.deepEqual(await apply({ event: 'cancelled' }), { status: 'cancelled' })
    assert.deepEqual(await apply(), { status: 'cancelled' })
    assert.equal((await ref.get()).get('maxUses'), 0)
    assert.ok((await ref.get()).get('revokedAt'))
    assert.equal((await ref.get()).get('storeCancelledAt'), new Date(now).toISOString())
    const another = { productOrderId: event.productOrderId + '77' }
    const issued = await apply(another)
    const other = db.collection('pass_keys').doc(issued.code.replaceAll('-', ''))
    const withdrawn = new Date(now - 1000).toISOString()
    await other.update({ maxUses: 0, revokedAt: withdrawn, redeemedAt: '' })
    assert.equal((await other.get()).get('storeCancelledAt'), undefined)
    await apply({ ...another, event: 'cancelled' })
    await processOrder(db, { ...event, ...another, event: 'cancelled' }, env, now + 2000)
    const final = await other.get()
    assert.equal(final.get('storeCancelledAt'), new Date(now).toISOString())
    assert.equal(final.get('revokedAt'), withdrawn)
    const productOrderId = String(Number(event.productOrderId) + 1)
    assert.deepEqual(await apply({ productOrderId, event: 'cancelled' }), { status: 'cancelled' })
    assert.deepEqual(await apply({ productOrderId }), { status: 'cancelled' })
    // A 30-day coupon bought 31 days ago is still waiting to be registered.
    const waiting = { productOrderId: productOrderId + '9', productId: '111111', amount: 5900 }
    const late = await apply(waiting)
    assert.equal(late.status, 'issued')
    assert.equal(Date.parse(late.registerBy), start + 365 * day)
    // After the registration deadline an unused coupon is no longer delivered.
    const after = (patch) => processOrder(db, { ...event, ...patch }, env, start + 365 * day)
    assert.deepEqual(await after(waiting), { status: 'expired' })
    assert.deepEqual(
      await after({ productOrderId: productOrderId + '8', productId: '111111', amount: 5900 }),
      { status: 'expired' },
    )
    // A coupon registered in time stays "used" for the seller even after the deadline.
    await db.collection('pass_keys').doc(late.code.replaceAll('-', '')).update({ uses: 1 })
    assert.deepEqual(await after(waiting), { status: 'used' })
  },
)
