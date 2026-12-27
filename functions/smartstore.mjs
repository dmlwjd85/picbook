import { enqueuePayment } from './paymentPush.mjs'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { assert, Problem } from './commerce.mjs'

const { plans, registerDays } = JSON.parse(
  readFileSync(new URL('./family-plans.json', import.meta.url), 'utf8'),
)
const day = 86400000
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const digits = (value) => typeof value === 'string' && /^[1-9]\d{4,23}$/.test(value)
const timeOf = (value) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(value)
  )
    return NaN
  const time = Date.parse(value)
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z')
  return Number.isFinite(+date) && date.toISOString().startsWith(value.slice(0, 10)) ? time : NaN
}

// This accepts only an authenticated seller server, never a browser or an unsigned Naver callback.
export function authenticate(raw, stamp, signature, secret, now) {
  assert(typeof secret === 'string' && Buffer.byteLength(secret) >= 32, 503)
  assert(Buffer.isBuffer(raw) && raw.length > 0 && raw.length <= 2048, 400)
  assert(
    typeof stamp === 'string' &&
      /^\d{10}$/.test(stamp) &&
      Math.abs(now - Number(stamp) * 1000) <= 300000,
    401,
  )
  assert(typeof signature === 'string' && /^[a-f0-9]{64}$/.test(signature), 401)
  const correct = createHmac('sha256', secret)
    .update(stamp + '.')
    .update(raw)
    .digest()
  assert(timingSafeEqual(correct, Buffer.from(signature, 'hex')), 401)
  try {
    return JSON.parse(raw.toString('utf8'))
  } catch {
    throw new Problem(400)
  }
}

export function validate(event, env, now) {
  assert(env.SMARTSTORE_ENABLED === 'yes', 503)
  const start = timeOf(env.SMARTSTORE_OPEN_AT)
  const ids = plans.map((p) => env['SMARTSTORE_PRODUCT_' + p.days])
  assert(Number.isFinite(start) && ids.every(digits) && new Set(ids).size === plans.length, 503)
  assert(
    event &&
      ['paid', 'cancelled'].includes(event.event) &&
      digits(event.productOrderId) &&
      event.productOrderId.length >= 10 &&
      event.quantity === 1,
    422,
  )
  const plan = plans[ids.indexOf(event.productId)]
  assert(plan, 422)
  const paid = timeOf(event.paymentDate)
  assert(paid >= start && paid <= now, 422)
  const amount = plan.amount
  assert(event.amount === amount, 422)
  return {
    event: event.event,
    productOrderId: event.productOrderId,
    productId: event.productId,
    days: plan.days,
    amount,
    paidAt: new Date(paid).toISOString(),
    // The period starts when the buyer registers the coupon. Payment time only
    // sets the last moment it may be registered.
    registerBy: new Date(paid + day * registerDays).toISOString(),
  }
}

export async function processOrder(db, event, env, now = Date.now()) {
  const { event: action, productOrderId, ...terms } = validate(event, env, now)
  const ref = db.collection('_smartOrders').doc(productOrderId)
  const createdAt = new Date(now).toISOString()
  const send = (id, duplicate) => ({
    status: 'issued',
    duplicate,
    code: 'NP-' + id.slice(2).match(/.{4}/g).join('-'),
    days: terms.days,
    paidAt: terms.paidAt,
    registerBy: terms.registerBy,
  })
  return db.runTransaction(async (tx) => {
    const order = (await tx.get(ref)).data()
    if (order) {
      assert(
        Object.entries(terms).every(([k, v]) => order[k] === v),
        409,
      )
      if (order.status === 'cancelled') return { status: 'cancelled' }
      if (order.status === 'expired') return { status: 'expired' }
      const code = db.collection('pass_keys').doc(order.key)
      const record = await tx.get(code)
      assert(
        record.exists && record.get('channel') === 'NP' && record.get('paidAt') === terms.paidAt,
        409,
      )
      if (action === 'cancelled') {
        // Only a verified seller cancellation sets this field. An operator
        // can revoke a coupon independently without refunding a purchase.
        tx.update(code, {
          storeCancelledAt: createdAt,
          ...(!record.get('revokedAt') ? {
            maxUses: 0,
            revokedAt: createdAt,
            redeemedAt: record.get('uses') ? record.updateTime.toDate().toISOString() : '',
          } : {}),
        })
        tx.update(ref, { status: 'cancelled', cancelledAt: createdAt })
        enqueuePayment(tx, db, 'cancelled', order.key, now)
        return { status: 'cancelled' }
      }
      if (record.get('revokedAt') || record.get('maxUses') !== 1) return { status: 'revoked' }
      if (record.get('uses') !== 0) return { status: 'used' }
      if (Date.parse(terms.registerBy) <= now) return { status: 'expired' }
      return send(order.key, true)
    }
    // Record an out-of-order refund before any delayed payment notification.
    if (action === 'cancelled' || Date.parse(terms.registerBy) <= now) {
      const status = action === 'cancelled' ? 'cancelled' : 'expired'
      tx.create(ref, { ...terms, status, createdAt })
      return { status }
    }
    const key = 'NP' + Array.from(randomBytes(16), (n) => alphabet[n % 32]).join('')
    tx.create(db.collection('pass_keys').doc(key), {
      channel: 'NP',
      category: 'voucher_' + key,
      createdAt,
      couponIndex: 'NP:' + createdAt,
      uses: 0,
      maxUses: 1,
      orderTail: productOrderId.slice(-4),
      days: terms.days,
      paidAt: terms.paidAt,
      validUntil: new Date(terms.registerBy),
      amount: terms.amount,
    })
    tx.create(ref, { ...terms, status: 'issued', key, createdAt })
    enqueuePayment(tx, db, 'paid', key, now)
    return send(key, false)
  })
}

export function smartstoreHandler(db, getSecret, env) {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store')
    try {
      assert(req.method === 'POST' && req.is('application/json'), 400)
      assert(env.SMARTSTORE_ENABLED === 'yes', 503)
      const now = Date.now()
      const event = authenticate(
        req.rawBody,
        req.get('x-bichum-timestamp'),
        req.get('x-bichum-signature'),
        getSecret(),
        now,
      )
      return res.json(await processOrder(db(), event, env, now))
    } catch (error) {
      // Do not log request data, the secret, order numbers or coupon numbers.
      return res.status(error instanceof Problem ? error.status : 503).json({ status: 'rejected' })
    }
  }
}
