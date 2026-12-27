import { onAuthStateChanged, type User } from 'firebase/auth'
import { doc, getDoc, onSnapshot, updateDoc, deleteField, runTransaction, type Firestore } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { clean, context, digest, safeEdit, validKey, type Edit, type Entries, type Token } from './context'
import { choicesFor } from '../school/recommend'

const shared=(db:Firestore)=>doc(db,'visual_dictionary_stories','bichum-classroom-v1')
const personal=(db:Firestore,u:User)=>doc(db,'users',u.uid)
const itemId=(key:string,e:Edit)=>digest(JSON.stringify([key,e.word,e.origin,e.definition]))
async function decode(key:string,e:Edit) {
  if(!safeEdit(key,e))return
  for(const option of choicesFor(e.word)){
    if(option.origin===e.origin && await digest(option.gloss||'')===e.definition)return option
  }
}
// Project ONLY the submitted map. The default client query would download entire profiles.
async function inbox(db:Firestore,user:User) {
  const project=db.app.options.projectId
  const base='projects/'+project+'/databases/(default)/documents'
  const endpoint=import.meta.env.VITE_FIREBASE_EMULATOR==='1'
    ? 'http://127.0.0.1:'+(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT||8080)
    : 'https://firestore.googleapis.com'
  const found=new Map<string,Edit[]>()
  let cursor=''
  for (;;) {
    const response=await fetch(endpoint+'/v1/'+base+':runQuery',{
      method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},
      body:JSON.stringify({structuredQuery:{
        from:[{collectionId:'users'}],select:{fields:[{fieldPath:'lessonEditsV1'}]},
        where:{fieldFilter:{field:{fieldPath:'lessonInboxV1'},op:'EQUAL',value:{booleanValue:true}}},
        orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:50,
        ...(cursor?{startAt:{values:[{referenceValue:cursor}],before:false}}:{})
      }})
    })
    if(!response.ok)throw Error('Review unavailable')
    const rows=await response.json()
    let n=0
    for (const {document:d} of rows) {
      if(!d) continue
      cursor=d.name
      n++
      const edits=d.fields?.lessonEditsV1?.mapValue?.fields||{}
      for(const key of Object.keys(edits)){
        const obj=edits[key]?.mapValue?.fields
        if(!obj)continue
        const e={word:obj.word?.stringValue,origin:obj.origin?.stringValue,definition:obj.definition?.stringValue,clue:obj.clue?.stringValue}
        if(!safeEdit(key,e))continue
        const list=found.get(key)||[]
        if(!list.some(v=>v.origin===e.origin && v.definition===e.definition))list.push(e)
        found.set(key,list)
      }
    }
    if(n<50)return found
  }
}

export function classroomCloud() {
  const auth=getPicbookAuth()
  let db:Firestore|null=null,user:User|null=null,admin=false,ready=false
  let own:Entries={},approved:Entries={},closed:Record<string,boolean>={}
  let unsubscribe=()=>{},revision=0,disposed=false,stopAuth=()=>{},stopShared=()=>{}
  const current=()=>user && auth?.currentUser?.uid===user.uid && db && ready
  return {
    watch(change:()=>void,status:(label:string,member:boolean,moderator:boolean)=>void){
      if(!auth){status('이 수업에서만 적용',false,false);return}
      const show=()=>status(user && ready?'계정 연결됨':user?'계정 확인 중':'로그인 전 · 이 수업에서만 적용',!!current(),admin)
      const fail=()=>status('연결 확인 필요 · 지금은 이 수업에서만 적용',false,false)
      getPicbookFirestore().then(store=>{
        if(!store||disposed)return
        db=store
        stopShared=onSnapshot(shared(store),s=>{approved=s.get('entries')||{};change()},()=>status('검수본 연결 실패',!!current(),admin))
        stopAuth=onAuthStateChanged(auth,u=>{
          const seq=++revision
          unsubscribe()
          user=u;admin=ready=false;own={};closed={}
          show();change()
          if(!u||u.isAnonymous)return
          getDoc(doc(store,'admins',u.uid)).then(s=>{if(seq===revision){admin=s.exists();show()}}).catch(()=>{})
          unsubscribe=onSnapshot(personal(store,u),s=>{
            if(seq!==revision)return
            ready=s.exists()
            own=s.get('lessonEditsV1')||{}
            closed=s.get('lessonReviewedV1')||{}
            if(ready)show();else fail()
            change()
          },()=>{if(seq===revision){ready=false;own={};fail();change()}})
        })
      }).catch(fail)
    },
    stop(){disposed=true;revision++;stopAuth();stopShared();unsubscribe()},
    async resolve(text:string,hit:Token){
      if(!Object.keys(own).length&&!Object.keys(approved).length)return
      const {key}=await context(text,hit)
      const seq=revision
      for(const [label,e] of [['내가 고친 뜻',own[key]],['검수된 뜻',approved[key]]] as const){
        if(e?.word!==hit.word)continue
        const option=await decode(key,e)
        if(option && seq===revision)return {...option,label}
      }
    },
    async save(text:string,hit:Token,option?:{origin:string,gloss:string}){
      const u=user
      if(!db||!u||!current())throw Error('No account')
      const {key,clue}=await context(text,hit)
      const e=option?{word:hit.word,origin:option.origin,definition:await digest(option.gloss||''),clue}:null
      if(e && !await decode(key,e))throw Error('Invalid sense')
      if(u!==user||!current())throw Error('Account changed')
      // One field-level write. The review inbox sees the exact same choice, never a partial pair.
      await updateDoc(personal(db,u),{['lessonEditsV1.'+key]:e||deleteField(),lessonInboxV1:true})
    },
    async review(){
      if(!db||!admin||!user||!current())throw Error('Not moderator')
      const u=user
      const result=[]
      for(const [key,list] of await inbox(db,u)){
        for(const e of list){
          const id=await itemId(key,e)
          if(closed[id] || approved[key] && await itemId(key,approved[key])===id)continue
          const option=await decode(key,e)
          if(option)result.push({key,e,gloss:option.gloss,published:false})
        }
      }
      for(const [key,e] of Object.entries(approved)){
        const option=await decode(key,e)
        if(option)result.push({key,e,gloss:option.gloss,published:true})
      }
      if(u!==user||!admin)throw Error('Account changed')
      return result
    },
    async decide(key:string,e:Edit,action:'approve'|'reject'|'withdraw'){
      const u=user
      if(!db||!admin||!u||!current()||!validKey(key)||!await decode(key,e))throw Error('Invalid review')
      const ref=shared(db),me=personal(db,u),id=await itemId(key,e)
      const expected=approved[key]?.definition
      await runTransaction(db,async tx=>{
        const now=(await tx.get(ref)).get('entries')?.[key]
        if(!admin||u!==user||now?.definition!==expected)throw Error('Review changed')
        if(action==='withdraw' && (!now||await itemId(key,now)!==id))throw Error('Stale')
        if(action!=='reject')tx.set(ref,{entries:{[key]:action==='approve'?clean(e):deleteField()}},{merge:true})
        tx.update(me,{['lessonReviewedV1.'+id]:true})
      })
    }
  }
}
