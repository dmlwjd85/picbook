import { useEffect } from 'react'
import { getPicbookAuth } from '../lib/firebase'
import { playgroundReturn } from '../lib/playgroundEntry'

export function usePlaygroundReturn(search: string, session: string | null, loading: boolean) {
  const entry = playgroundReturn(search)
  const path = entry?.path
  useEffect(() => {
    if (!path || !session || loading || session.startsWith('local:')) return
    const auth = getPicbookAuth()
    if (!auth) return
    let active = true
    void auth.authStateReady().then(() => {
      if (active && auth.currentUser?.uid === session && !auth.currentUser.isAnonymous)
        window.location.replace(path)
    })
    return () => { active = false }
  }, [path, session, loading])
  return entry
}
