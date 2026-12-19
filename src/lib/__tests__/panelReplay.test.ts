// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCatalogItem } from '../../data/picbookCatalog'
import { usePanelReplay } from '../../hooks/usePanelReplay'
import { useTypingStats } from '../../hooks/useTypingStats'
import { isSentenceComplete } from '../typingMatch'
import type { SentenceBlock } from '../../types/pack'

const [first, second] = getCatalogItem('science-6')!.loadPack().sentences
const story = getCatalogItem('tortoise-and-hare')!.loadPack().sentences[0]
let root: ReturnType<typeof createRoot>
let replay: ReturnType<typeof usePanelReplay>
let stats: ReturnType<typeof useTypingStats>

function Player({ sentence, draft, composing, closing }: {
  sentence: SentenceBlock
  draft: string
  closing?: boolean
  composing: boolean
}) {
  const target = sentence.text
  replay = usePanelReplay(sentence, isSentenceComplete(draft, target, composing), closing)
  stats = useTypingStats({
    target, draft, typed: draft, composing, resetKey: sentence.id, finished: Boolean(replay),
  })
  return null
}

function render(sentence: SentenceBlock, draft = sentence.text, composing = false) {
  act(() => root.render(createElement(Player, { sentence, draft, composing })))
}

function tick(ms: number) {
  act(() => vi.advanceTimersByTime(ms))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  expect(vi.getTimerCount()).toBe(0)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('교과·동화 그림 반복', () => {
  it('정확히 완성한 뒤에만 첫 컷부터 반복하며 감상 시간은 타수에 더하지 않는다', () => {
    render(first, first.text.slice(0, -1))
    tick(1000)
    expect(replay).toBeNull()
    render(first, first.text + '가')
    expect(replay).toBeNull()
    render(first, first.text, true)
    expect(replay).toBeNull()
    render(first)
    const { cpm, elapsedSec } = stats
    expect(elapsedSec).toBe(1)
    for (let i = 0; i < 12; i++) {
      expect(replay?.charIndex).toBe(first.cues[i % 4].charIndex)
      tick(2000)
    }
    expect(stats).toMatchObject({ cpm, elapsedSec })
  })

  it('멈췄다가 이어 보고, 지우거나 다른 개념으로 이동하면 재생을 초기화한다', () => {
    render(first)
    tick(2000)
    act(() => replay!.toggle())
    tick(6000)
    expect(replay?.charIndex).toBe(first.cues[1].charIndex)
    act(() => replay!.toggle())
    tick(2000)
    expect(replay?.charIndex).toBe(first.cues[2].charIndex)
    render(first, first.text.slice(0, -1))
    expect(replay).toBeNull()
    render(first)
    expect(replay?.charIndex).toBe(0)
    tick(2000)
    render(second, '')
    expect(replay).toBeNull()
    render(second)
    tick(2000)
    expect(replay?.charIndex).toBe(second.cues[1].charIndex)
  })

  it('낭독을 따라 그림을 바꾸고 설명을 열면 일시 정지를 해제한다', () => {
    render(first)
    const position = first.cues[2].charIndex
    act(() => replay!.follow(position))
    tick(6000)
    expect(replay?.charIndex).toBe(position)
    act(() => replay!.toggle())
    expect(replay?.paused).toBe(true)
    act(() => root.render(createElement(Player, {
      sentence: first, draft: first.text, composing: false, closing: true,
    })))
    expect(replay?.paused).toBe(false)
    expect(replay?.charIndex).toBe(0)
    tick(2000)
    expect(replay?.charIndex).toBe(first.cues[1].charIndex)
  })

  it('동화도 한 문장의 네 장면을 순서대로 반복한다', () => {
    render(story)
    for (let i = 0; i <= 4; i++) {
      expect(replay?.charIndex).toBe(story.cues[i % 4].charIndex)
      tick(2000)
    }
  })

  it('한 장뿐인 문장에서는 자동 재생하지 않는다', () => {
    render({ ...first, cues: first.cues.slice(0, 1) })
    expect(replay).toBeNull()
  })
})
