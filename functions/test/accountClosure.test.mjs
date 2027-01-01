import test from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { randomUUID } from 'node:crypto'
import { closureHandler, expireClosures, finishClosure } from '../accountClosure.mjs'

const host = '127.0.0.1:9099'
const skip = process.env.FIREBASE_AUTH_EMULATOR_HOST !== host ||
  process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8790'
const email = id => id + '@picbook.example.com'
const password = 'local-test-only'
const enabled = {ACCOUNT_CLOSURE_ENABLED:'rules-v1'}
const api = (handler, action, token, body, origin='https://bichum.net') => {
  const headers = {origin,authorization:'Bearer ' + token}
  const req = {method:'POST', is:t => t === 'application/json', get:k => headers[k], path:'/accounts/'+action, body}
  const res = {code:200, set(){}, status(code){ this.code = code; return this },
    json(value){return {code:this.code, ...value}}}
  return handler(req,res)
}
test('locked seller server never reads credentials or Firestore, and refuses other origins', async () => {
  const fail = () => assert.fail('disabled access')
  const service = closureHandler({db:fail, auth:fail, env:{}})
  assert.equal((await api(service,'preview','',{})).code,503)
  assert.equal((await api(service,'confirm','',{},'https://example.com')).code,403)
})

async function family(t) {
  const app = initializeApp({projectId:'demo-wordverse'}, randomUUID())
  t.after(() => deleteApp(app))
  const db = getFirestore(app), auth = getAuth(app)
  const service = closureHandler({db:()=>db, auth:()=>auth, env:enabled})
  async function make(master=false) {
    const login = 'u'+randomUUID().slice(0,8)
    const {uid} = await auth.createUser({email:email(login),password})
    const ref = db.doc('users/'+uid)
    await ref.set({loginId:login, nickname:'테스트', createdAt:'2026-12-28', wordverseV1:{
      ['a'.repeat(32)]:{name:'첫째',createdAt:3},['b'.repeat(32)]:{name:'둘째',createdAt:4}},
      playgroundByChildV1:{keep:'test'}})
    if (master) await db.doc('admins/'+uid).set({role:'test'})
    return {uid,login,ref}
  }
  async function loginAs(user) {
    const response = await fetch('http://'+host+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:email(user.login),password,returnSecureToken:true})})
    return (await response.json()).idToken
  }
  const request = (actor,target,mode='self') => ({actor:actor.uid,target:target.uid,mode})
  const confirm = async (who,body,nonce,id,handler=service) => {
    // Firebase records sign-in times to the second.
    await new Promise(resolve => setTimeout(resolve,1100 - Date.now()%1000))
    return api(handler,'confirm',await loginAs(who),{...body,nonce,confirm:id,understood:true})
  }
  return {db,auth,make,loginAs,request,confirm,service}
}
test('withdrawal erases both children, ranks and passes, releases one seat and preserves invoices', {skip},async t => {
  const {db,auth,make,loginAs,request,confirm,service} = await family(t)
  const me=await make(), sibling=await make()
  const room=db.doc('school_classes/'+randomUUID().replaceAll('-','').slice(0,12).toUpperCase())
  const rank=db.collection('rankings').doc().collection('entries')
  const list=[me.ref.collection('passes').doc('invite'),me.ref.collection('records').doc('test'),
    me.ref.collection('jamDiaryV1').doc('2026-11-10'),me.ref.collection('jamDiaryV1').doc('2026-11-10~1'),
    db.doc('school_members/'+me.uid),rank.doc(me.uid)]
  await room.set({used:2})
  for (const doc of list) await doc.set({uid:me.uid,code:room.id})
  const mine=db.collection('spaceRidesV1').doc(), other=db.collection('spaceRidesV1').doc()
  const author=db.collection('spaceAuthorsV1').doc(mine.id)
  const slot=me.ref.collection('spaceSlotsV1').doc('a'.repeat(32)+'0')
  const heart=me.ref.collection('spaceHeartsV1').doc(other.id)
  await mine.set({likes:3})
  await author.set({uid:me.uid,child:'a'.repeat(32),slot:'0'})
  await other.set({likes:2})
  await slot.set({ride:mine.id})
  await heart.set({at:new Date()})
  list.push(mine,slot,heart)
  const invoice=me.ref.collection('orders').doc('order')
  await invoice.set({amount:5900})
  await rank.doc(sibling.uid).set({uid:sibling.uid})
  const body=request(me,me)
  const originalToken=await loginAs(me)
  const before=await api(service,'preview',originalToken,body)
  assert.equal(before.code,200)
  const replay=await api(service,'confirm',originalToken,{...body,nonce:before.nonce,confirm:me.login,understood:true})
  assert.equal(replay.code,401)
  assert.equal(before.children,2)
  assert.equal(before.passes,1)
  assert.equal((await confirm(me,body,before.nonce,'wrong')).code,400)
  assert.equal((await me.ref.get()).exists,true)
  const result=await confirm(me,body,before.nonce,me.login)
  assert.equal(result.state,'done')
  assert.equal((await room.get()).get('used'),1)
  for (const ref of [me.ref,...list]) assert.equal((await ref.get()).exists,false,ref.path)
  for (const ref of [sibling.ref,invoice,rank.doc(sibling.uid)]) assert.equal((await ref.get()).exists,true,ref.path)
  assert.equal((await other.get()).get('likes'),1)
  assert.deepEqual((await author.get()).data(),{retired:true})
  assert.equal(await loginAs(me),undefined)
  assert.equal(await finishClosure(db,auth,me.uid),false)
  assert.equal((await room.get()).get('used'),1)
})
test('master can only delete the verified target, authority and family are rechecked at commit', {skip},async t => {
  const {db,make,loginAs,request,confirm,service}=await family(t)
  const boss=await make(true), otherBoss=await make(true), me=await make(), other=await make()
  const body=request(boss,me,'master')
  const look=async (user,b)=>api(service,'preview',await loginAs(user),b)
  for(const [u,b] of [[other,body],[me,request(me,other,'master')],[me,request(me,other)],
    [boss,request(boss,boss)],[boss,request(boss,boss,'master')],[boss,request(boss,otherBoss,'master')]])
    assert.equal((await look(u,b)).code,403)
  const role=db.doc('admins/'+boss.uid)
  const first=await look(boss,body)
  assert.equal((await confirm(boss,request(boss,other,'master'),first.nonce,other.login)).code,409)
  await role.delete()
  assert.equal((await confirm(boss,body,first.nonce,me.login)).code,403)
  await role.set({role:'test'})
  await me.ref.update({nickname:'바뀜'})
  assert.equal((await confirm(boss,body,first.nonce,me.login)).code,409)
  const second=await look(boss,body)
  await db.doc('admins/'+me.uid).set({role:'test'})
  assert.equal((await confirm(boss,body,second.nonce,me.login)).code,403)
  await db.doc('admins/'+me.uid).delete()
  const third=await look(boss,body)
  const attempts=await Promise.all([1,2].map(()=>confirm(boss,body,third.nonce,me.login)))
  assert.deepEqual(attempts.map(r=>r.code).sort(),[200,409])
  assert.equal((await me.ref.get()).exists,false)
  for(const ref of [boss.ref,other.ref,otherBoss.ref]) assert.equal((await ref.get()).exists,true)
})
test('payment hold and stale preview block deletion, only committed failures can resume', {skip},async t => {
  const {db,auth,make,loginAs,request,confirm,service}=await family(t)
  const me=await make(), lock=db.doc('_checkoutLocks/'+me.uid)
  const body=request(me,me)
  const look=async ()=>api(service,'preview',await loginAs(me),body)
  await lock.set({id:'pb_'+randomUUID().replaceAll('-','')})
  assert.equal((await look()).code,409)
  await lock.delete()
  const old=await look()
  await db.doc('_closurePreviews/'+me.uid).update({issued:Date.now()-310000})
  assert.equal((await confirm(me,body,old.nonce,me.login)).code,409)
  assert.equal(await finishClosure(db,auth,me.uid),false)
  assert.equal((await me.ref.get()).exists,true)
  const fresh=await look()
  const faulty=closureHandler({db:()=>db,auth:()=>({verifyIdToken:auth.verifyIdToken.bind(auth),
    updateUser:auth.updateUser.bind(auth),revokeRefreshTokens:async()=>{throw Error('interrupted')}}),env:enabled})
  assert.equal((await confirm(me,body,fresh.nonce,me.login,faulty)).state,'pending')
  assert.equal((await auth.getUser(me.uid)).disabled,true)
  assert.equal(await finishClosure(db,auth,me.uid),true)
  assert.equal((await me.ref.get()).exists,false)
})

test('seller sweep expires only old challenges and completed seals, never pending work or live sessions', {skip}, async t => {
  const {db}=await family(t)
  const expired = new Date(Date.now() - 10000), future = new Date(Date.now() + 7200000)
  const challenge=db.collection('_closurePreviews').doc()
  const current=db.collection('_closurePreviews').doc()
  const done=db.collection('_accountClosures').doc()
  const recent=db.collection('_accountClosures').doc()
  const pending=db.collection('_accountClosures').doc()
  await challenge.set({expiresAt:expired})
  await current.set({expiresAt:future})
  await done.set({state:'done',expiresAt:expired})
  await recent.set({state:'done',expiresAt:future})
  await pending.set({state:'pending'})
  await expireClosures(db)
  assert.deepEqual((await db.getAll(challenge,current,done,recent,pending)).map(x=>x.exists),[false,true,false,true,true])
})
