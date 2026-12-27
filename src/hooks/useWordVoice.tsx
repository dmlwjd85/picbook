import { useEffect, useRef, useState } from 'react'
import { completedWord, createWordVoice } from '../lib/wordVoice'
import { stopWelcome, subscribeWelcome, welcomeState } from '../lib/picbookWelcome'

const setting = 'bichum.picbook.readAlong.v1'

type Narration = {
  complete: boolean
  closing?: string
  paused?: boolean
  follow?: (position: number | null) => void
}

export function useWordVoice(id: string, sentence: string, target: string, options: Narration) {
  const { complete, closing, paused = false, follow } = options
  const line = complete ? closing ?? target : ''
  const track = closing ? undefined : follow
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(setting) !== '0' }
    catch { return true }
  })
  const [unavailable, setUnavailable] = useState(false)
  const previous = useRef(0)
  const previewing = useRef(false)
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
    previewing.current = false
    player.current?.stop()
    setUnavailable(false)
  }, [id, sentence, target])

  useEffect(() => {
    player.current?.setPaused(paused)
  }, [paused, enabled, id])

  useEffect(() => {
    const voice = player.current
    if (!voice || !line) return
    // Queue behind the final typed word. Opening a lesson replaces the story.
    voice.narrate(line, track)
    return () => voice.stop()
  }, [line, track, enabled, id, sentence])

  function repeat() {
    const voice = player.current
    if (!line || !voice) return
    stopWelcome()
    voice.stop()
    voice.narrate(line, track)
  }

  function onMatch(length: number) {
    const before = previous.current
    previous.current = length
    if (length && welcomeState() !== 'idle') stopWelcome()
    if (!player.current) return
    if (previewing.current || length < before) player.current.stop()
    previewing.current = false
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
  const listen = enabled && line && !paused ? (
    <button type="button" className="repeat-voice" onClick={repeat}
      aria-label={closing ? '설명 다시 듣기' : '문장 다시 듣기'}
      title={closing ? '설명 다시 듣기' : '문장 다시 듣기'}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4v6h6M4 10a8 8 0 1 1 2 8" />
        <path d="M11 10l4 3-4 3z" fill="currentColor" />
      </svg>
      <span>다시 듣기</span>
    </button>
  ) : null
  function preview() {
    const voice = player.current
    if (!voice || !target) return
    stopWelcome()
    voice.stop()
    voice.unlock()
    previewing.current = true
    voice.narrate(target)
  }
  return { onMatch, button, listen, preview: enabled ? preview : undefined }
}
