import test from 'node:test'
import { strict as a } from 'node:assert'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { config, toss, createStore } from '../commerce.mjs'
const mode = 'test',
  amount = 5900
test('no live merchant by default, no secret sent to client', () => {
  const env = {
    STORE_MODE: 'live',
    STORE_PRICE_KRW: '5900',
    TOSS_CLIENT_KEY: 'live_ck_x',
    STORE_SELLER: '판매자',
    STORE_SUPPORT: 'test',
    STORE_POLICY_URL: 'https://example.com',
  }
  a.throws(() => config(env, 'live_sk_x'))
  env.STORE_LIVE_APPROVED = 'yes'
  a.throws(() => config(env, 'test_sk_x'))
  a.equal(JSON.stringify(config(env, 'live_sk_x')).includes('live_sk_'), false)
})
test('API uses server credentials and stable idempotency per order', async () => {
  const mock = toss('secret', async (url, options) => {
    a.equal(url, 'https://api.tosspayments.com/v1/payments/confirm')
    a.equal(options.headers.Authorization, 'Basic ' + Buffer.from('secret:').toString('base64'))
    a.equal(options.headers['Idempotency-Key'], 'order')
    a.deepEqual(JSON.parse(options.body), { amount, orderId: 'order', paymentKey: 'key' })
    return Response.json({ ok: true })
  })
  await mock.confirm('order', amount, 'key')
})
test(
  'order lifecycle with isolated Firestore',
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async (t) => {
    a.match(process.env.FIRESTORE_EMULATOR_HOST, /^(localhost|127.0.0.1):\d+$/)
    const app = initializeApp({ projectId: 'demo-wordverse' })
    t.after(() => deleteApp(app))
    const db = getFirestore(app)
    const uid = 'family' + Date.now()
    const user = db.collection('users').doc(uid)
    const pass = user.collection('passes').doc('family30')
    await user.set({ loginId: uid, nickname: '테스트', createdAt: new Date().toISOString() })
    let time = Date.now(),
      p = null,
      calls = 0
    const provider = {
      confirm: async () => {
        calls++
        return p
      },
      query: async () => p,
    }
    const store = createStore(db, { amount, mode }, provider, () => time)
    await a.rejects(store.start(uid, 1))
    await a.rejects(store.start(uid, amount), /99일 차/)
    const early = { ['a'.repeat(32)]:{ book:{week:{steps:Array(98).fill(6)}}}}
    await user.update({wordverseV1:early})
    await a.rejects(store.start(uid, amount), /99일 차/)
    await user.update({wordverseV1:{['a'.repeat(32)]:{book:{week:{steps:Array(99).fill(6)}}}}})
    const member = db.collection('school_members').doc(uid)
    await member.set({code:uid})
    await db.collection('school_classes').doc(uid).set({open:true,until:new Date(time+86400000)})
    await a.rejects(store.start(uid, amount),/학교 코드/)
    await member.delete()
    const { orderId } = await store.start(uid, amount)
    a.equal((await store.start(uid, amount)).orderId, orderId)
    const confirmation = { orderId, amount, paymentKey: 'key' }
    await a.rejects(store.confirm('other', confirmation))
    await a.rejects(store.confirm(uid, { ...confirmation, amount: 123 }))
    a.equal(calls, 0)
    p = {
      orderId,
      amount,
      paymentKey: 'key',
      currency: 'KRW',
      approvedAt: new Date(time).toISOString(),
      totalAmount: 1,
      balanceAmount: amount,
      status: 'DONE',
    }
    await a.rejects(store.confirm(uid, confirmation))
    a.equal((await pass.get()).exists, false)
    p.totalAmount = amount
    await a.rejects(store.confirm(uid, { ...confirmation, paymentKey: 'other' }))
    const [one, two] = await Promise.all([
      store.confirm(uid, confirmation),
      store.confirm(uid, confirmation),
    ])
    a.equal(one.status, 'paid')
    a.equal(two.status, 'paid')
    const expiry = (await pass.get()).get('expiresAt')
    a.equal(Date.parse(expiry) - time, 30 * 86400000)
    time += 86400000
    await store.confirm(uid, confirmation)
    a.equal((await pass.get()).get('expiresAt'), expiry)
    await a.rejects(store.start(uid, amount))
    await a.rejects(store.reconcile(orderId, 'other'))
    p.status = 'PARTIAL_CANCELED'
    p.balanceAmount = amount - 3900
    await store.reconcile(orderId)
    a.equal((await user.collection('orders').doc(orderId).get()).get('refunded'), 3900)
    p.status = 'CANCELED'
    p.balanceAmount = 0
    await store.reconcile(orderId)
    a.equal((await pass.get()).get('state'), 'cancelled')
    p.status = 'DONE'
    p.balanceAmount = amount
    await store.reconcile(orderId)
    a.equal((await pass.get()).get('state'), 'cancelled')
    const newer = await store.start(uid, amount)
    a.notEqual(newer.orderId, orderId)
    p.orderId = newer.orderId
    provider.confirm = async () => {
      throw Error('connection lost after charge')
    }
    await store.confirm(uid, { ...confirmation, orderId: newer.orderId })
    a.equal((await pass.get()).get('orderId'), newer.orderId)
    a.equal((await user.collection('orders').doc(newer.orderId).get()).get('paymentKey'), undefined)
  },
)
test(
  'uncertain approvals stay locked until confirmed missing',
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async (t) => {
    a.match(process.env.FIRESTORE_EMULATOR_HOST, /^(localhost|127.0.0.1):\d+$/)
    const app = initializeApp({ projectId: 'demo-wordverse' }, 'recovery')
    t.after(() => deleteApp(app))
    const db = getFirestore(app)
    const uid = 'uncertain' + Date.now()
    await db.collection('users').doc(uid).set({ nickname: '테스트',wordverseV1:{['a'.repeat(32)]:{bookV2:{week:{steps:Array(99).fill(6)}}}} })
    let time = Date.now()
    const store = createStore(
      db,
      { amount, mode },
      {
        confirm: async () => {
          throw Error()
        },
        query: async () => null,
      },
      () => time,
    )
    const { orderId } = await store.start(uid, amount)
    await a.rejects(store.confirm(uid, { orderId, amount, paymentKey: 'key' }))
    await a.rejects(store.start(uid, amount))
    time += 21 * 60000
    a.equal((await store.reconcile(orderId, uid)).status, 'failed')
    a.notEqual((await store.start(uid, amount)).orderId, orderId)
  },
)
