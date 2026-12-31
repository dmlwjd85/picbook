import { MalbitText, type OpenMeaning } from './MalbitText'
import { starAt, ink, type MalbitLine } from '../lib/malbit'
import { useLayoutEffect, useRef } from 'react'

export type SentencePrompt = {
  line?: MalbitLine
  onOpen?: OpenMeaning
  target: string
  draft: string
  committed: string
  focusWord?: { start: number; end: number }
}

type Props = SentencePrompt & {
  /** 연출 위(밝은 글자) / 입력 패널(어두운 글자) */
  variant?: 'stage' | 'panel'
  className?: string
}

/** 따라 쓸 목표 문장 — 입력 위치와 보이는 영역에 맞춰 현재 글자를 표시 */
export function PlayTargetSentence({
  target,
  line,
  onOpen,
  draft,
  committed,
  focusWord,
  variant = 'panel',
  className = '',
}: Props) {
  const display = draft.length >= committed.length ? draft : committed
  const isStage = variant === 'stage'
  const scrollRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const row = scrollRef.current
    if (!isStage || !row) return
    // Keep the current syllable visible without scrolling the whole page
    // (which would pan the keyboard and the illustration on iOS).
    const reveal = () => {
      const caret = caretRef.current
      if (!caret) return
      const box = row.getBoundingClientRect()
      const mark = caret.getBoundingClientRect()
      if (mark.left < box.left + 12) row.scrollLeft -= box.left + 12 - mark.left
      else if (mark.right > box.right - 12) row.scrollLeft += mark.right - box.right + 12
      if (mark.top < box.top) row.scrollTop -= box.top - mark.top + 3
      else if (mark.bottom > box.bottom - 3) row.scrollTop += mark.bottom - box.bottom + 3
    }
    reveal()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(reveal)
    observer.observe(row)
    return () => observer.disconnect()
  }, [display.length, isStage, target])

  const textCls = isStage
    ? 'whitespace-nowrap text-[clamp(0.82rem,3.4vw,1.12rem)] font-bold leading-none tracking-tight'
    : 'text-center text-[clamp(0.9rem,4vw,1.2rem)] font-bold leading-relaxed tracking-tight text-stone-900'

  const letters = target.split('').map((ch, i) => {
    // The hint belongs to the printed sentence. Progress and mistakes use the underline.
    const color = line?.marks.get(i)
    const typedCh = display[i]
    let cls = isStage ? 'text-white/40' : 'text-stone-300'
    if (typedCh !== undefined) {
      if (typedCh !== ch) cls = 'text-red-400 underline decoration-red-400'
      else if (!line) cls = isStage ? 'text-amber-100' : 'text-stone-900'
    } else if (i === display.length) {
      cls = isStage
        ? 'text-white underline decoration-amber-300 decoration-2 underline-offset-[0.22em]'
        : 'text-stone-500 underline decoration-amber-600 decoration-2 underline-offset-[0.2em]'
    }
    const isCaret = i === display.length
    return (
      <span
        key={`${i}-${ch}`}
        {...starAt(line, i)}
        ref={isCaret ? caretRef : undefined}
        className={cls}
        data-review-word={focusWord && i >= focusWord.start && i < focusWord.end ? '' : undefined}
        style={{
          ...ink(color, !isStage),
          textShadow: isStage
            ? '0 0 10px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,1)'
            : undefined,
        }}
      >
        {ch}
      </span>
    )
  })
  const chars = (
    <p className={textCls} aria-label="따라 쓸 문장">
      {line ? <MalbitText key={target} line={line} onOpen={onOpen}>{letters}</MalbitText> : letters}
    </p>
  )

  if (!isStage) {
    return (
      <div className={`play-target-sentence relative z-20 rounded-xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm ${className}`}>
        {chars}
      </div>
    )
  }

  return (
    <div
      className={`play-target-sentence play-target-sentence--stage pointer-events-none w-full ${className}`}
    >
      <div
        ref={scrollRef}
        className="overflow-x-auto overflow-y-hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="inline-flex min-w-full justify-start px-1 py-0.5">{chars}</div>
      </div>
    </div>
  )
}
