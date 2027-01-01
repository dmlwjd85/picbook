import { doc, FieldPath, onSnapshot, runTransaction, type DocumentSnapshot } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { activeChild, readers } from './familyProfile'
import { cacheReviews, decodeReviews, mergeReviews, reviewChange, reviewKey, type Entry } from './reviewState'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline'

export function watchReviews(owner: string, read: () => Entry[], notify: (status: SyncStatus) => void) {
  const [uid, child] = owner.split(':')
  const local = owner === 'guest' || owner.startsWith('local:')
  let live = true
  let server: Entry[] | undefined
  let stop: (() => void) | undefined
  let saving = false
  let initialized = false
  let retry = 0
  let generation = 0
  const path = new FieldPath('picbookReviewV2', child || 'family')
  const current = () => {
    const user = getPicbookAuth()?.currentUser
    return user?.uid === uid && !user.isAnonymous && activeChild(uid) === child
  }
  function remote(snap: DocumentSnapshot) {
    if (!current() || !snap.exists() || (child && !readers(snap.get('wordverseV1')).some(r => r.id === child)))
      throw Error('reader unavailable')
    return decodeReviews(snap.get(path))
  }
  function offline() {
    if (!live) return
    notify('offline')
    window.clearTimeout(retry)
    if (navigator.onLine) retry = window.setTimeout(connect, 30_000)
  }
  // Merge by sentence again inside the transaction. No account replacement,
  // even if another device or a sibling is writing to this document too.
  async function flush() {
    if (!live || saving) return
    if (!navigator.onLine || !current()) return offline()
    saving = true
    notify('syncing')
    try {
      const db = await getPicbookFirestore()
      if (!db || !current()) throw Error('session')
      const ref = doc(db, 'users', uid)
      const sent = await runTransaction(db, async tx => {
        const cloud = remote(await tx.get(ref))
        const merged = mergeReviews(cloud, read())
        const value = JSON.stringify(merged)
        if (JSON.stringify(cloud) !== value) tx.update(ref, path, value)
        return merged
      })
      saving = false
      if (live && current()) reconcile(sent)
    } catch {
      saving = false
      offline()
    }
  }
  function reconcile(cloud: Entry[]) {
    server = cloud
    const localRows = read()
    const merged = mergeReviews(cloud, localRows)
    const data = JSON.stringify(merged)
    if ((!initialized && merged.length) || data !== JSON.stringify(localRows)) cacheReviews(owner, merged)
    initialized = true
    if (data !== JSON.stringify(cloud)) void flush()
    else if (!saving) notify('synced')
    else notify('syncing')
  }
  function changed(event: Event) {
    if (event.type === 'storage' ? (event as StorageEvent).key !== reviewKey(owner)
      : (event as CustomEvent).detail !== owner) return
    if (local) return notify('local')
    notify(navigator.onLine ? 'syncing' : 'offline')
    if (!navigator.onLine) return
    if (server) reconcile(server)
    else void flush()
  }
  function connect() {
    if (!live) return
    const n = ++generation
    window.clearTimeout(retry)
    stop?.()
    if (!navigator.onLine) return offline()
    notify('syncing')
    // A cached snapshot may be the only reply on an unreliable connection.
    // Let the child practise locally, and retry once the network recovers.
    retry = window.setTimeout(offline, 10_000)
    void getPicbookFirestore().then(db => {
      if (!live || generation !== n) return
      if (!db || !current()) return offline()
      stop = onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, snap => {
        if (!live || generation !== n || snap.metadata.hasPendingWrites) return
        if (snap.metadata.fromCache) {
          if (!navigator.onLine || server) offline()
          return
        }
        window.clearTimeout(retry)
        try { reconcile(remote(snap)) } catch { offline() }
      }, offline)
    }).catch(offline)
  }
  window.addEventListener(reviewChange, changed)
  window.addEventListener('storage', changed)
  if (!local) {
    window.addEventListener('online', connect)
    window.addEventListener('offline', offline)
    connect()
  } else notify('local')
  return () => {
    live = false
    window.clearTimeout(retry)
    stop?.()
    window.removeEventListener('online', connect)
    window.removeEventListener('offline', offline)
    window.removeEventListener(reviewChange, changed)
    window.removeEventListener('storage', changed)
  }
}
