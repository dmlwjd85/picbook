import { useEffect } from 'react'
import { getPicbookAuth } from '../lib/firebase'
import { fromDiary } from '../diary/model'

// Do not follow a caller-supplied return URL. Wait for profile creation and Auth.
export function useDiaryReturn(search: string, session: string | null, busy: boolean) {
  const diary = fromDiary(search)
  useEffect(() => {
    if (!diary || busy || !session || session.startsWith('local:')) return
    const auth = getPicbookAuth()
    if (!auth) return
    let live = true
    void auth.authStateReady().then(() => {
      if (live && auth.currentUser?.uid === session && !auth.currentUser.isAnonymous)
        location.replace('/diary/')
    })
    return () => {
      live = false
    }
  }, [diary, busy, session])
  return diary
}
