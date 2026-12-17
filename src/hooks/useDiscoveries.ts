import { useEffect, useRef, useState } from 'react'
import { readerKey } from '../lib/familyProfile'
import { discover, rareReadings, syncCollection, type Discovery } from '../lib/discoveries'
import { enableChime, chime } from '../lib/discoverySound'
import type { MalbitLine } from '../lib/malbit'
import { useUserAccountStore } from '../state/userAccountStore'

export function useDiscoveries() {
  const uid = useUserAccountStore(s => readerKey(s.getActiveAccount()?.uid ?? 'guest'))
  const [notice, setNotice] = useState<{ items: Discovery[]; dialog?: HTMLDialogElement }>()
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem('picbook.chime') === 'off' } catch { return false }
  })
  const silent = useRef(muted)
  const active = useRef(false)
  const timer = useRef(0)
  useEffect(() => {
    active.current = true
    const sync = () => { void syncCollection(uid) }
    sync()
    window.addEventListener('online', sync)
    return () => {
      active.current = false
      window.removeEventListener('online', sync)
      window.clearTimeout(timer.current)
    }
  }, [uid])

  function find(terms: MalbitLine['terms'], correctLength?: number, dialog?: HTMLDialogElement) {
    const items = rareReadings(terms, correctLength)
    if (!items.length) return
    if (!muted) enableChime()
    void discover(uid, items).then(fresh => {
      if (!fresh.length || !active.current || uid !== readerKey(useUserAccountStore.getState().getActiveAccount()?.uid ?? 'guest')) return
      if (!silent.current) chime(fresh.some(f => f.grade === 10))
      setNotice({ items: fresh, dialog })
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setNotice(undefined), 1650)
    })
  }
  function toggleSound() {
    if (muted) enableChime()
    silent.current = !muted
    setMuted(!muted)
    try { localStorage.setItem('picbook.chime', muted ? 'on' : 'off') } catch { /* session only */ }
  }
  function openMeaning(terms: MalbitLine['terms'], dialog: HTMLDialogElement) {
    find(terms, undefined, dialog)
  }
  return { notice, muted, toggleSound, find, openMeaning }
}
