import { useCallback, useRef, useState, type ChangeEvent, type CompositionEvent, type KeyboardEvent } from 'react'
import { isSentenceComplete, longestMatchingPrefix } from '../lib/typingMatch'

/** 세 입력 화면이 같은 원문을 공유한다. 조합 중에도 입력값을 정답으로 덮어쓰지 않는다. */
export function useTypingInput(target: string, onMatch?: (length: number) => void) {
  const [draft, setDraft] = useState('')
  const [composing, setComposing] = useState(false)
  const ime = useRef(false)
  const resetInput = useCallback(() => {
    ime.current = false
    setComposing(false)
    setDraft('')
  }, [])

  // A word button and the keyboard can contribute to the same draft.
  function writePrefix(length: number) {
    ime.current = false
    setComposing(false)
    const prefix = target.slice(0, length)
    setDraft(prefix)
    onMatch?.(prefix.length)
  }

  const field = {
    value: draft,
    onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
      if (e.key === 'Enter' && !e.nativeEvent.isComposing && !target.includes('\n')) {
        e.preventDefault()
      }
    },
    onCompositionStart() {
      ime.current = true
      setComposing(true)
    },
    onCompositionEnd(e: CompositionEvent<HTMLTextAreaElement>) {
      ime.current = false
      setComposing(false)
      setDraft(e.currentTarget.value)
      onMatch?.(longestMatchingPrefix(e.currentTarget.value, target).length)
    },
    onChange(e: ChangeEvent<HTMLTextAreaElement>) {
      const inProgress = ime.current || (e.nativeEvent as InputEvent).isComposing === true
      setComposing(inProgress)
      if (!inProgress) onMatch?.(longestMatchingPrefix(e.currentTarget.value, target).length)
      setDraft(e.currentTarget.value)
    },
  }
  return {
    field,
    resetInput,
    writePrefix,
    draft,
    composing,
    typed: longestMatchingPrefix(draft, target),
    complete: isSentenceComplete(draft, target, composing),
  }
}

export type TypingField = ReturnType<typeof useTypingInput>['field']
