import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomInt, createHash } from 'node:crypto'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { processOrder } from '../smartstore.mjs'
import { flushOne, testDevice } from '../paymentPush.mjs'

const skip = process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8790'
const random = () => randomUUID().replaceAll('-', '')
const env = {
  SMARTSTORE_ENABLED: 'yes', SMARTSTORE_OPEN_AT: '2026-01-01T00:00:00Z',
  SMARTSTORE_PRODUCT_30: '111111', SMARTSTORE_PRODUCT_90: '222222',
  SMARTSTORE_PRODUCT_180: '333333', SMARTSTORE_PRODUCT_365: '444444',
}
const now = Date.parse('2026-03-03T10:00:00Z')
const phone = () => ({ token: random(), device: random(), since: Timestamp.fromMillis(now - 1000),
  request: random(), requestedAt: Timestamp.fromMillis(now - 1000) })

test('seller commit, retries, opt-in, revocation and one phone per admin', { skip }, async t => {
  const app = initializeApp({ projectId: 'demo-wordverse' }, 'payment-push')
  t.after(() => deleteApp(app))
  const db = getFirestore(app)
  const queue = db.collection('_paymentPushQueue')
  const make = async (isMaster = true) => {
    const uid = random(), data = phone()
    const user = db.collection('users').doc(uid), role = db.collection('admins').doc(uid)
    await user.set({ paymentPhoneV1: data })
    if (isMaster) await role.set({})
    t.after(async () => { await user.delete(); await role.delete() })
    return { uid, data, user, role }
  }
  const issue = async () => {
    const event = { productOrderId: String(randomInt(10 ** 12, 10 ** 13)), event: 'paid',
      quantity: 1, amount: 25900, productId: '333333', paymentDate: new Date(now - 100).toISOString() }
    const apply = kind => processOrder(db, { ...event, event: kind }, env, now)
    const { code } = await apply('paid')
    const id = createHash('sha256').update(code.replaceAll('-', '')).digest('hex').slice(0, 32)
    return { event, code, apply, paid: queue.doc('paid-' + id), cancel: queue.doc('cancelled-' + id) }
  }
  const a = await make(), member = await make(false)
  const messages = []
  const send = async msg => { messages.push(msg) }
  await testDevice(db, member.uid, send, now)
  await Promise.all([testDevice(db, a.uid, send, now), testDevice(db, a.uid, send, now)])
  assert.deepEqual(messages.map(m => m.data.id), ['test-' + a.data.request])
  const first = await issue()
  const flush = (ref, fn = send, offset = 0) => flushOne(ref, fn, now + offset)
  await Promise.all([flush(first.paid), flush(first.paid)])
  await first.apply('paid')
  await flush(first.paid)
  assert.equal(messages.length, 2)
  const msg = messages.at(-1)
  assert.equal(msg.token, a.data.token)
  assert.deepEqual(msg.data, { type: 'bichum-payment', id: first.paid.id, device: a.data.device })
  assert.equal(msg.webpush.headers.Urgency, 'high')
  for (const secret of [first.code, first.event.productOrderId, a.uid])
    assert.equal(JSON.stringify(msg).includes(secret), false)
  await first.apply('cancelled')
  await flush(first.cancel)
  await first.apply('cancelled')
  assert.equal((await first.cancel.get()).exists, false)
  assert.equal(messages.length, 3)
  assert.equal(messages.at(-1).data.id, first.cancel.id)

  const b = await make()
  const second = await issue()
  await flush(second.paid, async msg => {
    if (msg.token === b.data.token) throw Error('offline')
    return send(msg)
  })
  assert.equal((await second.paid.get()).get('due'), now + 5000)
  await flush(second.paid, send, 6000)
  assert.deepEqual(messages.slice(3).map(m => m.token), [a.data.token, b.data.token])
  assert.equal((await second.paid.get()).exists, false)
  await a.role.delete()
  const third = await issue()
  await third.apply('cancelled')
  assert.equal((await third.paid.get()).exists, false)
  await flush(third.cancel, async msg => {
    assert.equal(msg.token, b.data.token)
    throw Object.assign(Error(), { code: 'messaging/registration-token-not-registered' })
  })
  assert.equal((await b.user.get()).get('paymentPhoneV1'), undefined)
  assert.equal((await a.user.get()).get('paymentPhoneV1.device'), a.data.device)
  const fourth = await issue()
  await b.user.update({ paymentPhoneV1: { ...phone(), since: Timestamp.fromMillis(now + 50) } })
  await flush(fourth.paid, send, 6000)
  assert.equal(messages.length, 5)
})
