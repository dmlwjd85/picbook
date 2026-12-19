import { useEffect, useSyncExternalStore } from 'react'
import { enterPicbook, stopWelcome, subscribeWelcome, toggleWelcome, welcomeState } from '../lib/picbookWelcome'

export function PicbookWelcome({ dark = false }: { dark?: boolean }) {
  const state = useSyncExternalStore(subscribeWelcome, welcomeState)
  const playing = state === 'starting' || state === 'playing'
  useEffect(() => {
    const start = window.setTimeout(enterPicbook, 0)
    const hide = () => { if (document.hidden) stopWelcome() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearTimeout(start)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  return (
    <button type="button" onClick={toggleWelcome}
      aria-label={playing ? '환영 인사 멈추기' : '환영 인사 듣기'}
      title={playing ? '인사를 멈추고 다음부터 자동 재생 끄기' : '환영 인사 듣기'}
      className={'inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-bold transition sm:text-sm ' +
        (dark ? 'border-amber-200/55 bg-white/10 text-amber-100 hover:bg-white/20' :
          'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100')}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        {playing ? <path d="M4 8h3v9H4zm7-5h3v18h-3zm7 3h3v12h-3z"/> : <path d="M5 3v18l16-9z"/>}
      </svg>
      {playing ? '인사 멈추기' : state === 'error' ? '다시 시도' : '인사 듣기'}
    </button>
  )
}
