import { useEffect, useRef, useState } from 'react'
import { completedWord, createWordVoice } from '../lib/wordVoice'
import { stopWelcome, subscribeWelcome, welcomeState } from '../lib/picbookWelcome'

const setting = 'bichum.picbook.readAlong.v1'

export function useWordVoice(id: string, sentence: string, target: string) {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(setting) === '1' } catch { return false }
  })
  const [unavailable, setUnavailable] = useState(false)
  const previous = useRef(0)
  const player = useRef<ReturnType<typeof createWordVoice> | undefined>(undefined)

  useEffect(() => {
    if (!id || !enabled) return
    const voice = createWordVoice(id, () => setUnavailable(true))
    player.current = voice
    const hide = () => { if (document.hidden) voice.stop() }
    const unsubscribe = subscribeWelcome(() => { if (welcomeState() === 'starting') voice.stop() })
    document.addEventListener('visibilitychange', hide)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', hide)
      voice.dispose()
      player.current = undefined
    }
  }, [id, enabled])

  useEffect(() => {
    previous.current = 0
    player.current?.stop()
    setUnavailable(false)
  }, [id, sentence, target])

  function onMatch(length: number) {
    const before = previous.current
    previous.current = length
    if (length && welcomeState() !== 'idle') stopWelcome()
    if (!player.current) return
    if (length < before) player.current.stop()
    player.current.unlock()
    const word = completedWord(target, before, length)
    if (word) player.current.read(word)
  }

  function toggle() {
    if (!enabled) stopWelcome()
    setUnavailable(false)
    setEnabled(!enabled)
    try { localStorage.setItem(setting, enabled ? '0' : '1') } catch { /* this lesson only */ }
  }
  const label = enabled ? '따라 읽기 끄기' : '따라 읽기 켜기'
  const button = (
    <button type="button" className="read-along" aria-pressed={enabled} aria-label={label}
      title={unavailable ? '한국어 음성을 불러오지 못했어요. 다시 켜 주세요.' : label}
      onMouseDown={e => e.preventDefault()} onClick={toggle}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z" />
        {enabled && <path d="m9 12 2 2 4-5" />}
      </svg>
      <span>{unavailable ? '음성 오류' : '따라 읽기'}</span>
    </button>
  )
  return { onMatch, button }
}
