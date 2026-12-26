import { doc, FieldPath, getDoc, getDocFromServer, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { canPlay, coinField, coinsLeft, koreaDay, readPurse, settle } from '../lib/coins'

// Rounds that ended without a connection. Counted on the next visit, once each.
const pending = 'bichum:coin-due:1:'
// Undoing the last move or reopening a finished room announces the same ending again.
const shortest = 20000

// Installed apps keep playing without coins. Play Store builds never load this page.
export function installedApp() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
}
function checkAccount(uid) {
  const user = getPicbookAuth()?.currentUser
  if (!uid || uid !== user?.uid || user.isAnonymous) throw Error('account changed')
}
function unfinished(prefix) {
  const rounds = []
  try {
    for (const key of Object.keys(localStorage)) {
      const day = key.startsWith(prefix) && Number(localStorage.getItem(key))
      if (Number.isSafeInteger(day) && day > 0) rounds.push({ id: key.slice(prefix.length), day })
    }
  } catch { /* This visit only. */ }
  return rounds.sort((a, b) => a.day - b.day)
}

export async function openPurse(uid) {
  const db = await getPicbookFirestore()
  checkAccount(uid)
  const ref = doc(db, 'users', uid)
  const [profile, admin] = await Promise.all([
    getDocFromServer(ref),
    getDoc(doc(db, 'admins', uid)).then(entry => entry.exists()).catch(() => false),
  ])
  checkAccount(uid)
  if (!profile.exists()) throw Error('missing account')
  if (admin) return null
  const prefix = pending + uid + ':'
  const due = unfinished(prefix)
  let purse = readPurse(profile.get(coinField))
  for (const round of due) purse = settle(purse, round).purse
  let since = Date.now(), sending

  async function send() {
    while (due.length) {
      const round = due[0]
      purse = await runTransaction(db, async tx => {
        const saved = await tx.get(ref)
        checkAccount(uid)
        const before = readPurse(saved.get(coinField))
        const { purse: next } = settle(before, round)
        if (next === before) return before
        const at = key => new FieldPath(coinField, key)
        // Never write `got`: a lesson can finish in another tab at the same moment.
        tx.update(ref, at('used'), next.used, at('day'), next.day, at('last'), next.last)
        return next
      })
      due.shift()
      try { localStorage.removeItem(prefix + round.id) } catch { /* `last` still prevents a second charge. */ }
      for (const later of due) purse = settle(purse, later).purse
    }
  }
  function flush() {
    sending ??= send().catch(() => {}).finally(() => { sending = undefined })
    return sending
  }
  void flush()
  window.addEventListener('online', flush)
  return {
    get state() { return purse },
    get left() { return coinsLeft(purse) },
    get open() { return canPlay(purse) },
    begin() { since = Date.now() },
    async finish() {
      const now = Date.now()
      if (now - since < shortest) return 'none'
      since = now
      const round = { id: crypto.randomUUID(), day: koreaDay(now) }
      const { purse: next, paid } = settle(purse, round)
      purse = next
      due.push(round)
      try { localStorage.setItem(prefix + round.id, String(round.day)) } catch { /* online writes still work */ }
      await Promise.race([flush(), new Promise(done => setTimeout(done, 4000))])
      return paid
    },
  }
}
