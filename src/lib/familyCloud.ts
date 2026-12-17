import { doc, FieldPath, getDoc, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { cleanNickname, readers, validNickname } from './familyProfile'

function check(uid: string) {
  if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('session')
}
async function parent(uid: string) {
  const db = await getPicbookFirestore()
  check(uid)
  if (!db) throw Error('offline')
  return doc(db, 'users', uid)
}
export async function loadReaders(uid: string) {
  const snap = await getDoc(await parent(uid))
  check(uid)
  if (!snap.exists()) throw Error('missing')
  return readers(snap.get('wordverseV1'))
}

export async function addReader(uid: string, input: string) {
  const name = cleanNickname(input)
  if (!validNickname(name)) throw Error('invalid')
  const ref = await parent(uid)
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  return runTransaction(ref.firestore, async (tx) => {
    const snapshot = await tx.get(ref)
    check(uid)
    const children = readers(snapshot.get('wordverseV1'))
    if (children.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw Error('duplicate')
    const path = new FieldPath('wordverseV1', id)
    if (!snapshot.exists() || snapshot.get(path) !== undefined) throw Error('missing')
    const entry = { name, planet: children.length % 7, createdAt: Date.now() }
    // Wordverse normalizes an absent journal. Never copy a sibling's or guest's progress.
    tx.update(ref, path, { ...entry, book: {} })
    return { id, ...entry }
  })
}
