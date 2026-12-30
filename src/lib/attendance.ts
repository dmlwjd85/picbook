import { loadReaders } from './familyCloud'
import { activeChild } from './familyProfile'
import { getPicbookAuth, getPicbookFirestore } from './firebase'
import { creditVisit, watchVisits } from './dailyStars'

export async function collectDaily(uid: string, id: string, day?: () => number) {
  const auth = getPicbookAuth()
  const db = await getPicbookFirestore()
  if (!auth || !db) throw Error('offline')
  return creditVisit(db, auth, uid, id, day)
}

// With siblings, wait for the family to choose. Never infer a recipient
// from a profile opened by the master in the member dashboard.
export function watchSelected(uid: string) {
  if (!uid || uid.startsWith('local:') || /^\/(?:admin|picbook\/(?:members|stats))(?:\/|$)/.test(location.pathname))
    return () => {}
  return watchVisits(async day => {
    let id = activeChild(uid)
    if (!id) {
      try {
        if (sessionStorage.getItem('malbit:child:' + uid) === 'preview') return
      } catch { return }
      const children = await loadReaders(uid)
      if (children.length !== 1 || activeChild(uid)) return
      id = children[0].id
    }
    await collectDaily(uid, id, day)
  })
}
