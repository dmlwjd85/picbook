import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { DAY, reportEnd, reportId, activeReaders, buildDigest } from '../dailyMetrics.mjs'
import { queueDigest, readDigest, digestLifetime, scheduleDigest } from '../dailyReport.mjs'
import { flushOne } from '../paymentPush.mjs'

const end = Date.parse('2034-01-01T21:00:00+09:00')
const iso = at => new Date(at).toISOString()
const a = 'a'.repeat(32), b = 'b'.repeat(32)
const token = () => randomUUID().replaceAll('-', '')
const stamp = at => Timestamp.fromMillis(at)
function receipt(amount, at, cancel) {
  const id = 'NP' + Array.from(token().slice(0, 16), c => 'ABCDEFGHJKLMNPQR'[parseInt(c, 16)]).join('')
  return { id, data: {
    channel: 'NP', category: 'voucher_' + id, couponIndex: 'NP:' + iso(at),
    paidAt: iso(at), createdAt: iso(at), amount,
    ...(cancel ? { revokedAt: iso(cancel), storeCancelledAt: iso(cancel), maxUses: 0 } : {}),
  } }
}

test('Korea 9pm boundaries are contiguous, even at midnight and New Year', () => {
  assert.equal(reportEnd(end - 1), end - DAY)
  assert.equal(reportEnd(end), end)
  assert.equal(reportEnd(end + DAY - 1), end)
  assert.equal(reportId(end), 'daily-20340101')
  assert.equal(reportId(end - DAY), 'daily-20331231')
  assert.equal(reportEnd(end + DAY), end + DAY)
})

test('the clock wakes once at 21:00 and stops when disposed', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: end - 300 })
  const calls = []
  const stop = scheduleDigest(null, async () => { calls.push(Date.now()) })
  await Promise.resolve()
  t.mock.timers.tick(299)
  assert.deepEqual(calls, [end - 300])
  t.mock.timers.tick(1)
  await Promise.resolve()
  assert.deepEqual(calls, [end - 300, end])
  t.mock.timers.tick(DAY)
  await Promise.resolve()
  assert.equal(calls.at(-1), end + DAY)
  stop()
  t.mock.timers.tick(DAY)
  assert.equal(calls.length, 3)
})

test('siblings are separate, multiple products and repeated activity count once', () => {
  const family = { wordverseV1: { [a]: {}, [b]: {} }, studyWindowsV1: {
    [a]: { at: stamp(end), previous: stamp(end - 1), older: stamp(end - DAY) },
    [b]: { at: stamp(end - DAY) }, family: { at: stamp(end - 5) },
  }, typingSummary: { [a]: { written: 20, last: end - 1 } } }
  assert.equal(activeReaders(family, end), 2)
  assert.equal(activeReaders(family, end + DAY), 1)
  assert.equal(activeReaders({ ...family, studyWindowsV1: {}, typingSummary: {} }, end), 0)
  assert.equal(activeReaders({ ...family, studyWindowsV1: {} }, end), 1)
  assert.equal(activeReaders({ ...family, wordverseV1: {} }, end), 0)
})

test('totals are not limited to the last 50 or reduced by a later refund, even on a zero day', () => {
  const batch = Array.from({length: 57}, () => receipt(5900, end - 50))
  const old = receipt(49900, end - DAY - 5, end - 1)
  const gift = receipt(14900, end - 1)
  gift.data.channel = 'BM'
  const edge = receipt(25900, end)
  assert.deepEqual(buildDigest(end, 0, [], [...batch, old, gift, edge], [old, gift]), {
    sales: 57 * 5900, paid: 57, refunds: 49900, cancelled: 1, active: 0, joined: 0,
  })
  assert.deepEqual(buildDigest(end, 0, [], [], []), {
    sales: 0, paid: 0, refunds: 0, cancelled: 0, active: 0, joined: 0,
  })
})

test('real Firestore queries, outbox concurrency, role checks, opt-out and expiry', {
  skip: process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8790',
}, async t => {
  const app = initializeApp({ projectId: 'demo-wordverse' }, 'daily-report-test')
  const db = getFirestore(app)
  const refs = []
  function doc(name) { const ref = db.doc(name); refs.push(ref); return ref }
  t.after(async () => { await Promise.all(refs.map(r => r.delete())); await deleteApp(app) })
  const uid = token(), uid2 = token(), ordinary = token()
  const phone = { token: token(), device: token(), since: stamp(end - 2000), dailySince: stamp(end - 1000) }
  const owner = doc('users/' + uid)
  const off = doc('users/' + uid2)
  const user = doc('users/' + ordinary)
  const role = doc('admins/' + uid)
  const metric = doc('_dailyReportRuns/' + reportId(end))
  const job = doc('_paymentPushQueue/' + reportId(end))
  await Promise.all([job.delete(), metric.delete()])
  await role.set({})
  await doc('admins/' + uid2).set({})
  await off.set({ paymentPhoneV1: { ...phone, token: token(), device: token(), dailySince: null } })
  await user.set({ createdAt: iso(end - DAY), paymentPhoneV1: { ...phone, token: token(), device:token() },
    studyLastV1: stamp(end + 3), studyWindowsV1: { [a]: { at: stamp(end + 3), previous: stamp(end - 2) } },
    wordverseV1: { [a]: {} } })
  assert.equal(await queueDigest(db, end), false)
  await owner.set({ createdAt: iso(end), paymentPhoneV1: phone })
  const fresh = receipt(25900, end - DAY, end - 2), old = receipt(5900, end - DAY - 3, end - 5)
  for (const item of [fresh, old, receipt(14900, end)]) await doc('pass_keys/' + item.id).set(item.data)
  const details = { sales: 25900, paid: 1, refunds: 31800, cancelled: 2, joined: 1, active: 1 }
  assert.deepEqual(await readDigest(db, end), details)
  assert.equal(await queueDigest(db, end - 1), false)
  const count = await Promise.all([queueDigest(db, end), queueDigest(db, end + 12)])
  assert.equal(count.filter(Boolean).length, 1)
  const sent = []
  const push = async m => { sent.push(m) }
  await Promise.all([flushOne(job, push, end + 100), flushOne(job, push, end + 100)])
  assert.equal(sent.length, 1)
  assert.equal(sent[0].token, phone.token)
  assert.deepEqual(JSON.parse(sent[0].data.metrics), details)
  assert.deepEqual(Object.keys(sent[0].data).sort(), ['device', 'id', 'metrics', 'type'])
  assert.equal(await queueDigest(db, end + 10_000), false)
  const next = end + DAY
  doc('_dailyReportRuns/' + reportId(next))
  const nextJob = doc('_paymentPushQueue/' + reportId(next))
  assert.equal(await queueDigest(db, next), true)
  await owner.update({ 'paymentPhoneV1.dailySince': null })
  await flushOne(nextJob, push, next)
  assert.equal(sent.length, 1)
  assert.equal(await queueDigest(db, next + DAY + digestLifetime), false)
})
