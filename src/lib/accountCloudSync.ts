import { currentVisit, readOrigin, sourceCollection, type Origin } from './inflow'
import { clearGuestGames, guestBook, guestOffers } from './gameProgress'
import { closeGuest, guestKey, visits } from './guestKey'
import { doc, getDoc, setDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import type { PanelSceneEdit } from '../types/sceneEdit'
import type { SentenceTimeline } from '../types/timeline'
import { getPicbookFirestore, isFirebaseEnabled } from './firebase'

/** 회원 문서 — users/{uid}. 본인만 읽고 쓸 수 있다(firestore.rules). */
export const USERS_COLLECTION = 'users'

export type CloudUserDoc = {
  originV1?: Origin
  loginId: string
  nickname: string
  unlockedIds: string[]
  timelines: Record<string, Record<string, SentenceTimeline>>
  sceneEditsByBook: Record<string, Record<string, PanelSceneEdit>>
  createdAt: string
  updatedAt: string
}

/** 연출 스토어에 병합할 때 쓰는 부분 */
export type CloudMasterData = Pick<CloudUserDoc, 'timelines' | 'sceneEditsByBook'>

/** Firebase가 설정되면 기기 간 연동 */
export function isCloudSyncEnabled(): boolean {
  return isFirebaseEnabled()
}

export async function fetchCloudUser(uid: string): Promise<CloudUserDoc | null> {
  const db = await getPicbookFirestore()
  if (!db) return null
  const snap = await getDoc(doc(db, USERS_COLLECTION, uid))
  if (!snap.exists()) return null
  const data = snap.data() as Partial<CloudUserDoc>
  return {
    loginId: data.loginId ?? '',
    nickname: data.nickname ?? '',
    unlockedIds: data.unlockedIds ?? [],
    timelines: data.timelines ?? {},
    sceneEditsByBook: data.sceneEditsByBook ?? {},
    createdAt: data.createdAt ?? '',
    updatedAt: data.updatedAt ?? '',
  }
}

/** 가입 직후 1회 — 회원 문서 생성. 실패하면 예외를 던진다. */
export async function createCloudUser(
  uid: string,
  data: Pick<CloudUserDoc, 'loginId' | 'nickname' | 'createdAt'>,
  newRegistration = false,
): Promise<void> {
  const db = await getPicbookFirestore()
  if (!db) throw new Error('Firebase가 설정되지 않았습니다')
  const ref = doc(db, USERS_COLLECTION, uid)
  const source = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
  const carry = newRegistration && source.get('from') === 'playground' ? await guestBook() : {}
  const visit = newRegistration ? currentVisit() : undefined
  const profile = {
    ...(visit ? { originV1: readOrigin(visit) } : {}),
    ...(Object.keys(carry).length ? { playgroundV1: carry } : {}),
    ...data,
    unlockedIds: [],
    timelines: {},
    sceneEditsByBook: {},
    updatedAt: data.createdAt,
  } satisfies CloudUserDoc
  // Profile repair on a returning login must never count as a new registration.
  const guest = newRegistration ? guestKey() : undefined
  // Record a conversion only in the atomic write that creates this account.
  // A stale guest key or an unavailable metrics collection cannot block signup.
  const study = guest?.sent ? guest.id : undefined
  const entry = visit?.sent ? visit.id : undefined
  const attempts = study && entry ? [[study,entry],[study,null],[null,entry]] : [[study,entry]]
  for (const [studyId,entryId] of attempts) {
    if (!studyId && !entryId) break
    try {
      const batch = writeBatch(db)
      batch.set(ref, profile)
      if (studyId) batch.update(doc(db, visits, studyId), { outcome: 'signup', ended: serverTimestamp() })
      if (entryId) batch.update(doc(db, sourceCollection, entryId), { joined: serverTimestamp() })
      await batch.commit()
      if (guest) closeGuest(guest.id)
      clearGuestGames()
      return
    } catch {
      // Retry independently, then use the original profile-only path.
    }
  }
  if (guest) closeGuest(guest.id)
  await setDoc(ref, profile)
  if (newRegistration) clearGuestGames()
}

export async function noteGuestLogin(uid: string) {
  guestOffers(uid)
  const guest = guestKey()
  if (!guest) return
  closeGuest(guest.id)
  if (!guest.sent) return
  const db = await getPicbookFirestore()
  if (!db) return
  // The next step can leave this origin's document for Wordverse or the playground.
  // Give the write a chance to reach Firestore, without blocking an offline learner.
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      updateDoc(doc(db, visits, guest.id), { outcome: 'login', ended: serverTimestamp() }),
      new Promise<void>(resolve => { timeout = setTimeout(resolve, 2000) }),
    ])
  } finally {
    clearTimeout(timeout)
  }
}

/** 서재·연출 변경 저장 */
export async function pushCloudUser(
  uid: string,
  data: Pick<CloudUserDoc, 'unlockedIds' | 'timelines' | 'sceneEditsByBook'>,
): Promise<boolean> {
  const db = await getPicbookFirestore()
  if (!db) return false
  try {
    await setDoc(
      doc(db, USERS_COLLECTION, uid),
      { ...data, updatedAt: new Date().toISOString() },
      { merge: true },
    )
    return true
  } catch (e) {
    console.warn('[비춤 픽쳐북] 회원 정보 저장 실패', e)
    return false
  }
}

/** 관리자 여부 — admins/{uid} 문서가 있으면 관리자. 문서는 Firebase 콘솔에서만 만들 수 있다. */
export async function fetchIsAdmin(uid: string): Promise<boolean> {
  const db = await getPicbookFirestore()
  if (!db) return false
  try {
    return (await getDoc(doc(db, 'admins', uid))).exists()
  } catch {
    return false
  }
}
