import { useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { watchPasses } from '../lib/passes'
import { getPicbookAuth } from '../lib/firebase'
import { watchSelected } from '../lib/attendance'
import { chooseReader } from '../lib/familyProfile'
import { usePlaySessionStore } from '../state/playSessionStore'
import { runV1AccountMigration } from '../lib/runV1AccountMigration'
import { initCloudSyncSubscriptions } from '../lib/scheduleCloudPush'
import { useBookEditStore } from '../state/bookEditStore'
import { useCustomPicbookStore } from '../state/customPicbookStore'
import { useMasterAuthStore } from '../state/masterAuthStore'
import { usePicbookTimelineStore } from '../state/picbookTimelineStore'
import { useTypingRecordStore } from '../state/typingRecordStore'
import { useUserAccountStore } from '../state/userAccountStore'

type PersistStore = {
  persist: {
    hasHydrated: () => boolean
    onFinishHydration: (fn: () => void) => () => void
  }
}

function waitForHydration(store: PersistStore): Promise<void> {
  return new Promise((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve()
      return
    }
    const unsub = store.persist.onFinishHydration(() => {
      unsub()
      resolve()
    })
  })
}

/** localStorage·Firebase 로그인 복원 전에 로그인 화면으로 튕기지 않도록 대기 */
export function PersistGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [ready, setReady] = useState(false)
  const uid = useUserAccountStore((s) => s.sessionKey)
  useEffect(() => {
    if (!ready || !uid || uid.startsWith('local:')) return
    let release = watchSelected(uid)
    const switchChild = () => {
      release()
      release = watchSelected(uid)
    }
    window.addEventListener('bichum:reader-change', switchChild)
    return () => {
      window.removeEventListener('bichum:reader-change', switchChild)
      release()
    }
  }, [ready, uid])
  useEffect(() => {
    if (!ready || !uid || uid.startsWith('local:')) return
    let live = true
    const listener = watchPasses(uid, (passes) => {
      if (
        live &&
        getPicbookAuth()?.currentUser?.uid === uid &&
        useUserAccountStore.getState().sessionKey === uid
      )
        useUserAccountStore.setState({ passes })
    })
    return () => {
      live = false
      void listener.then((close) => close())
    }
  }, [ready, uid])

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      waitForHydration(useUserAccountStore),
      waitForHydration(useMasterAuthStore),
      waitForHydration(usePicbookTimelineStore),
      waitForHydration(useCustomPicbookStore),
      waitForHydration(useBookEditStore),
      waitForHydration(useTypingRecordStore),
    ]).then(async () => {
      try {
        await runV1AccountMigration()
      } catch (e) {
        console.warn('[비춤 픽쳐북] 예전 계정 이전 실패', e)
      }
      await useUserAccountStore.getState().syncAuthSession()
      initCloudSyncSubscriptions()
      await Promise.all([
        useCustomPicbookStore.getState().syncFromCloud(),
        useBookEditStore.getState().syncFromCloud(),
      ])
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const auth = ready && getPicbookAuth()
    if (!auth) return
    // A logout in 비춤 also ends a 비춤 픽쳐북 session already open in another tab.
    const check = () => {
      const uid = useUserAccountStore.getState().sessionKey
      if (uid && !uid.startsWith('local:') && auth.currentUser?.uid !== uid) {
        chooseReader(uid)
        usePlaySessionStore.getState().clearSession()
        useUserAccountStore.setState({ sessionKey: null, isAdmin: false, passes: [] })
      }
    }
    const stop = onAuthStateChanged(auth, check)
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', resume)
    return () => {
      stop()
      window.removeEventListener('pageshow', resume)
    }
  }, [ready])

  if (!ready) {
    return (
      fallback ?? (
        <div className="flex min-h-[100dvh] items-center justify-center bg-stone-100 text-sm text-stone-600">
          불러오는 중…
        </div>
      )
    )
  }

  return children
}
