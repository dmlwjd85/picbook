import { digestLifetime, scheduleDigest } from './dailyReport.mjs'
// Lives in the seller's trusted Node process. No new public API or browser credentials.
import { createHash, randomUUID } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'

const digest = value => createHash('sha256').update(value).digest('hex').slice(0, 32)
const queue = '_paymentPushQueue'
const validId = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
const maxAge = 24 * 3600_000

// Enqueue in the SAME commit as a verified coupon issue or confirmed cancellation.
// Ids match the existing foreground inbox. No raw coupon, order, price or customer information.
export function enqueuePayment(tx, db, kind, key, now) {
  if (!['paid', 'cancelled'].includes(kind) || !/^NP[A-HJ-NP-Z2-9]{16}$/.test(key))
    throw Error('Invalid payment notice')
  const id = digest(key)
  const inbox = db.collection(queue)
  if (kind === 'cancelled') tx.delete(inbox.doc('paid-' + id))
  tx.create(inbox.doc(kind + '-' + id), { kind, created: now, due: now, sent: [], attempts: 0 })
}

function eligible(phone, at) {
  return validId(phone?.device) && typeof phone.token === 'string' &&
    phone.token.length >= 32 && phone.token.length <= 4096 &&
    phone.since?.toMillis?.() <= at
}

const gone = code => ['messaging/registration-token-not-registered',
  'messaging/invalid-registration-token'].includes(code)
const deliver = message => getMessaging().send(message)
function message(phone, id, ttl, metrics) {
  return {
    token: phone.token,
    data: { type: 'bichum-payment', id, device: phone.device, ...(metrics ? { metrics: JSON.stringify(metrics) } : {}) },
    webpush: { headers: { Urgency: 'high', TTL: String(ttl) } },
  }
}

async function forget(profile, old) {
  await profile.firestore.runTransaction(async tx => {
    const phone = (await tx.get(profile)).get('paymentPhoneV1')
    if (phone?.token === old.token && phone.device === old.device)
      tx.update(profile, { paymentPhoneV1: FieldValue.delete() })
  })
}

export async function flushOne(ref, send = deliver, now = Date.now()) {
  const db = ref.firestore
  const lease = randomUUID()
  const job = await db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data()
    if (!data || data.due > now) return
    if (now - data.created >= (data.kind === 'daily' ? digestLifetime : maxAge)) { tx.delete(ref); return }
    tx.update(ref, { lease, due: now + 90_000, attempts: data.attempts + 1 })
    return data
  })
  if (!job) return
  const checkpoint = patch => db.runTransaction(async tx => {
    if ((await tx.get(ref)).get('lease') !== lease) return
    if (patch) tx.update(ref, patch)
    else tx.delete(ref)
  })
  let retry = false
  // Only admins/{uid} grants access. A writable profile alone can NEVER enroll a member.
  const admins = await db.collection('admins').get()
  for (const admin of admins.docs) {
    const profile = db.collection('users').doc(admin.id)
    const [role, user, current] = await db.getAll(admin.ref, profile, ref)
    if (current.get('lease') !== lease) return
    const phone = user.get('paymentPhoneV1')
    if (!role.exists || !eligible(phone, job.created) || job.sent.includes(phone.device)) continue
    const daily = job.kind === 'daily'
    if (daily && !(phone.dailySince?.toMillis?.() < job.created)) continue
    const ttl = Math.max(1, Math.floor(((daily ? digestLifetime : maxAge) - (now - job.created)) / 1000))
    try {
      await send(message(phone, ref.id, ttl, daily ? job.metrics : undefined))
      job.sent.push(phone.device)
      await checkpoint({ sent: FieldValue.arrayUnion(phone.device) })
    } catch (error) {
      if (gone(error.code)) await forget(profile, phone)
      else retry = true
    }
  }
  await checkpoint(retry ? { due: now + Math.min(900_000, 5000 * 2 ** Math.min(8, job.attempts)) } : null)
  if (retry) console.warn('payment-push retry scheduled')
}

// A real test traverses the same FCM path. Only the requesting master's device is targeted.
export async function testDevice(db, uid, send = deliver, now = Date.now()) {
  const profile = db.collection('users').doc(uid)
  const role = db.collection('admins').doc(uid)
  const phone = await db.runTransaction(async tx => {
    const [admin, user] = await tx.getAll(role, profile)
    const p = user.get('paymentPhoneV1')
    if (!admin.exists || !eligible(p, now) || !validId(p.request) ||
        !p.requestedAt?.toMillis || Math.abs(now - p.requestedAt.toMillis()) > 120_000) return
    tx.update(profile, { 'paymentPhoneV1.request': FieldValue.delete() })
    return p
  })
  if (!phone) return
  try { await send(message(phone, 'test-' + phone.request, 120)) }
  catch (error) {
    if (gone(error.code)) await forget(profile, phone)
    else console.warn('payment-push test failed')
  }
}

// Start once with the seller process. The snapshot wakes it immediately. The timer only
// handles delayed retries and recovers a lease after a process restart.
export function startPaymentPush(db, send = deliver, onFailure = () => {
  console.error('payment-push listener stopped')
  process.exitCode = 1
}) {
  const stopDigest = scheduleDigest(db)
  const watchers = new Map()
  const timers = new Map()
  const later = (ref, due) => {
    clearTimeout(timers.get(ref.id))
    timers.set(ref.id, setTimeout(() => {
      timers.delete(ref.id)
      flushOne(ref, send).catch(() => {
        console.warn('payment-push queue unavailable')
        if (!stopped && !timers.has(ref.id)) later(ref, Date.now() + 95_000)
      })
    }, Math.max(0, due - Date.now())))
  }
  let stopped = false
  const offJobs = db.collection(queue).onSnapshot(snapshot => {
    for (const change of snapshot.docChanges()) {
      const { doc } = change
      clearTimeout(timers.get(doc.id))
      timers.delete(doc.id)
      if (change.type !== 'removed') later(doc.ref, doc.get('due'))
    }
  }, onFailure)
  const offRoles = db.collection('admins').onSnapshot(snapshot => {
    for (const change of snapshot.docChanges()) {
      const uid = change.doc.id
      watchers.get(uid)?.()
      watchers.delete(uid)
      if (change.type === 'removed') continue
      watchers.set(uid, db.collection('users').doc(uid).onSnapshot(user => {
        if (user.get('paymentPhoneV1.request'))
          testDevice(db, uid, send).catch(() => console.warn('payment-push test unavailable'))
      }, onFailure))
    }
  }, onFailure)
  return () => {
    stopped = true
    stopDigest()
    offJobs()
    offRoles()
    for (const stop of watchers.values()) stop()
    for (const timer of timers.values()) clearTimeout(timer)
  }
}
