import { createPortal } from 'react-dom'
import { useRef, useState, type ReactNode } from 'react'
import { starAt, ink, type MalbitLine } from '../lib/malbit'

/** 검수한 위치만 낱말 단위로 묶는다. 조사와 어미는 입력 위치를 그대로 유지한다. */
export type OpenMeaning = (terms: MalbitLine['terms'], dialog: HTMLDialogElement) => void

export function MalbitText({ line, children, onOpen }: { line: MalbitLine; children: ReactNode[]; onOpen?: OpenMeaning }) {
  const [position, setSelected] = useState<number>()
  const selected = line.terms.find(term => term.at === position)
  const dialog = useRef<HTMLDialogElement>(null)
  const content: ReactNode[] = []
  let cursor = 0
  for (const term of line.terms) {
    const { at, word } = term
    content.push(...children.slice(cursor, at))
    cursor = at + word.length
    content.push(
      <button
        type="button"
        className="malbit-word pointer-events-auto"
        key={at}
        aria-label={word + (term.provisional ? ' 추천 뜻 보기' : ' 뜻 보기')}
        style={term.provisional ? { textDecoration: 'underline dotted', textUnderlineOffset: '0.25em', borderBottom: 'none' } : undefined}
        aria-haspopup="dialog"
        onClick={() => {
          setSelected(at)
          dialog.current?.showModal()
          if (dialog.current) onOpen?.([term], dialog.current)
        }}
      >
        {children.slice(at, cursor)}
      </button>,
    )
  }
  return (
    <>
      {content}
      {children.slice(cursor)}
      {createPortal(<dialog
        ref={dialog}
        aria-label="낱말 뜻"
        className="malbit-dialog pointer-events-auto m-auto w-[min(22rem,90vw)] rounded-2xl bg-stone-900 p-5 text-left text-base leading-relaxed text-stone-100 backdrop:bg-black/60"
        onClose={() => setSelected(undefined)}
      >
        {!selected && position != null && <button type="button" onClick={() => dialog.current?.close()}>뜻이 변경되었습니다. 닫기</button>}
        {selected && (
          <>
            <h3 className="mb-2 text-2xl font-bold">
              {Array.from(selected.word, (ch, i) => <span key={i} {...starAt(line, selected.at + i)} style={ink(selected.parts[i]?.color)}>{ch}</span>)}
            </h3>
            {selected.suggested && <small className="text-amber-200">비춤 사전 · {selected.provisional ? '먼저 추천한 뜻' : '문맥으로 찾은 뜻'}</small>}
            <p>{selected.definition}</p>
            {selected.parts.map((part, i) => part && (
              <div key={i} className="mt-3 border-t border-white/15 pt-2">
                {part.meaning} <strong {...starAt(line, selected.at + i)} style={ink(part.color)}>{part.ch}</strong>
                {part.links.length > 0 && <div className="text-sm text-stone-300">연결 낱말 · {part.links.join(' · ')}</div>}
              </div>
            ))}
            <button type="button" className="mt-5 w-full rounded-xl bg-amber-200 py-2 font-bold text-stone-900"
              onClick={() => dialog.current?.close()}>닫기</button>
          </>
        )}
      </dialog>, document.body)}
    </>
  )
}
