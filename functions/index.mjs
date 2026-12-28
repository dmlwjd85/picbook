import { applyCors } from './cors.mjs'
import { closureHandler } from './accountClosure.mjs'
import { smartstoreHandler } from './smartstore.mjs'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { onRequest } from 'firebase-functions/v2/https'
import { defineSecret } from 'firebase-functions/params'
import { createStore, config, Problem, toss, assert } from './commerce.mjs'
initializeApp()
const key = defineSecret('TOSS_SECRET_KEY')
export const commerce = onRequest(
  {
    region: 'asia-northeast3',
    maxInstances: 5,
    timeoutSeconds: 60,
    secrets: [key],
    invoker: 'public',
  },
  async (req, res) => {
    res.set('Cache-Control', 'private, no-store')
    applyCors(req, res)
    if (req.method === 'OPTIONS') return res.status(204).send('')
    try {
      const action = req.path.replace(/^\/api\/commerce\//, '')
      const settings = config(process.env, key.value())
      const store = createStore(getFirestore(), settings, toss(key.value()))
      if (req.method === 'GET' && action === 'offer') {
        return res.json(settings)
      }
      assert(req.method === 'POST' && req.is('application/json') && req.rawBody.length < 120000, 400)
      if (action === 'webhook') {
        if (req.body?.eventType === 'PAYMENT_STATUS_CHANGED')
          await store.reconcile(req.body.data?.orderId)
        return res.json({ received: true })
      }
      const auth = req.get('authorization') || ''
      assert(auth.startsWith('Bearer '), 401, '다시 로그인해 주세요.')
      const user = await getAuth()
        .verifyIdToken(auth.slice(7), true)
        .catch(() => null)
      assert(user, 401, '로그인이 만료됐어요.')
      const body = req.body || {}
      if (action === 'order') {
        assert(body.consent === true, 400, '이용 조건을 확인해 주세요.')
        return res.json(await store.start(user.uid, body.amount))
      }
      if (action === 'confirm') return res.json(await store.confirm(user.uid, body))
      if (action === 'sync') return res.json(await store.reconcile(body.orderId, user.uid))
      throw new Problem(404, '경로를 찾을 수 없어요.')
    } catch (err) {
      const expected = err instanceof Problem
      if (!expected)
        console.error('commerce-error', err?.name, typeof err?.code === 'number' ? err.code : 'unknown')
      return res
        .status(expected ? err.status : 503)
        .json({
          message: expected
            ? err.message
            : '처리 결과를 확인하지 못했어요. 구매 내역을 다시 확인해 주세요.',
        })
    }
  },
)

const bridge = defineSecret('SMARTSTORE_BRIDGE_SECRET')
const order = smartstoreHandler(getFirestore, () => bridge.value(), process.env)
const accounts = closureHandler({db:getFirestore, auth:getAuth, env:process.env})
export const smartstoreCoupon = onRequest(
  {
    region: 'asia-northeast3',
    maxInstances: 3,
    timeoutSeconds: 30,
    invoker: 'public',
    secrets: [bridge],
  },
  (req, res) => req.path.startsWith('/accounts/') ? accounts(req, res) : order(req, res),
)
