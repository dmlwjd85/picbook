import { deleteField, doc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore'
import { paymentKey, permission, phoneWorker, save, saved } from './browserPayments'
import { verifiedDB } from './memberDirectory'
import { getPicbookAuth } from './firebase'

export type PhoneState = 'off' | 'other' | 'blocked' | 'pending' | 'tested'
const key = (uid: string) => paymentKey(uid) + 'phone'
const random = () => crypto.randomUUID().replaceAll('-', '')
const current = (uid: string) => getPicbookAuth()?.currentUser?.uid === uid
export const supported = () => permission() !== 'unsupported' && 'PushManager' in window &&
  'serviceWorker' in navigator && 'indexedDB' in window && !!crypto.randomUUID

async function worker() {
  const base = new URL(import.meta.env.BASE_URL, location.origin).href
  const reg = await navigator.serviceWorker.getRegistration(base)
  if (!reg?.active || reg.scope !== base) throw Error('worker')
  return reg
}

export async function phoneState(uid: string, setDaily: (daily: boolean) => void): Promise<PhoneState> {
  const db = await verifiedDB(uid)
  const p = (await getDocFromServer(doc(db, 'users', uid))).get('paymentPhoneV1')
  if (!p?.device) return 'off'
  const device = saved(key(uid))
  if (device !== p.device) return 'other'
  setDaily(!!p.dailySince)
  if (permission() !== 'granted') return 'blocked'
  const state = await phoneWorker(await worker(), { action: 'status', device, request: p.lastTest })
  if (typeof state === 'boolean' || !state.bound) return 'blocked'
  return state.tested ? 'tested' : 'pending'
}

async function tokenFor(uid: string, reg: ServiceWorkerRegistration) {
  const auth = getPicbookAuth()
  const { isSupported, getMessaging, getToken } = await import('firebase/messaging')
  if (!auth || !current(uid) || !await isSupported()) throw Error('unsupported')
  const vapidKey = import.meta.env.VITE_FCM_VAPID_KEY?.trim()
  return getToken(getMessaging(auth.app), { serviceWorkerRegistration: reg, ...(vapidKey ? { vapidKey } : {}) })
}

// A single designated phone per master. Replacing a device requires explicit confirmation.
// Token refresh on a return visit never changes the target or prompts for permission.
export async function registerPhone(uid: string, mode: 'enable' | 'replace' | 'refresh', daily = false) {
  if (mode !== 'refresh' && permission() === 'default') await Notification.requestPermission()
  if (permission() !== 'granted') throw Error('permission')
  const db = await verifiedDB(uid)
  const profile = doc(db, 'users', uid)
  const reg = await worker()
  const device = saved(key(uid)) || random()
  if (mode === 'refresh') {
    const p = (await getDocFromServer(profile)).get('paymentPhoneV1')
    if (p?.device !== device || !current(uid)) return
  }
  const token = await tokenFor(uid, reg)
  if (!token || !current(uid) || !save(key(uid), device)) throw Error('token')
  if (mode !== 'refresh') await phoneWorker(reg, { action: 'bind', device, daily: daily ? 'yes' : 'no' })
  const request = random()
  await runTransaction(db, async tx => {
    const p = (await tx.get(profile)).get('paymentPhoneV1')
    if (!current(uid)) throw Error('auth')
    if (mode === 'refresh') {
      if (p?.device === device && p.token !== token)
        tx.update(profile, { 'paymentPhoneV1.token': token })
      return
    }
    if (p?.device && p.device !== device && mode !== 'replace') throw Error('other')
    tx.update(profile, { paymentPhoneV1: { device, token, request, lastTest: request,
      ...(daily && { dailySince: p?.device === device && p.dailySince ? p.dailySince : serverTimestamp() }),
      since: p?.device === device && p.since ? p.since : serverTimestamp(), requestedAt: serverTimestamp() } })
  })
}

export async function removePhone(uid: string) {
  const device = saved(key(uid))
  const db = await verifiedDB(uid)
  const profile = doc(db, 'users', uid)
  await runTransaction(db, async tx => {
    const p = (await tx.get(profile)).get('paymentPhoneV1')
    if (p?.device !== device || !current(uid)) throw Error('other')
    tx.update(profile, { paymentPhoneV1: deleteField() })
  })
  const reg = await worker()
  await phoneWorker(reg, { action: 'clear', device })
  save(key(uid), '')
  // Invalidate the subscription at the push service too. Server opt-out is already committed.
  await reg.pushManager.getSubscription().then(sub => sub?.unsubscribe()).catch(() => {})
}

export async function changeDaily(uid: string, enabled: boolean) {
  const device = saved(key(uid))
  const db = await verifiedDB(uid)
  const profile = doc(db, 'users', uid)
  const reg = await worker()
  await runTransaction(db, async tx => {
    const p = (await tx.get(profile)).get('paymentPhoneV1')
    if (!device || p?.device !== device || !current(uid)) throw Error('other')
    tx.update(profile, { 'paymentPhoneV1.dailySince': enabled ? serverTimestamp() : deleteField() })
  })
  await phoneWorker(reg, { action: 'daily', device, daily: enabled ? 'yes' : 'no' })
}
