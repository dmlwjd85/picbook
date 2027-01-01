import { useEffect, useRef, useState } from 'react'
import { stopWelcome } from '../lib/picbookWelcome'
import { createWordVoice } from '../lib/wordVoice'

export function useLineVoice() {
  const player = useRef<{ id: string; voice: ReturnType<typeof createWordVoice> } | undefined>(undefined)
  const [error, setError] = useState(false)
  useEffect(() => {
    const hide = () => { if (document.hidden) player.current?.voice.stop() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      player.current?.voice.dispose()
      player.current = undefined
    }
  }, [])
  function listen(id: string, text: string) {
    stopWelcome()
    setError(false)
    if (player.current?.id !== id) {
      player.current?.voice.dispose()
      player.current = { id, voice: createWordVoice(id, () => setError(true)) }
    }
    const { voice } = player.current
    voice.stop()
    voice.unlock()
    voice.narrate(text)
  }
  return { listen, error }
}
