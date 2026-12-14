import { useEffect, useMemo, useState } from 'react'
import type { SentenceBlock } from '../types/pack'

const PANEL_MS = 2000

/** 입력이 끝난 개념의 그림만 반복한다. 실제 입력·채점 위치는 바꾸지 않는다. */
export function useConceptReplay(sentence: SentenceBlock | undefined, complete: boolean) {
  const panels = useMemo(() => {
    if (!complete || !sentence?.concept) return []
    const positions = sentence.cues
      .filter((cue) => cue.effects.some((effect) => effect.kind === 'layerImage'))
      .map((cue) => cue.charIndex)
    return [...new Set(positions)].sort((a, b) => a - b)
  }, [sentence, complete])

  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setIndex(0)
    setPaused(false)
  }, [panels])

  useEffect(() => {
    if (panels.length < 2 || paused) return
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % panels.length)
    }, PANEL_MS)
    return () => window.clearInterval(timer)
  }, [panels, paused])

  if (panels.length < 2) return null
  return {
    charIndex: panels[index] ?? 0,
    paused,
    toggle: () => setPaused((value) => !value),
  }
}
