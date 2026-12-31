import { senseAttrs } from '../school/rarity'
import { useEffect, useRef, useState } from 'react'
import { approved, palette } from '../malbitFeed'

const meanings = [
  { roots: '水上', grades: [2, 1], text: '물 위에서 스키를 타요.' },
  { roots: '受賞', grades: [5, 9], text: '대회에서 상을 받았어요.' },
]

export function BichumFilterDemo() {
  const dialog = useRef<HTMLDialogElement>(null)
  const timers = useRef<number[]>([])
  const [selected, select] = useState(-1)

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(window.clearTimeout)
  }, [])

  function stop() {
    timers.current.forEach(window.clearTimeout)
    timers.current.length = 0
  }
  function show() {
    stop()
    select(-1)
    if (!dialog.current?.open) dialog.current?.showModal()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timers.current.push(
        window.setTimeout(() => select(0), 1050),
        window.setTimeout(() => select(1), 3770),
      )
    }
  }
  function word(index: number) {
    const { roots, grades } = meanings[index]
    const lit = selected >= index
    return (
      <button
        type="button"
        aria-pressed={selected === index}
        aria-label={index ? '뒤의 수상' : '앞의 수상'}
        onClick={() => { stop(); select(index) }}
      >
        {['수', '상'].map((syllable, i) => (
          <span key={i} {...(lit ? senseAttrs(syllable + roots[i], approved(syllable, roots[i])?.grade ?? grades[i]) : {})} style={{ color: lit ? approved(syllable, roots[i])?.color ?? palette[grades[i] - 1] : undefined }}>
            {syllable}
          </span>
        ))}
        <i aria-hidden="true" />
      </button>
    )
  }
  return (
    <>
      <button className="tg-try" onClick={show} aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" width="19" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" strokeLinecap="round" />
        </svg>
        비춤 필터로 보기
      </button>
      <dialog ref={dialog} className="tg-filter-demo" aria-labelledby="filter-demo-title" onClose={stop}
        onClick={(e) => { if (e.currentTarget === e.target) dialog.current?.close() }}>
        <section>
          <button type="button" aria-label="닫기" className="filter-demo-close" onClick={() => dialog.current?.close()}>×</button>
          <h2 id="filter-demo-title">두 번 나온 ‘수상’, 같은 뜻일까?</h2>
          <div className="filter-demo-text">{word(0)} 스키 대회에서 {word(1)}했어요.</div>
          <p aria-live="polite">{meanings[selected]?.text ?? '‘수상’을 하나씩 눌러 봐요.'}</p>
          <button className="tg-try" onClick={show}>처음부터 다시 보기</button>
        </section>
      </dialog>
    </>
  )
}
