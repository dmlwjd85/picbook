import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { readers, validNickname } from './familyProfile'
import { DAY, percent, summarizeFamily } from './membership'

const classes = 'school_classes'
const members = 'school_members'
export type Room = {
  code: string
  label: string
  seats: number
  used: number
  until: number
  open: boolean
}
export type Seat = { code: string; childId: string; joined: number; wordAt: number; bookAt: number }
export type Access = { room: Room; seat: Seat; reader: import('./familyProfile').Reader }
const time = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0)
function room(code: string, d: DocumentData): Room {
  return {
    code,
    label: d.label,
    seats: d.seats,
    used: d.used,
    until: time(d.until),
    open: d.open === true,
  }
}
function seat(d: DocumentData): Seat {
  return {
    code: d.code,
    childId: d.childId,
    joined: time(d.joined),
    wordAt: time(d.wordAt),
    bookAt: time(d.bookAt),
  }
}
export const available = (r: Room, now = Date.now()) => r.open && r.until > now
export const formatCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? ''
export function activity(rows: Seat[], days: number, now = Date.now()) {
  const cutoff = now - days * DAY
  const seen = (at: number, entry: Seat) => at > 0 && at >= entry.joined && at >= cutoff && at <= now
  const word = rows.filter((r) => seen(r.wordAt, r)).length
  const book = rows.filter((r) => seen(r.bookAt, r)).length
  const active = rows.filter((r) => seen(r.wordAt, r) || seen(r.bookAt, r)).length
  return { total: rows.length, word, book, active, rate: percent(active, rows.length) }
}
async function database(uid: string) {
  const db = await getPicbookFirestore()
  if (!db || !uid || getPicbookAuth()?.currentUser?.uid !== uid) throw Error('로그인을 확인해 주세요.')
  return db
}
export async function issueRoom(uid: string, label: string, seats: number, until: number) {
  const db = await database(uid)
  if (
    !label.trim() ||
    label.trim().length > 30 ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats > 1000 ||
    !(until > Date.now())
  )
    throw Error()
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => alphabet[v % 32]).join('')
  await setDoc(doc(db, classes, code), {
    label: label.trim(),
    seats,
    used: 0,
    created: serverTimestamp(),
    until: Timestamp.fromMillis(until),
    open: true,
  })
  return code
}
export async function closeRoom(uid: string, code: string) {
  await updateDoc(doc(await database(uid), classes, code), { open: false })
}
export async function rooms(uid: string) {
  const rows = await getDocsFromServer(
    query(collection(await database(uid), classes), orderBy('created', 'desc')),
  )
  return rows.docs.map((d) => room(d.id, d.data()))
}
export async function participants(uid: string, code: string) {
  const rows = await getDocsFromServer(
    query(collection(await database(uid), members), where('code', '==', code)),
  )
  return rows.docs.map((d) => seat(d.data()))
}
/** Every enrolled seat, for the master's totals. */
export async function everyone(uid: string) {
  const rows = await getDocsFromServer(collection(await database(uid), members))
  return rows.docs.map((d) => seat(d.data()))
}

export async function joinRoom(uid: string, raw: string, childId: string, nickname: string) {
  const code = raw.trim().toUpperCase().replace(/[\s-]/g, '')
  if (!/^[A-Z2-9]{12}$/.test(code)) throw Error('학급 코드 12자리를 확인해 주세요.')
  const db = await database(uid)
  const ref = doc(db, classes, code),
    me = doc(db, members, uid),
    parent = doc(db, 'users', uid)
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  await runTransaction(db, async (tx) => {
    const [classDoc, member, profile] = await Promise.all([tx.get(ref), tx.get(me), tx.get(parent)])
    if (!classDoc.exists()) throw Error('학급 코드를 다시 확인해 주세요.')
    const info = room(code, classDoc.data())
    if (!available(info)) throw Error('수업이 끝난 코드예요. 새 코드를 확인해 주세요.')
    if (member.exists()) {
      const previous = await tx.get(doc(db, classes, member.get('code')))
      if (previous.exists() && available(room(previous.id, previous.data())))
        throw Error('이미 등록된 학급이 있어요.')
    }
    if (info.used >= info.seats) throw Error('학급 정원이 찼어요. 선생님께 알려 주세요.')
    if (!profile.exists()) throw Error('회원 정보를 확인해 주세요.')
    const children = readers(profile.get('wordverseV1'))
    if (childId) {
      if (!children.some((c) => c.id === childId)) throw Error('학생 프로필을 다시 골라 주세요.')
    } else {
      const name = nickname.trim()
      if (!validNickname(name) || children.some((c) => c.name === name))
        throw Error('다른 별명을 1~10자로 입력해 주세요.')
      tx.update(parent, {
        ['wordverseV1.' + id]: { name, planet: children.length % 7, createdAt: Date.now(), book: {} },
      })
    }
    tx.update(ref, { used: info.used + 1 })
    tx.set(me, { code, childId: childId || id, joined: serverTimestamp() })
  })
}

// Authorize school routes only after a server snapshot. A URL, cached pass or
// family session alone never opens the school shelf.
export function observeSchool(uid: string, change: (value: Access | null) => void, fail: () => void) {
  let live = true,
    version = 0
  let stopMember = () => {},
    stopClass = () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  const error = () => {
    if (live) fail()
  }
  void database(uid)
    .then((db) => {
      if (!live) return
      let identity = ''
      stopMember = onSnapshot(
        doc(db, members, uid),
        { includeMetadataChanges: true },
        async (snap) => {
          if (!live || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return
          const enrollment = snap.exists() ? seat(snap.data()) : null
          const key = enrollment ? enrollment.code + enrollment.childId : '-'
          if (key === identity) return
          identity = key
          const v = ++version
          stopClass()
          clearTimeout(timer)
          if (!enrollment) return change(null)
          try {
            const profile = await getDocFromServer(doc(db, 'users', uid))
            if (!live || v !== version) return
            const reader = readers(profile.get('wordverseV1')).find((c) => c.id === enrollment.childId)
            if (!reader) return error()
            stopClass = onSnapshot(
              doc(db, classes, enrollment.code),
              { includeMetadataChanges: true },
              (result) => {
                if (
                  !live ||
                  v !== version ||
                  result.metadata.fromCache ||
                  result.metadata.hasPendingWrites
                )
                  return
                const info = result.exists() ? room(result.id, result.data()) : null
                clearTimeout(timer)
                const check = () => {
                  if (!live || v !== version) return
                  if (!info || !available(info)) return change(null)
                  change({ room: info, seat: enrollment, reader })
                  timer = setTimeout(check, Math.min(info.until - Date.now() + 10, 2000000000))
                }
                check()
              },
              error,
            )
          } catch {
            error()
          }
        },
        error,
      )
    })
    .catch(error)
  return () => {
    live = false
    clearTimeout(timer)
    stopClass()
    stopMember()
  }
}
export async function schoolProgress(uid: string, id: string) {
  const snap = await getDocFromServer(doc(await database(uid), 'users', uid))
  return summarizeFamily(uid, snap.data() ?? {}).people.find((p) => p.id === id)
}
