import { GoogleAuthProvider, reauthenticateWithPopup, signOut } from 'firebase/auth'
import { getPicbookAuth } from './firebase'
import { verifyForLink } from './googleSignIn'
import { useUserAccountStore } from '../state/userAccountStore'
import { useTypingRecordStore } from '../state/typingRecordStore'

export type Subject = { actor: string; target: string; login: string; mode: 'self' | 'master' }
export type Preview = Subject & { children: number; passes: number; nonce: string }
export type Outcome = 'done' | 'pending'

export function closureEndpoint(raw: string | undefined) {
  // Never send a Firebase token to a URL provided by a page, redirect or query string.
  const url = raw?.trim().replace(/\/$/, '')
  return url && [
    'https://orders.bichum.net/accounts',
    'https://bichum.net/api/accounts',
    'https://asia-northeast3-picbook-app-f0ce0.cloudfunctions.net/smartstoreCoupon/accounts',
  ].includes(url) ? url : ''
}
export const endpoint = closureEndpoint(import.meta.env.VITE_ACCOUNT_CLOSURE_API)
function current(uid: string) {
  const user = getPicbookAuth()?.currentUser
  if (!user || user.isAnonymous || uid !== user.uid || useUserAccountStore.getState().sessionKey !== uid)
    throw Error('로그인 계정이 바뀌었어요. 처음부터 다시 확인해 주세요.')
  return user
}

async function post(subject: Subject, confirmation?: {nonce: string; confirm: string}) {
  if (!endpoint) throw Error('아직 사용할 수 없어요.')
  const {actor, target, mode} = subject
  const token = await current(actor).getIdToken(true)
  current(actor)
  const unavailable = confirmation
    ? '처리 결과를 확인하지 못했어요. 계정 상태를 확인한 뒤 다시 시도해 주세요.'
    : '서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.'
  const response = await fetch(endpoint + (confirmation ? '/confirm' : '/preview'), {
    method: 'POST', cache: 'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({actor, target, mode, ...confirmation, understood:!!confirmation}),
    signal: AbortSignal.timeout(40000),
  }).catch(() => { throw Error(unavailable) })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw Error(typeof data?.message === 'string' ? data.message : unavailable)
  return data
}

export async function previewClosure(subject: Subject): Promise<Preview> {
  const data = await post(subject)
  current(subject.actor)
  if (data.target !== subject.target || data.mode !== subject.mode || data.login !== subject.login ||
    !Number.isSafeInteger(data.children) || !Number.isSafeInteger(data.passes) || typeof data.nonce !== 'string')
    throw Error('회원 정보가 바뀌었어요. 화면을 새로고침해 주세요.')
  return {...subject, children:data.children, passes:data.passes, nonce:data.nonce}
}

export async function confirmClosure(preview: Preview, typed: string, password: string | null,
  stillOpen: () => boolean): Promise<Outcome> {
  if (!endpoint || typed !== preview.login || !stillOpen()) throw Error('삭제 대상을 확인해 주세요.')
  const user = current(preview.actor)
  if (password !== null) await verifyForLink(user.uid,password)
  else {
    const google = new GoogleAuthProvider()
    google.setCustomParameters({prompt:'select_account'})
    await reauthenticateWithPopup(user,google)
  }
  if (!stillOpen()) throw Error('본인 확인을 취소했어요.')
  const {state} = await post(preview, {nonce:preview.nonce, confirm:typed})
  if (state !== 'done' && state !== 'pending') throw Error('처리 상태를 확인해 주세요.')
  return state
}

// Never clear shared storage wholesale. Other families and their guest saves must survive.
export function removeFamilyKeys(store: Storage, uid: string, login: string) {
  const owns = (key:string) => key === uid || key.startsWith(uid + ':')
  for (let i = store.length - 1; i >= 0; i--) {
    const key = store.key(i)
    if (!key) continue
    let drop = ['malbit:child:', 'malbit:pending:1:', 'picbook.discoveries.v1.', 'picbook.review.v1:', 'picbook.review.v2:', 'bichum:game-draft:2:',
      'malbit:defer:', 'bichum:guest-later:1:'].some(prefix => key.startsWith(prefix) && owns(key.slice(prefix.length)))
    if (key === 'bichum:remember-login:v1') drop = store.getItem(key) === login
    try {
      if (key === 'bichum.hunter.session') drop = JSON.parse(store.getItem(key) || 'null')?.[0] === uid
      if (key === 'bichum:star-game:v1') drop = JSON.parse(store.getItem(key) || 'null')?.uid === uid
      if (key.startsWith('bichum:guest-save:1:')) drop = JSON.parse(store.getItem(key) || 'null')?.owner === uid
    } catch { /* Leave unknown keys intact. */ }
    if (drop) store.removeItem(key)
  }
}

export async function forgetFamily(uid: string, login: string, outcome: Outcome) {
  const auth = getPicbookAuth()
  if (auth?.currentUser?.uid === uid) await signOut(auth).catch(() => {})
  try { removeFamilyKeys(localStorage,uid,login) } catch { /* private mode */ }
  try { removeFamilyKeys(sessionStorage,uid,login) } catch { /* private mode */ }
  try {
    useTypingRecordStore.setState(({byUser}) => ({
      byUser: Object.fromEntries(Object.entries(byUser).filter(([key]) => key !== uid && !key.startsWith(uid + ':'))),
    }))
    useUserAccountStore.setState(s => {
      const accounts = {...s.accounts}
      delete accounts[uid]
      return s.sessionKey === uid ? {accounts, sessionKey:null, isAdmin:false, passes:[]} : {accounts}
    })
  } finally {
    if (!auth?.currentUser || auth.currentUser.uid === uid) {
      try { sessionStorage.setItem('bichum:closure-result',outcome) } catch { /* private mode */ }
      location.replace(import.meta.env.BASE_URL + 'login?after=closure')
    }
  }
}
