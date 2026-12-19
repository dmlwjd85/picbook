import { useEffect, useMemo, useState } from 'react'
import type { SentenceBlock } from '../types/pack'

const PANEL_MS = 2000

/** 입력이 끝난 문장의 그림만 반복한다. 실제 입력·채점 위치는 바꾸지 않는다. */
export function usePanelReplay(sentence: SentenceBlock | undefined, enabled: boolean, closing = false) {
  const panels = useMemo(() => {
    if (!enabled || !sentence) return []
    const positions = sentence.cues
      .filter((cue) => cue.effects.some((effect) => effect.kind === 'layerImage'))
      .map((cue) => cue.charIndex)
    return [...new Set(positions)].sort((a, b) => a - b)
  }, [sentence, enabled])

  const [spoken, follow] = useState<number | null>(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    follow(null)
    setIndex(0)
    setPaused(false)
  }, [panels, closing])

  useEffect(() => {
    if (panels.length < 2 || paused || spoken !== null) return
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % panels.length)
    }, PANEL_MS)
    return () => window.clearInterval(timer)
  }, [panels, paused, spoken])

  if (panels.length < 2) return null
  return {
    charIndex: spoken ?? panels[index] ?? 0,
    follow,
    paused,
    toggle: () => setPaused((value) => !value),
  }
}
