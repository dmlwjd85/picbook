import { useEffect, useState, useSyncExternalStore } from 'react'
import { doc, FieldPath, onSnapshot, runTransaction } from 'firebase/firestore'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { activeChild } from '../../lib/familyProfile'
import { getPicbookAuth, getPicbookFirestore } from '../../lib/firebase'
import { planetProfile, planetReader } from '../../lib/planetShelf'

function subscribe(refresh: () => void) {
  window.addEventListener('bichum:reader-change', refresh)
  return () => window.removeEventListener('bichum:reader-change', refresh)
}

export function PlanetShelf({ uid }: { uid?: string }) {
  const id = useSyncExternalStore(subscribe, () => activeChild(uid))
  const [params] = useSearchParams()
  const open = params.get('planetBook') === '1'
  const navigate = useNavigate()
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!uid || !id) return
    let live = true
    let unsubscribe: (() => void) | undefined
    let close: (() => void) | undefined
    let ticket = 0
    let generation = ''
    const current = () => live && activeChild(uid) === id && getPicbookAuth()?.currentUser?.uid === uid
    const clear = () => {
      ticket++
      close?.()
      close = undefined
    }
    const fail = () => {
      clear()
      if (live) setStatus('error')
    }
    setStatus('loading')
    void getPicbookFirestore().then(db => {
      if (!db || !current()) return fail()
      const ref = doc(db, 'users', uid)
      unsubscribe = onSnapshot(ref, async snap => {
        if (!current()) return fail()
        const child = planetProfile(snap.get('wordverseV1'), id)
        if (!child) {
          clear()
          setStatus('locked')
          return
        }
        setStatus('ready')
        if (!open) return
        const source = Object.hasOwn(child, 'bookV2') ? 'bookV2' : 'book'
        if (close && generation === source) return
        clear()
        generation = source
        const request = ticket
        try {
          const mount = await planetReader()
          if (!current() || request !== ticket) return
          close = mount(child, () => {
            if (current() && request === ticket) navigate('/bookshelf', { replace: true })
          }, async ({ at, text, picture }) => {
            if (!current() || request !== ticket || !navigator.onLine ||
                !text.trim() || text.length > 240 || !Number.isSafeInteger(at)) throw Error('letter')
            return runTransaction(db, async tx => {
              const latest = await tx.get(ref)
              const profile = planetProfile(latest.get('wordverseV1'), id)
              if (!current() || request !== ticket || !profile || !Object.hasOwn(profile, source))
                throw Error('session')
              if (profile.parentSent) return 'exists' as const
              tx.update(ref, new FieldPath('wordverseV1', id, 'parentLetterV1'),
                { source, at, text, picture })
              return 'sent' as const
            })
          })
        } catch {
          if (request === ticket) fail()
        }
      }, fail)
    }).catch(fail)
    return () => {
      live = false
      unsubscribe?.()
      clear()
    }
  }, [uid, id, open, navigate, attempt])

  const ready = uid && id && status === 'ready'
  if (!ready && !open) return null
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/40 bg-gradient-to-r from-indigo-950 to-purple-950 px-5 py-4 text-amber-50">
      <div>
        <p className="text-xs font-bold tracking-widest text-amber-200">✦ 워드버스 · 100일 기념판</p>
        <h2 className="mt-1 text-xl font-bold">나의 100일 그림책</h2>
        <p className="mt-1 text-sm text-indigo-100">
          {ready ? '내가 고른 낱말과 행성 친구에게 보낸 편지로 만든 책이야.'
            : !id ? '워드버스에서 책의 주인공을 선택해 줘.'
            : status === 'locked' ? '1~100일 차 탐험을 모두 마치고 계정에 저장하면 여기에 책이 생겨.'
            : status === 'error' ? '지금은 책을 열 수 없어. 연결을 확인해 줘.' : '우리 별을 찾고 있어…'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
        {ready && <Link to="/bookshelf?planetBook=1" className="rounded-xl bg-amber-200 px-4 py-3 text-indigo-950">책 펼치기</Link>}
        {status === 'error' && id && <button onClick={() => setAttempt(n => n + 1)}>다시 시도</button>}
        <a href="/wordverse/?planet=1&album=1" className="py-3 underline">추억 앨범</a>
      </div>
    </div>
  )
}
