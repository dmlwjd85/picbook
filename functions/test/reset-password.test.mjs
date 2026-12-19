import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { loginEmail, temporaryPassword, reset } from '../tools/reset-password.mjs'

test('reset tool builds the login address exactly like the app', () => {
  const source = readFileSync(new URL('../../src/lib/accountRules.ts', import.meta.url), 'utf8')
  const domain = source.match(/LOGIN_EMAIL_DOMAIN = '([^']+)'/)[1]
  assert.equal(loginEmail('  Kim1234 '), 'kim1234@' + domain)
})

test('temporary passwords are long, unambiguous and different each time', () => {
  const made = Array.from({ length: 200 }, temporaryPassword)
  for (const password of made) assert.match(password, /^[a-hjkmnp-z2-9]{12}$/)
  assert.equal(new Set(made).size, made.length)
})

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
const signIn = (loginId, password) =>
  fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: loginEmail(loginId), password, returnSecureToken: true }),
  }).then((res) => res.ok)

test(
  'dry run changes nothing; apply swaps the password; admins and strangers are refused',
  { skip: !authHost || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8790' },
  async (t) => {
    const app = initializeApp({ projectId: 'demo-wordverse' }, 'reset-test')
    t.after(() => deleteApp(app))
    const auth = getAuth(app)
    const db = getFirestore(app)
    const id = 'reset' + Date.now().toString(36).slice(-6)
    const boss = 'boss' + Date.now().toString(36).slice(-6)
    const member = await auth.createUser({ email: loginEmail(id), password: 'original-1' })
    const admin = await auth.createUser({ email: loginEmail(boss), password: 'original-2' })
    await db.doc('users/' + member.uid).set({
      loginId: id,
      wordverseV1: { ['a'.repeat(32)]: { name: '비밀이름' }, ['b'.repeat(32)]: { name: '둘째' }, junk: 'x' },
    })
    await db.doc('users/' + member.uid + '/passes/family30').set({ source: 'toss' })
    await db.doc('admins/' + admin.uid).set({ role: 'admin' })

    const seen = await reset({ auth, db, loginId: id.toUpperCase() })
    assert.equal(seen.uid, member.uid)
    assert.equal(seen.children, 2)
    assert.equal(seen.passes, 1)
    assert.equal(seen.password, '')
    assert.ok(!JSON.stringify(seen).includes('비밀이름'))
    assert.equal(await signIn(id, 'original-1'), true)

    const changed = await reset({ auth, db, loginId: id, apply: true })
    assert.match(changed.password, /^[a-hjkmnp-z2-9]{12}$/)
    assert.equal(await signIn(id, 'original-1'), false)
    assert.equal(await signIn(id, changed.password), true)
    assert.ok(Date.parse((await auth.getUser(member.uid)).tokensValidAfterTime) > 0)

    await assert.rejects(reset({ auth, db, loginId: boss, apply: true }), /관리자 계정/)
    assert.equal(await signIn(boss, 'original-2'), true)
    await assert.rejects(reset({ auth, db, loginId: 'nobody99', apply: true }), /회원이 없어요/)
    await assert.rejects(reset({ auth, db, loginId: 'a b', apply: true }), /아이디 형식/)
  },
)
