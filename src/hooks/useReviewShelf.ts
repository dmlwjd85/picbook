import { useEffect, useMemo, useState } from 'react'
import { useReaderKey } from './useReadingPlace'
import { useAccessContext } from '../lib/bookAccess'
import { readReviews, reviewShelf } from '../lib/reviewBook'
import { reviewDay, untilTomorrow } from '../lib/reviewState'
import { watchReviews, type SyncStatus } from '../lib/reviewSync'
import { useTypingRecordStore } from '../state/typingRecordStore'

export function useReviewWatch(owner: string, enabled = true) {
  const [revision, set] = useState<{ owner: string; status: SyncStatus }>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!enabled) return
    return watchReviews(owner,
      () => readReviews(owner, useTypingRecordStore.getState().byUser[owner] ?? []),
      status => set({ owner, status }))
  }, [owner, enabled, attempt])
  return { revision, status: revision?.owner === owner ? revision.status : 'syncing' as const,
    reconnect: () => retry(n => n + 1) }
}

export function useReviewShelf() {
  const owner = useReaderKey()
  const access = useAccessContext()
  const sync = useReviewWatch(owner)
  const records = useTypingRecordStore(s => s.byUser[owner])
  const [today, setDay] = useState(() => reviewDay())
  useEffect(() => {
    const check = () => setDay(reviewDay())
    const timer = window.setTimeout(check, untilTomorrow() + 50)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [today])
  const shelf = useMemo(() => reviewShelf(owner, records ?? [], access, today),
    // The revision also covers other devices, tabs and local review-only rounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [owner, records, access, today, sync.revision])
  return { ...shelf, ...sync, owner, access }
}
