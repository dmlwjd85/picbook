// Runs with the seller server's Admin SDK, never with credentials from a browser.
import { randomUUID, createHash } from 'node:crypto'
import { assert, Problem } from './commerce.mjs'
import { applyCors } from './cors.mjs'

const windowMs = 5 * 60_000
const validUid = uid => typeof uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(uid)
const expired = '대상이나 확인 정보가 바뀌었어요. 처음부터 다시 확인해 주세요.'
const protectedRole = '마스터 계정은 삭제할 수 없어요.'
const busy = '결제가 진행 중이에요. 결제 상태를 확인한 다음 다시 시도해 주세요.'
const locked = '주문 서버 연결 전에는 탈퇴와 회원 삭제를 할 수 없어요.'
const seal = (db, uid) => db.collection('_accountClosures').doc(uid)
const preview = (db, uid) => db.collection('_closurePreviews').doc(uid)

function describe(profile, passes) {
  const kids = Object.entries(profile.wordverseV1 || {}).filter(([key]) => /^[a-f0-9]{32}$/.test(key))
    .map(([id, k]) => [id, k?.name, k?.createdAt]).sort()
  const login = profile.loginId
  assert(typeof login === 'string' && /^(?:[a-z0-9]{4,16}|g-[a-f0-9]{12})$/.test(login), 409, expired)
  // Reconfirm changed children or passes, but don't invalidate a preview for a heartbeat.
  const snapshot = [login, profile.createdAt, profile.nickname, kids,
    passes.docs.map(p => [p.id, p.updateTime.toMillis()])]
  const fingerprint = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')
  return { login, children:kids.length, passes:passes.size, fingerprint }
}

// Caller identity comes exclusively from a verified, revocation-checked ID token.
async function reserve(db, actor, action, body) {
  const { uid } = actor
  const { target, mode } = body
  assert(validUid(uid) && validUid(target) && uid === body.actor, 403, expired)
  assert((mode === 'self' && target === uid) || (mode === 'master' && target !== uid), 403)
  const family = db.collection('users').doc(target)
  const role = id => db.collection('admins').doc(id)
  return db.runTransaction(async tx => {
    if (mode === 'master') assert((await tx.get(role(uid))).exists, 403, '마스터 권한이 필요해요.')
    const [admin, closure, member, payment] = await tx.getAll(role(target), seal(db,target), family,
      db.collection('_checkoutLocks').doc(target))
    assert(!admin.exists, 403, protectedRole)
    assert(!closure.exists && member.exists, 409, expired)
    let stale
    if (payment.exists) {
      const id = payment.get('id')
      assert(typeof id === 'string' && /^pb_[a-f0-9]{32}$/.test(id), 409, busy)
      const order = await tx.get(db.collection('_checkout').doc(id))
      assert(order.get('uid') === target && order.get('status') === 'ready' &&
        order.get('created') + 15 * 60000 <= Date.now(), 409, busy)
      stale = order
    }
    const {fingerprint, ...info} = describe(member.data(), await tx.get(family.collection('passes').select()))
    const challenge = preview(db,uid)
    const now = Date.now()
    if (action === 'preview') {
      const nonce = randomUUID()
      assert(Number.isSafeInteger(actor.auth_time), 401)
      tx.set(challenge, {nonce, target, mode, fingerprint, priorAuth:actor.auth_time, issued:now, expiresAt:new Date(now + windowMs)})
      return { ...info, nonce, target, mode }
    }
    const last = (await tx.get(challenge)).data()
    assert(last && last.nonce === body.nonce && last.target === target && last.mode === mode &&
      last.fingerprint === fingerprint && now >= last.issued && now - last.issued < windowMs, 409, expired)
    assert(body.confirm === info.login && body.understood === true, 400, '아이디와 삭제 범위를 확인해 주세요.')
    // A refresh of the very same sign-in cannot satisfy this challenge.
    assert(Number.isSafeInteger(actor.auth_time) && actor.auth_time > last.priorAuth && actor.auth_time >= Math.floor(last.issued / 1000) &&
      actor.auth_time * 1000 <= now + 5000 && now - actor.auth_time * 1000 <= windowMs,
      401, '본인 확인이 만료됐어요. 다시 로그인해 주세요.')
    if (stale) {
      tx.update(stale.ref, {status:'expired'})
      tx.update(family.collection('orders').doc(stale.id), {status:'expired'})
      tx.delete(payment.ref)
    }
    // This is the point of no return. A durable, private job precedes any deletion.
    tx.create(seal(db,target), {state:'pending', mode, requestedAt:new Date(now),
      ...(mode === 'master' ? {operator:uid} : {})})
    tx.delete(challenge)
    if (target !== uid) tx.delete(preview(db,target))
    return null
  })
}

async function authStep(operation) {
  try { await operation() } catch (error) {
    if (error?.code !== 'auth/user-not-found') throw error
  }
}
async function clearRows(db, collection) {
  for (;;) {
    const rows = await collection.select().limit(350).get()
    if (rows.empty) return
    const batch = db.batch()
    for (const row of rows.docs) batch.delete(row.ref)
    await batch.commit()
  }
}
// A sealed account can't publish or vote. Keep each cleanup atomic across
// retries and never trust a slot alone to identify another family's post.
async function clearGallery(db, family) {
  for (const name of ['spaceSlotsV1', 'spaceHeartsV1']) {
    for (;;) {
      const page = await family.collection(name).limit(40).get()
      if (page.empty) break
      for (const row of page.docs) await db.runTransaction(async tx => {
        const entry = await tx.get(row.ref)
        if (!entry.exists) return
        const slot = name === 'spaceSlotsV1'
        const id = slot ? entry.get('ride') : entry.id
        if (/^[A-Za-z0-9]{20}$/.test(id)) {
          const ride = db.collection('spaceRidesV1').doc(id)
          if (slot) {
            const author = await tx.get(db.collection('spaceAuthorsV1').doc(id))
            if (author.get('uid') === family.id) {
              tx.delete(ride)
              tx.set(author.ref, {retired:true})
            }
          } else {
            const count = (await tx.get(ride)).get('likes')
            if (Number.isSafeInteger(count) && count > 0) tx.update(ride, {likes:count-1})
          }
        }
        tx.delete(row.ref)
      })
    }
  }
}

async function releaseSeat(db, target) {
  await db.runTransaction(async tx => {
    const student = await tx.get(db.collection('school_members').doc(target))
    if (!student.exists) return
    const code = student.get('code')
    if (typeof code === 'string' && /^[A-Z0-9]{12}$/.test(code)) {
      const room = await tx.get(db.collection('school_classes').doc(code))
      const used = room.get('used')
      if (Number.isSafeInteger(used) && used > 0) tx.update(room.ref, {used:used-1})
    }
    tx.delete(student.ref)
  })
}

// Idempotent. Only already-confirmed jobs can be resumed by the private worker.
export async function finishClosure(db, auth, target) {
  assert(validUid(target), 400)
  const job = seal(db,target)
  const [request, admin] = await db.getAll(job, db.collection('admins').doc(target))
  assert(!admin.exists, 403, protectedRole)
  if (request.get('state') !== 'pending') return false
  await authStep(() => auth.updateUser(target, {disabled:true}))
  await authStep(() => auth.revokeRefreshTokens(target))
  const family = db.collection('users').doc(target)
  await releaseSeat(db,target)
  await clearGallery(db,family)
  await clearRows(db, family.collection('jamDiaryV1'))
  await clearRows(db, family.collection('records'))
  await clearRows(db, family.collection('passes'))
  // Ranking parents are often missing. listDocuments includes these parent paths.
  const books = await db.collection('rankings').listDocuments()
  for (let i = 0; i < books.length; i += 250) {
    const batch = db.batch()
    const refs = books.slice(i,i+250).map(book => book.collection('entries').doc(target))
    const entries = await db.getAll(...refs, {fieldMask:['uid']})
    for (const row of entries) if (row.exists) batch.delete(row.ref)
    if (entries.some(r => r.exists)) await batch.commit()
  }
  // Keep legally retained order/settlement records for refunds. No user access
  // to the order subcollection survives the seal and removal of the parent.
  await authStep(() => auth.deleteUser(target))
  const batch = db.batch()
  batch.delete(family)
  batch.set(job, {state:'done', finishedAt:new Date(), expiresAt:new Date(Date.now()+2*3600000)}, {merge:true})
  await batch.commit()
  return true
}

export function closureHandler({db, auth, env}) {
  return async (req,res) => {
    res.set('Cache-Control','private, no-store')
    try {
      assert(['https://bichum.net','https://www.bichum.net'].includes(req.get('origin')) && applyCors(req,res), 403)
      if (req.method === 'OPTIONS') return res.status(204).send('')
      assert(env.ACCOUNT_CLOSURE_ENABLED === 'rules-v1', 503, locked)
      const action = /^\/accounts\/(preview|confirm)$/.exec(req.path)?.[1]
      assert(action && req.method === 'POST' && req.is('application/json') &&
        req.body && (req.rawBody?.length ?? Buffer.byteLength(JSON.stringify(req.body))) <= 2048, 400)
      const token = /^Bearer (\S+)$/.exec(req.get('authorization') || '')?.[1]
      const actor = token && await auth().verifyIdToken(token, true).catch(() => null)
      assert(actor && ['password','google.com'].includes(actor.firebase?.sign_in_provider), 401, '다시 로그인해 주세요.')
      const result = await reserve(db(),actor,action,req.body)
      if (result) return res.json(result)
      try {
        await finishClosure(db(),auth(),req.body.target)
        return res.json({state:'done'})
      } catch {
        // The retry worker only reads pending jobs, never a target from a public request.
        console.error('account-closure: pending, check the seller worker')
        return res.status(202).json({state:'pending'})
      }
    } catch (error) {
      const expected = error instanceof Problem
      return res.status(expected ? error.status : 503).json({message:expected ? error.message :
        '요청 상태를 확인하지 못했어요. 연결을 확인해 주세요.'})
    }
  }
}

// Spark has no managed Firestore TTL. Only touch the two private collections.
// A simultaneous new preview wins over a stale cleanup snapshot.
export async function expireClosures(db, now = new Date()) {
  for (const name of ['_closurePreviews','_accountClosures']) {
    const expired = await db.collection(name).where('expiresAt','<=',now).limit(200).get()
    const batch = db.batch()
    let count = 0
    for (const row of expired.docs) {
      if (name === '_accountClosures' && row.get('state') !== 'done') continue
      batch.delete(row.ref, {lastUpdateTime:row.updateTime})
      count++
    }
    if (count) await batch.commit()
  }
}

// Run alongside the persistent seller listener. A timeout midway through a
// large family is recoverable even when its sign-in is already disabled.
export function startClosureRetries(db, auth, env) {
  if (env.ACCOUNT_CLOSURE_ENABLED !== 'rules-v1') return () => {}
  let running = false
  const check = async () => {
    if (running) return
    running = true
    try {
      const jobs = await db.collection('_accountClosures').where('state','==','pending').get()
      for (const job of jobs.docs) {
        if (Date.now() - job.get('requestedAt').toMillis() < 120000) continue
        try { await finishClosure(db,auth,job.id) }
        catch { console.error('account-closure: retry failed, check permissions and pending jobs') }
      }
      await expireClosures(db)
    } catch { console.error('account-closure: retry or expiry scan unavailable') }
    finally { running = false }
  }
  const timer = setInterval(check, 5*60000)
  void check()
  return () => clearInterval(timer)
}
