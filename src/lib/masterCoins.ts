import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { getPicbookAuth } from './firebase'
import { verifiedDB } from './memberDirectory'
import { playerList } from './playgroundFamily'
import { appendCoin, logRows } from './coinLog'
import { receipt, starKey, type Receipt } from './starGifts'

export const validAmount = (amount: string) => /^[1-9]\d{0,3}$/.test(amount)
export type Grant = {
  uid: string; child: string; name: string; amount: number
  before: number; issued: number; request: string
}

export function watchGrants(admin: string, uid: string, child: string, update: (value?: Receipt) => void) {
  let stopped = false
  let stop: (() => void) | undefined
  const fail = () => { if (!stopped) update() }
  void verifiedDB(admin).then(db => {
    if (stopped) return
    stop = onSnapshot(doc(db, 'users', uid, 'passes', starKey(child)), { includeMetadataChanges: true }, snap => {
      if (stopped || snap.metadata.hasPendingWrites) return
      if (snap.metadata.fromCache || getPicbookAuth()?.currentUser?.uid !== admin) return fail()
      try { update(receipt(child, snap.data())) } catch { fail() }
    }, fail)
  }).catch(fail)
  return () => { stopped = true; stop?.() }
}

export function nextGrant(g: Grant, name: string, balance: number, previous: Receipt) {
  if (!Number.isSafeInteger(g.amount) || !validAmount(String(g.amount)) ||
      !/^[a-f0-9]{32}$/.test(g.request)) throw Error('amount')
  const total = g.issued + g.amount
  const ref = 'master:' + total + ':' + g.request
  if (logRows(previous.log).some(row => row.ref === ref)) return
  if (g.name !== name || previous.total !== g.issued || g.before !== balance ||
      !Number.isSafeInteger(total) || !Number.isSafeInteger(balance + g.amount)) throw Error('conflict')
  return { total, event: { kind: 'gift' as const, delta: g.amount, left: balance + g.amount, ref } }
}

// Only the selected child's grant entitlement is written. The family owns
// the study record and the wallet. Neither one is writable by the operator.
export async function giveStars(admin: string, g: Grant) {
  const db = await verifiedDB(admin)
  const category = starKey(g.child)
  const ref = doc(db, 'users', g.uid, 'passes', category)
  await runTransaction(db, async tx => {
    const [person, previous, role] = await Promise.all([
      tx.get(doc(db, 'users', g.uid)), tx.get(ref), tx.get(doc(db, 'admins', admin)),
    ])
    const actor = getPicbookAuth()?.currentUser
    if (!role.exists() || actor?.uid !== admin || actor.isAnonymous) throw Error('session')
    const data = person.data()
    const target = data && playerList(data).find(p => p.id === g.child)
    if (!target) throw Error('conflict')
    const prior = receipt(g.child, previous.data())
    const applied = data.wordverseV1[g.child].coinsV1?.masterTotal ?? 0
    if (!Number.isSafeInteger(applied) || applied < 0 || applied > prior.total) throw Error('conflict')
    const grant = nextGrant(g, target.name, target.balance + prior.total - applied, prior)
    if (!grant) return
    tx.set(ref, {
      category, source: 'masterStars', state: 'credited', total: grant.total,
      log: appendCoin(prior.log, grant.event, serverTimestamp()),
    })
  })
}
