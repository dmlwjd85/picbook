import { doc, FieldPath, runTransaction, serverTimestamp } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { booksField, checkSize, childBook, draftKey, playerList, sharedField } from '../lib/playgroundFamily'
import { baseGame, cleanProgress, finishGuest, guestGame, guestOffers, pack, practiceStars, sameGuest } from '../lib/gameProgress'

const receipts = 'playgroundGuestImportsV1'
// The hunter game validates rank and merges new cards only. Never
// turn a practice bag into a normal save, or import scores as credentials.
export function offersFor(uid, data) {
  const list = guestOffers(uid).filter(item => {
    if (!Object.hasOwn(data[receipts] ?? {}, item.id)) return true
    finishGuest(uid, item)
    return false
  })
  const stars = practiceStars()
  if (stars) list.push(stars)
  return list
}
export function guestSlot(uid, data, child, offer) {
  const game = offer.game
  const book = childBook(data, child)
  const hasOriginal = Object.keys(book).some(key => baseGame(key) === game) ||
    data[sharedField]?.[game] || (game === 'dongne' && data.dongnePauseV1?.[child]?.value) ||
    localStorage.getItem(draftKey(uid, child, game)) !== null
  return hasOriginal ? 'trial_' + game + '_' + offer.id : game
}
function checkUser(uid) {
  const current = getPicbookAuth()?.currentUser
  if (!uid || current?.uid !== uid || current.isAnonymous) throw Error('account')
}

export async function acceptGuest(uid, choices) {
  if (!choices.length || new Set(choices.map(x => x.offer.game)).size !== choices.length)
    throw Error('invalid')
  checkUser(uid)
  const db = await getPicbookFirestore()
  const ref = doc(db, 'users', uid)
  const prepared = await Promise.all(choices.map(async ({ offer, target }) => {
    if (offer.game === 'catchhunter') return { offer, target }
    if (!sameGuest(uid, offer)) throw Error('expired')
    const packed = await pack(cleanProgress(offer.game, offer.progress), crypto.randomUUID())
    return { offer, target, packed }
  }))
  // All selected children, saves and receipts live in one family document.
  // Recheck after every transaction retry. Never update the whole game book.
  const saved = await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref)
    checkUser(uid)
    if (!snapshot.exists()) throw Error('account')
    const data = snapshot.data()
    const children = playerList(data)
    const writes = []
    const assigned = []
    for (const { offer, target, packed } of prepared) {
      const child = children.find(c => c.id === target.id)
      if (!child || child.createdAt !== target.createdAt || child.name !== target.name) throw Error('child')
      if (offer.game === 'catchhunter') {
        if (practiceStars()?.raw !== offer.raw) throw Error('expired')
        continue
      }
      if (Object.hasOwn(data[receipts] ?? {}, offer.id)) throw Error('already')
      if (!sameGuest(uid, offer)) throw Error('expired')
      const slot = guestSlot(uid, data, child.id, offer)
      if (Object.hasOwn(childBook(data,child.id), slot) || localStorage.getItem(draftKey(uid, child.id, slot)) !== null)
        throw Error('changed')
      checkSize(data, child.id, slot, packed)
      data[booksField] ??= {}
      data[booksField][child.id] ??= {}
      data[booksField][child.id][slot] = packed
      writes.push(new FieldPath(booksField, child.id, slot), packed,
        new FieldPath(receipts, offer.id), { child:child.id, slot, at:serverTimestamp() })
      assigned.push({ child, slot, separate:!!guestGame(slot) })
    }
    if (writes.length) tx.update(ref, ...writes)
    return assigned
  })
  checkUser(uid)
  for (const {offer, packed} of prepared) if (packed) finishGuest(uid, offer)
  return saved
}

export function openPractice(uid, target) {
  checkUser(uid)
  // Explicit handoff to the selected child's passport. The game will ask
  // for confirmation for the eligible cards, without changing the rank.
  sessionStorage.setItem('bichum.hunter.session', JSON.stringify([uid, target.id, 0]))
  for (const reset of [0,1]) sessionStorage.removeItem('ch.skip.' + uid + '.' + target.id + '.' + reset)
  location.assign('/catchhunter/')
}
