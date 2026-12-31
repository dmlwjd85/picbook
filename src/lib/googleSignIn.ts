import {
  EmailAuthProvider, GoogleAuthProvider, getAdditionalUserInfo, linkWithPopup,
  reauthenticateWithCredential, signInWithPopup, signOut, type User,
} from 'firebase/auth'
import { doc, getDocFromServer } from 'firebase/firestore'
import { createCloudUser, noteGuestLogin, USERS_COLLECTION } from './accountCloudSync'
import { validateNickname } from './accountRules'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { useUserAccountStore } from '../state/userAccountStore'

function provider() {
  const google = new GoogleAuthProvider()
  google.setCustomParameters({ prompt: 'select_account' })
  return google
}

function requireUser(uid: string) {
  const user = getPicbookAuth()?.currentUser
  if (!user || user.uid !== uid) throw Error('changed')
  return user
}

export function hasGoogle(user: User | null | undefined) {
  return !!user?.providerData.some(p => p.providerId === 'google.com')
}

export async function verifyForLink(uid: string, password: string) {
  const user = requireUser(uid)
  const email = user.providerData.find(p => p.providerId === 'password')?.email
  if (!email || !password) throw Error('changed')
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(email, password))
  requireUser(uid)
  return Date.now() + 120000
}

export async function linkGoogle(uid: string, until: number) {
  if (until <= Date.now()) throw Error('expired')
  const user = requireUser(uid)
  if (!hasGoogle(user)) await linkWithPopup(user, provider())
  if (!hasGoogle(requireUser(uid))) throw Error('changed')
}

// Never treat a failed read or an offline cache miss as a new registration.
async function hasProfile(uid: string) {
  const db = await getPicbookFirestore()
  if (!db) throw Error('offline')
  const snap = await getDocFromServer(doc(db, USERS_COLLECTION, uid))
  requireUser(uid)
  return snap.exists()
}

async function resume(uid: string, registering: boolean) {
  requireUser(uid)
  await useUserAccountStore.getState().syncAuthSession()
  requireUser(uid)
  if (useUserAccountStore.getState().sessionKey !== uid) throw Error('offline')
  if (!registering) await noteGuestLogin(uid).catch(() => {})
  requireUser(uid)
}

export type PendingGoogle = { uid: string; fresh: boolean }

export async function googleLogin(): Promise<PendingGoogle | null> {
  const auth = getPicbookAuth()
  if (!auth) throw Error('offline')
  const result = await signInWithPopup(auth, provider())
  const { uid } = result.user
  try {
    if (!await hasProfile(uid)) {
      if (result.user.providerData.some(p => p.providerId === 'password')) throw Error('missing')
      return { uid, fresh: getAdditionalUserInfo(result)?.isNewUser === true }
    }
    await resume(uid, false)
    return null
  } catch (e) {
    if (auth.currentUser?.uid === uid) await signOut(auth)
    throw e
  }
}

export async function finishGoogleSignup(uid: string, nickname: string, agreed: boolean) {
  if (!agreed || validateNickname(nickname)) throw Error('consent')
  const user = requireUser(uid)
  if (!hasGoogle(user) || user.providerData.some(p => p.providerId === 'password')) throw Error('changed')
  const exists = await hasProfile(uid)
  if (!exists) {
    // Reserved prefix outside the password ID alphabet. No email or Google name in profiles.
    const loginId = 'g-' + crypto.randomUUID().slice(0, 13).replace('-', '')
    await createCloudUser(uid, { loginId, nickname: nickname.trim(), createdAt: new Date().toISOString() }, true)
  }
  await resume(uid, !exists)
}

export async function cancelGoogle(pending: PendingGoogle) {
  const auth = getPicbookAuth()
  if (!auth || auth.currentUser?.uid !== pending.uid) return
  // Only undo a brand-new, explicitly cancelled OAuth reservation from this popup.
  // A stale session, a linked account or any existing profile must never be removed.
  if (pending.fresh && !await hasProfile(pending.uid)) {
    const user = requireUser(pending.uid)
    await user.reload()
    if (requireUser(pending.uid) === user && hasGoogle(user) && user.providerData.length === 1
      && !await hasProfile(pending.uid)) {
      await user.delete()
      return
    }
  }
  await signOut(auth)
}

export function googleError(e: unknown) {
  const err = e as { code?: string; message?: string } | null
  switch (err?.code ?? err?.message) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Google 로그인을 준비하고 있어요. 지금은 비춤 아이디로 로그인해 주세요.'
    case 'auth/unauthorized-domain':
      return 'bichum.net에서 다시 시도해 주세요.'
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
      return 'Chrome이나 Safari에서 비춤을 열고 팝업을 허용해 주세요.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '계정 선택을 취소했어요.'
    case 'auth/credential-already-in-use':
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return '이미 다른 계정에서 쓰는 Google 계정이에요. 기존 기록은 그대로 유지돼요.'
    case 'auth/too-many-requests':
      return '잠시 쉬었다가 다시 시도해 주세요.'
    case 'auth/network-request-failed':
    case 'offline':
      return '인터넷 연결을 확인하고 다시 시도해 주세요.'
    case 'changed':
    case 'missing':
      return '기존 비춤 아이디로 다시 로그인해 주세요.'
    case 'expired':
      return '확인 시간이 지났어요. 비밀번호를 다시 입력해 주세요.'
    default:
      return 'Google 계정을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}
