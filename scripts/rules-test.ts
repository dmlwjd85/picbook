// Firestore 규칙 시험 본문 — scripts/run-rules-test.mjs가 에뮬레이터 안에서 실행한다 (npm run test:rules)
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { where, query, orderBy, limit, Timestamp, Bytes, doc, getDoc, setDoc, updateDoc, getDocs, collection, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../src/lib/firebase'
import { createCloudUser, fetchCloudUser, pushCloudUser, fetchIsAdmin } from '../src/lib/accountCloudSync'
import { createPassKey, fetchPasses, listPassKeys, redeemPassKey, normalizePassKey } from '../src/lib/passes'
import { saveRecordToCloud, fetchRanking, fetchMyRecords } from '../src/lib/typingRecords'
import { publishBookEdit, fetchAllBookEdits } from '../src/lib/bookEditFirebase'
import { discover, syncCollection, type Discovery } from '../src/lib/discoveries'
import { loginIdToEmail } from '../src/lib/accountRules'
import { claimCoupon } from '../src/lib/familyCoupons'

let pass = 0, fail = 0
const ok = (name: string, cond: boolean) => {
  if (cond) pass += 1
  else fail += 1
  console.log(cond ? 'PASS' : 'FAIL', name)
}
const denied = async (name: string, p: Promise<unknown>) => {
  try { await p; ok(name + ' (should be denied)', false) } catch (e) { ok(name, (e as { code?: string }).code === 'permission-denied') }
}
const adminRest = (path: string, fields: Record<string, unknown>) =>
  fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8790'}/v1/projects/demo-picbook/databases/(default)/documents/${path}`, {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  }).then((r) => { if (!r.ok) throw new Error('rest ' + r.status) })

const auth = getPicbookAuth()!
const db = (await getPicbookFirestore())!
const now = new Date().toISOString()

// Visit telemetry is separate from study activity and contains no member ID.
const attribution = { source:'naver', medium:'search', landing:'wordverse' }
const traffic = collection(db, 'guestSourcesV1')
const origin = doc(traffic,'9'.repeat(32))
const arrival = { ...attribution, at:serverTimestamp() }
await setDoc(origin,arrival)
await denied('방문 중복 기록 금지', setDoc(origin,arrival))
await denied('비회원 유입 열람 금지', getDoc(origin))
await denied('비회원 유입 목록 금지', getDocs(traffic))
await denied('유입 경로 변조 금지', updateDoc(origin,{ source:'google' }))
await denied('방문 가입 표시 변조 금지',updateDoc(origin,{ joined:serverTimestamp() }))
await denied('기존 UID 형태 금지',setDoc(doc(traffic,'bad-id'),arrival))
for (const patch of [{ at:Timestamp.fromMillis(1000) },{ uid:'test' },{ admin:true },{ joined:serverTimestamp() },
  { landing:42 },{ source:'https://example.org/?q=secret' },{ medium:'z'.repeat(2048) },{ landing:'private' }]) {
  await denied('유입 유형·시각·추가 필드 검증',setDoc(doc(traffic,'7'.repeat(32)),{ ...arrival, ...patch }))
}
await denied('방문 시각 필수',setDoc(doc(traffic,'7'.repeat(32)),attribution))
await denied('방문 하위 경로 쓰기 금지',setDoc(doc(origin,'extra','doc'),arrival))

// Guest reporting is write-only to the visitor. The conversion must be in
// the same commit as a genuinely new family document.
const visit = doc(db,'guestStudyV1','b'.repeat(48))
const returning = doc(db,'guestStudyV1','c'.repeat(48))
const start = () => ({ firstAt:serverTimestamp(), seen:serverTimestamp(), day:0,done:0 })
await setDoc(visit,start())
await setDoc(returning,start())
await denied('비회원 통계 단건 열람 거부', getDoc(visit))
await denied('비회원 통계 목록 거부', getDocs(collection(db,'guestStudyV1')))
await denied('이름·원문 추가 거부', setDoc(doc(db,'guestStudyV1','d'.repeat(48)),{...start(),name:'test'}))
await denied('잘못된 식별자 거부', setDoc(doc(db,'guestStudyV1','x'),start()))
await denied('잘못된 완료 일차 거부', updateDoc(visit,{seen:serverTimestamp(),day:1,done:2}))
await denied('유료 일차 기록 거부', updateDoc(visit,{seen:serverTimestamp(),day:100}))
await updateDoc(visit,{seen:serverTimestamp(),day:1,done:0})
await updateDoc(visit,{seen:serverTimestamp(),day:1,done:1})
await denied('진도 역행 거부', updateDoc(visit,{seen:serverTimestamp(),day:0,done:0}))
await denied('비회원은 가입으로 표시할 수 없음', updateDoc(visit,{outcome:'signup', ended:serverTimestamp()}))

// --- 회원 A 가입
const a = (await createUserWithEmailAndPassword(auth, loginIdToEmail('alice01'), 'password1')).user
await denied('회원 유입 통계 차단',getDocs(traffic))
await denied('회원 가입 표시만 조작 금지',updateDoc(origin,{ joined:serverTimestamp() }))
await denied('회원의 타 경로 갱신 금지',updateDoc(origin,{ ...arrival, source:'google', joined:serverTimestamp() }))
const diary = collection(db,'users',a.uid,'jamDiaryV1')
const page = doc(diary,'2026-11-10')
const entry = {v:1, parts:1, at:serverTimestamp(), body:Bytes.fromUint8Array(new Uint8Array([1,2]))}
await denied('가입 전 수첩 만들기 거부',setDoc(page,entry))
await createCloudUser(a.uid, { loginId: 'alice01', nickname: '앨리스', createdAt: now })
ok('회원 문서 생성·조회', (await fetchCloudUser(a.uid))?.nickname === '앨리스')
await setDoc(page,entry)
await setDoc(page,{...entry,v:2})
ok('본인 수첩 읽기와 목록 조회',(await getDoc(page)).get('v')===2 && (await getDocs(diary)).size===1)
const chunk = doc(diary,'book:2027:ruled:1~1')
await setDoc(chunk,{...entry,v:5,parts:2})
await deleteDoc(chunk)
await denied('잘못된 쪽 이름 거부',setDoc(doc(diary,'other'),entry))
await denied('가짜 소유자 거부',setDoc(doc(diary,'book:2027:ruled:1'),{...entry,ownerId:'other'}))
await denied('본체 삭제 거부',deleteDoc(page))
await denied('문서 버전 건너뛰기 거부',setDoc(page,{...entry,v:5}))
await denied('문서 버전 재사용 거부',setDoc(page,{...entry,v:2}))
for(const [label,patch] of Object.entries({
  크기:{body:Bytes.fromUint8Array(new Uint8Array(524289))}, 자료형:{body:'bad'}, 임의시각:{at:new Date(0)},
  필수항목:{body:null}, 분할수:{parts:13}, 추가필드:{extra:1}, 소유권:{ownerId:a.uid}, 관리자:{isAdmin:true}
})) await denied('수첩 수정 거부 '+label,setDoc(page,{...entry,v:3,...patch}))
await denied('수첩 본문 누락 거부',setDoc(page,{v:3,at:serverTimestamp(),parts:1}))
const rare: Discovery = { key: '구句', ch: '구', meaning: '글귀', grade: 10, word: '고구려', at: Date.now() }
ok('첫 발견만 알림', (await discover(a.uid, [rare])).length === 1)
ok('반복 발견 제외', (await discover(a.uid, [rare])).length === 0)
ok('서재 동기화 저장', await pushCloudUser(a.uid, { unlockedIds: ['x'], timelines: {}, sceneEditsByBook: {} }))
ok('회원 문서에 첫 발견 저장', (await getDoc(doc(db, 'users', a.uid))).get('malbitDiscoveries')?.[rare.key]?.at === rare.at)
await denied('아이디 변경 거부', updateDoc(doc(db, 'users', a.uid), { loginId: 'hacker' }))
ok('일반 회원은 관리자 아님', (await fetchIsAdmin(a.uid)) === false)
await denied('이용권 직접 생성 거부', setDoc(doc(db, 'users', a.uid, 'passes', 'proverb'), { category: 'proverb', source: 'key', key: 'NOPE', grantedAt: now }))
await denied('이용권 직접 생성 거부(결제 위장)', setDoc(doc(db, 'users', a.uid, 'passes', 'all'), { category: 'all', source: 'payment', grantedAt: now }))
await denied('관리자 문서 자가 등록 거부', setDoc(doc(db, 'admins', a.uid), { v: 1 }))
ok('일반 회원 코드 발급 실패', (await createPassKey('proverb', 1, '')) === null)
ok('일반 회원 코드 목록 못 봄', (await listPassKeys()).length === 0)
await denied('책 수정본 쓰기 거부', setDoc(doc(db, 'picbook_book_edits', 'elementary-proverbs'), { panels: {}, texts: { 0: 'x' } }))
ok('일반 회원 배포 실패', (await publishBookEdit('elementary-proverbs', { panels: {}, texts: { 0: 'x' }, updatedAt: '' })) === false)

await denied('회원 목록 조회 거부', getDocs(collection(db, 'users')))
await denied('가족 초대권 자가 발급 거부',setDoc(doc(db,'users',a.uid,'passes','familyGift'), {source:'gift',state:'active'}))
await denied('결제 내역 자가 생성 거부',setDoc(doc(db,'users',a.uid,'orders','test'),{status:'paid'}))
await denied('비공개 승인 정보 접근 거부',getDoc(doc(db,'_checkout','test')))
await adminRest('users/'+a.uid+'/orders/test',{status:{stringValue:'paid'}})
ok('본인 주문 읽기',(await getDoc(doc(db,'users',a.uid,'orders','test'))).exists())

await denied('회원의 비회원 집계 열람 거부', getDoc(visit))
await denied('회원의 신규 가입 위장 거부', updateDoc(visit,{outcome:'signup',ended:serverTimestamp()}))
await updateDoc(returning,{outcome:'login',ended:serverTimestamp()})
await denied('로그인 중복 집계 거부',updateDoc(returning,{outcome:'login',ended:serverTimestamp()}))

// Classroom edits remain private until an administrator publishes the minimal sense.
const boardRef=doc(db,'visual_dictionary_stories','bichum-classroom-v1')
const exampleEdit={word:'수도',origin:'水道',definition:'f'.repeat(64),clue:'수돗물'}
await updateDoc(doc(db,'users',a.uid),{lessonInboxV1:true,lessonEditsV1:{one:exampleEdit}})
await denied('일반 회원이 교정본을 직접 공개할 수 없음',setDoc(boardRef,{entries:{one:exampleEdit}}))
await denied('다른 계정의 수업 수정 거부',updateDoc(doc(db,'users','different-account'),{lessonEditsV1:{}}))
await signOut(auth)
await denied('로그아웃 후 개인 수정 읽기 거부',getDoc(doc(db,'users',a.uid)))
ok('검수 전에는 공개 기록 없음',!(await getDoc(boardRef)).exists())

await denied('비회원 수첩 목록 거부',getDocs(diary))
await denied('비회원 수첩 읽기 거부',getDoc(page))
// --- 관리자 B
await signOut(auth)
const b = (await createUserWithEmailAndPassword(auth, loginIdToEmail('teacher1'), 'password1')).user
await adminRest(`admins/${b.uid}`, { v: { integerValue: 1 } })
const signup = writeBatch(db)
signup.set(doc(db,'users',b.uid),{loginId:'teacher1',nickname:'선생님',createdAt:now,updatedAt:now,originV1:attribution})
signup.update(origin,{joined:serverTimestamp()})
signup.update(visit,{outcome:'signup',ended:serverTimestamp()})
await signup.commit()
ok('마스터 유입 기간 조회 및 가입 연결', (await getDocs(query(traffic,where('at','>=',Timestamp.fromMillis(1))))).docs[0].get('joined') instanceof Timestamp)
await denied('마스터 임의 삭제 차단',deleteDoc(origin))
await denied('중복 가입 표시 차단',updateDoc(origin,{joined:serverTimestamp()}))
ok('마스터의 비회원 통계 확인', (await getDocs(collection(db,'guestStudyV1'))).size===2 && (await getDoc(visit)).get('outcome')==='signup')
await denied('집계 임의 삭제 거부',deleteDoc(visit))
ok('관리자 확인', await fetchIsAdmin(b.uid))
await denied('관리자도 타인 수첩 조회 불가',getDoc(page))
await denied('관리자도 타인 수첩 목록 조회 불가',getDocs(diary))
await denied('관리자도 타인 수첩 만들기 불가',setDoc(doc(diary,'book:2026:ruled:0'),entry))
await denied('관리자도 타인 수첩 수정 불가',setDoc(page,{...entry,v:3}))
await denied('관리자도 타인 수첩 삭제 불가',deleteDoc(chunk))
await setDoc(boardRef,{entries:{one:exampleEdit}})
ok('검수 관리자는 승인된 뜻만 공개 가능',(await getDoc(boardRef)).get('entries.one.origin')==='水道')
ok('관리자 주문 조회',(await getDoc(doc(db,'users',a.uid,'orders','test'))).exists())
await denied('관리자 결제 내역 위조 거부',updateDoc(doc(db,'users',a.uid,'orders','test'),{status:'cancelled'}))
await denied('관리자 결제 이용권 위조 거부',setDoc(doc(db,'users',a.uid,'passes','family30'),{source:'toss',state:'active'}))
await denied('관리자 원문 기록 조회 거부',getDocs(collection(db,'users',a.uid,'records')))
await denied('관리자 승인 정보 조회 거부',getDoc(doc(db,'_checkout','test')))
const smartId = 'NPABCDEFGH23456789'
const masterId = 'BMABCDEFGH23456789'
const gift = { category: 'voucher_' + masterId, channel: 'BM', createdAt: now, couponIndex: 'BM:' + now, uses: 0, maxUses: 1, days: 90 }
await denied('관리자 구매 쿠폰 임의 발급 거부', setDoc(doc(db, 'pass_keys', smartId), { ...gift, channel: 'NP', category: 'voucher_' + smartId }))
await denied('관리자 주문 원장 열람 거부', getDoc(doc(db, '_smartOrders', '123456789123')))
await denied('관리자 쿠폰 권한 직접 부여 거부', setDoc(doc(db, 'users', a.uid, 'passes', gift.category), { source: 'key', key: masterId }))
await setDoc(doc(db, 'pass_keys', masterId), gift)
await denied('선물 쿠폰 기간 변조 거부', updateDoc(doc(db, 'pass_keys', masterId), { days: 365 }))
await denied('선물 쿠폰 삭제 거부', deleteDoc(doc(db, 'pass_keys', masterId)))
const key1 = await createPassKey('proverb', 1, '1회용')
const key2 = await createPassKey('all', 2, '학급용')
ok('관리자 코드 발급', Boolean(key1 && key2))
ok('관리자 코드 목록', (await listPassKeys()).length === 2)
ok('관리자 배포', await publishBookEdit('elementary-proverbs', { panels: {}, texts: { 0: '고친 문장' }, reviewed: ['0'], updatedAt: '' }))

// --- 회원 A 코드 등록
await signOut(auth)
await signInWithEmailAndPassword(auth, loginIdToEmail('alice01'), 'password1')
await denied('일반 회원 선물 쿠폰 발급 거부', setDoc(doc(db,'pass_keys','BMABCDEFGH23456782'), { ...gift, category:'voucher_BMABCDEFGH23456782' }))
ok('배포본 읽기', (await fetchAllBookEdits())['elementary-proverbs']?.texts[0] === '고친 문장')
ok('없는 코드', (await redeemPassKey(a.uid, 'PB-AAAA-AAAA-AAAA-AAAA')).ok === false)
const r1 = await redeemPassKey(a.uid, key1!)
ok('코드 등록 성공', r1.ok && r1.pass === 'proverb')
ok('이용권 보유 확인', (await fetchPasses(a.uid)).includes('proverb'))
await denied('코드 사용 횟수만 올리기 거부', updateDoc(doc(db, 'pass_keys', normalizePassKey(key2!)), { uses: 1 }))
await denied('코드 분류 바꾸기 거부', updateDoc(doc(db, 'pass_keys', normalizePassKey(key2!)), { category: 'quote' }))
await denied('남의 이용권 읽기 거부', getDocs(collection(db, 'users', b.uid, 'passes')))
await denied('이용권 삭제 거부', deleteDoc(doc(db, 'users', a.uid, 'passes', 'proverb')))

// Gallery is a snapshot. Its owner's private course, identifiers and story stay private.
const rides = collection(db,'spaceRidesV1')
const profile='a'.repeat(32)
const shelf=doc(db,'users',a.uid,'spaceSlotsV1',profile+'0')
const publicRide=doc(rides)
const authorTicket=doc(db,'spaceAuthorsV1',publicRide.id)
const ticket={stops:[11,22,33,44,55,66,77,88],plot:1,likes:0,at:serverTimestamp()}
const by={uid:a.uid,child:profile,slot:'0'}
const heartOf=(uid:string)=>doc(db,'users',uid,'spaceHeartsV1',publicRide.id)
const publishRide=(patch:Record<string,unknown>={},maker=by)=>{
  const tx=writeBatch(db)
  tx.set(authorTicket,maker)
  tx.set(shelf,{ride:publicRide.id})
  tx.set(publicRide,{...ticket,...patch})
  return tx.commit()
}
const voteFor=(uid:string,n:number,add=true)=>{
  const tx=writeBatch(db)
  if(add)tx.set(heartOf(uid),{at:serverTimestamp()})
  else tx.delete(heartOf(uid))
  tx.update(publicRide,{likes:n})
  return tx.commit()
}
const retireRide=()=>{
  const tx=writeBatch(db)
  tx.delete(publicRide)
  tx.delete(shelf)
  tx.set(authorTicket,{retired:true})
  return tx.commit()
}
await denied('미등록 아이 차단',publishRide())
await updateDoc(doc(db,'users',a.uid),{wordverseV1:{[profile]:{name:'앵두'}}})
await denied('소유권 없는 공개 글 거부',setDoc(publicRide,ticket))
await denied('타인 명의 등록 거부',publishRide({},{...by,uid:b.uid}))
for(const bad of [{title:'직접 쓴 글'},{isAdmin:true},{at:new Date(0)},{likes:5},{plot:3},{stops:[1,'이름']},{stops:[19]},{stops:[...ticket.stops,1]},{stops:[]}]){
  await denied('어트랙션 공개 형식 거부',publishRide(bad))
}
await publishRide()
ok('아이별 등록 수첩',(await getDocs(collection(db,'users',a.uid,'spaceSlotsV1'))).size===1)
await denied('한 칸에 중복 등록 차단',publishRide())
await denied('자기 코스 좋아요 금지',voteFor(a.uid,1))
await denied('등록 코스 내용 교체 금지',updateDoc(publicRide,{plot:0}))
await denied('공개 코스만 삭제 금지',deleteDoc(publicRide))
await signOut(auth)
await denied('비회원 광장 차단',getDocs(query(rides,limit(12))))

// --- 회원 C: 다 쓴 1회용 코드
await signOut(auth)
const c = (await createUserWithEmailAndPassword(auth, loginIdToEmail('carol01'), 'password1')).user
await createCloudUser(c.uid, { loginId: 'carol01', nickname: '캐럴', createdAt: now })
ok('최신 및 인기 목록 조회',(await getDocs(query(rides,orderBy('at','desc'),limit(12)))).size===1 && (await getDocs(query(rides,orderBy('likes','desc'),limit(12)))).size===1)
await denied('무제한 조회 거부',getDocs(rides))
await denied('등록자 개인 정보 보호',getDoc(authorTicket))
await denied('타인 등록 수첩 보호',getDoc(shelf))
await denied('타인 좋아요 내역 보호',getDoc(heartOf(a.uid)))
await denied('총계만 임의 수정 거부',updateDoc(publicRide,{likes:1}))
await denied('총계 없이 좋아요 거부',setDoc(heartOf(c.uid),{at:serverTimestamp()}))
await denied('한꺼번에 2표 거부',voteFor(c.uid,2))
await denied('남의 코스 등록 취소 거부',retireRide())
await voteFor(c.uid,1)
ok('다른 회원 좋아요',(await getDoc(publicRide)).get('likes')===1)
await denied('중복 좋아요 차단',voteFor(c.uid,2))
await denied('총계만 취소 불가',updateDoc(publicRide,{likes:0}))
await voteFor(c.uid,0,false)
ok('좋아요 취소',(await getDoc(publicRide)).get('likes')===0)
await denied('중복 취소 차단',voteFor(c.uid,-1,false))
await voteFor(c.uid,1)
await signOut(auth)
await signInWithEmailAndPassword(auth,loginIdToEmail('alice01'),'password1')
await retireRide()
ok('공개 취소 후 사라짐',!(await getDoc(publicRide)).exists() && !(await getDoc(shelf)).exists())
await denied('기존 표가 남은 번호 재사용 금지',publishRide())
await signOut(auth)
await signInWithEmailAndPassword(auth,loginIdToEmail('carol01'),'password1')
await denied('사라진 어트랙션 투표 금지',voteFor(c.uid,0,false))
await denied('사라진 어트랙션 하트 조회 금지',getDoc(heartOf(c.uid)))

ok('다른 회원은 별도 발견 목록', Object.keys(await syncCollection(c.uid)).length === 0)
await updateDoc(doc(db, 'users', c.uid), { malbitDiscoveries: { [rare.key]: rare } })
ok('다른 기기에서 발견한 뜻은 알림 생략', (await discover(c.uid, [rare])).length === 0)
const r2 = await redeemPassKey(c.uid, key1!)
ok('다 쓴 코드 거절', !r2.ok)
ok('C는 이용권 없음', (await fetchPasses(c.uid)).length === 0)
const r3 = await redeemPassKey(c.uid, key2!)
ok('학급용 코드 등록', r3.ok && r3.pass === 'all')
ok('같은 이용권 재등록 거절', !(await redeemPassKey(c.uid, key2!)).ok)
ok('사용 횟수 1 차감', (await getDoc(doc(db, 'pass_keys', normalizePassKey(key2!)))).data()?.uses === 1)
await denied('남의 회원 문서 읽기 거부', getDoc(doc(db, 'users', a.uid)))

await denied('다른 회원 주문 읽기 거부',getDoc(doc(db,'users',a.uid,'orders','test')))
// --- 기록·랭킹
const rec = { bookId: 'elementary-proverbs', bookTitle: '속담', sentence: '가는 말이 고와야 오는 말이 곱다', chars: 17, at: now }
await saveRecordToCloud(c.uid, '캐럴', { ...rec, cpm: 300, accuracy: 95 })
await saveRecordToCloud(c.uid, '캐럴', { ...rec, cpm: 200, accuracy: 99, at: new Date(Date.now() + 1000).toISOString() })
await saveRecordToCloud(c.uid, '캐럴', { ...rec, cpm: 900, accuracy: 50, at: new Date(Date.now() + 2000).toISOString() })
ok('픽쳐북 가족 합계 저장',(await getDoc(doc(db,'users',c.uid))).get('typingSummary.family.written')===3)
const rank = await fetchRanking('elementary-proverbs')
ok('랭킹: 최고 기록만, 정확도 낮은 기록 제외', rank?.length === 1 && rank[0].bestCpm === 300)
ok('내 기록 3건', (await fetchMyRecords(c.uid))?.length === 3)
await denied('랭킹 조작(낮추기/남의 것) 거부', setDoc(doc(db, 'rankings', 'elementary-proverbs', 'entries', a.uid), { uid: a.uid, nickname: 'x', bestCpm: 999, accuracy: 100, updatedAt: now }))
await denied('랭킹 비정상 타수 거부', setDoc(doc(db, 'rankings', 'elementary-proverbs', 'entries', c.uid), { uid: c.uid, nickname: '캐럴', bestCpm: 99999, accuracy: 100, updatedAt: now }))
// --- 구매(NP) 쿠폰: 등록한 때부터 기간이 시작되고, 등록 기한은 규칙이 지킨다
const DAY = 86400000
const text = (stringValue: string) => ({ stringValue })
const int = (n: number) => ({ integerValue: String(n) })
const sold = (id: string, validUntil: number) =>
  adminRest('pass_keys/' + id, {
    channel: text('NP'), category: text('voucher_' + id), createdAt: text(now), couponIndex: text('NP:' + now),
    uses: int(0), maxUses: int(1), orderTail: text('1234'), days: int(30), amount: int(9900),
    paidAt: text(new Date(Date.now() - 40 * DAY).toISOString()),
    validUntil: { timestampValue: new Date(validUntil).toISOString() },
  })
const waiting = 'NPABCDEFGH2345678A'
const overdue = 'NPABCDEFGH2345678B'
await sold(waiting, Date.now() + 325 * DAY)
await sold(overdue, Date.now() - 1000)
ok('결제 40일 뒤에도 30일 구매 쿠폰 등록', (await claimCoupon(c.uid, waiting)) === 30)
ok('등록한 구매 쿠폰은 한 번만 사용 처리',
  (await getDoc(doc(db, 'pass_keys', waiting))).get('uses') === 1
    && (await getDoc(doc(db, 'users', c.uid, 'passes', 'voucher_' + waiting))).get('key') === waiting)
ok('같은 구매 쿠폰 재등록 거절', await claimCoupon(c.uid, waiting).then(() => false, () => true))
ok('등록 기한이 지난 구매 쿠폰 안내',
  await claimCoupon(c.uid, overdue).then(() => false, (e: unknown) => /등록 기한/.test(String((e as Error)?.message))))
const late = writeBatch(db)
late.update(doc(db, 'pass_keys', overdue), { uses: 1 })
late.set(doc(db, 'users', c.uid, 'passes', 'voucher_' + overdue), { category: 'voucher_' + overdue, source: 'key', key: overdue, grantedAt: serverTimestamp() })
await denied('등록 기한이 지난 구매 쿠폰은 규칙이 거부', late.commit())

// A Firebase token can survive server-side revocation until its normal expiry.
const removed = auth.currentUser!.uid
const seal = '_accountClosures/' + removed
await denied('회원 직접 탈퇴 잠금 생성 거부', setDoc(doc(db,seal), {state:'pending'}))
await denied('회원 직접 삭제 확인서 생성 거부', setDoc(doc(db,'_closurePreviews',removed), {target:removed}))
await adminRest(seal, { state:{stringValue:'pending'} })
await denied('탈퇴 계정 수첩 차단',getDocs(collection(db,'users',removed,'jamDiaryV1')))
await denied('기존 로그인으로 탈퇴 잠금 해제 거부', deleteDoc(doc(db,seal)))
await denied('탈퇴 계정 광장 차단',getDocs(query(rides,limit(12))))
await denied('기존 로그인으로 학습 정보 변경 거부', updateDoc(doc(db,'users',removed),{nickname:'다시'}))
await denied('기존 로그인으로 기록 열람 거부', getDoc(doc(db,'users',removed)))
await denied('기존 로그인으로 타자 기록 복원 거부', setDoc(doc(db,'users',removed,'records','after'),{cpm:12,accuracy:100}))
await denied('기존 로그인으로 랭킹 재등록 거부', setDoc(doc(db,'rankings','after','entries',removed),{
  uid:removed, nickname:'다시',bestCpm:120,accuracy:99,updatedAt:now,
}))
const fresh = (await createUserWithEmailAndPassword(auth, loginIdToEmail('sealtest'), 'password1')).user
await adminRest('_accountClosures/'+fresh.uid,{ state:{stringValue:'done'} })
await denied('탈퇴한 회원의 이전 토큰으로 재생성 거부',setDoc(doc(db,'users',fresh.uid),{loginId:'sealtest',nickname:'다시',createdAt:now}))

await signOut(auth)
ok('비로그인 랭킹 읽기', (await fetchRanking('elementary-proverbs'))?.length === 1)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
