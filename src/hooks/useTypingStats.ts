import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  computeTypingStats,
  createTypingStatsAccumulator,
  recordDraftDelta,
  type TypingStatsAccumulator,
  type TypingStatsSnapshot,
  finalizeAccuracy,
} from '../lib/typingStats'

type Options = {
  target: string
  draft: string
  composing: boolean
  typed: string
  /** 문장·책 전환 시 초기화 */
  resetKey?: string
  /** false면 측정 중지(교훈 화면 등) */
  active?: boolean
  /** 완성 후 그림을 감상하는 동안 타수와 시간 고정 */
  finished?: boolean
}

export type TypingStatsResult = TypingStatsSnapshot & {
  /** 문장 완료 후 엔터·스페이스 — 이때 정확도 확정 */
  submitSentence: (raw: string) => void
  /** 지금 이 순간 제출한다면 나올 타수·정확도 (상태는 바꾸지 않는다) */
  peekResult: (raw: string) => { cpm: number; accuracy: number; missed: number[] }
}

/** 따라 쓰기 중 타수 실시간, 정확도는 제출 시에만 표시 */
export function useTypingStats({
  target,
  draft,
  composing,
  typed,
  resetKey,
  active = true,
  finished = false,
}: Options): TypingStatsResult {
  const [acc, setAcc] = useState<TypingStatsAccumulator>(() => createTypingStatsAccumulator())
  const [submittedAccuracy, setSubmittedAccuracy] = useState<number | null>(null)
  const prevDraftRef = useRef('')
  const accRef = useRef(acc)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const fresh = createTypingStatsAccumulator()
    accRef.current = fresh
    setAcc(fresh)
    setSubmittedAccuracy(null)
    prevDraftRef.current = ''
    setNow(Date.now())
  }, [resetKey, target])

  useEffect(() => {
    if (!active) return
    if (finished) {
      setNow(Date.now())
      return
    }
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [active, finished])

  useEffect(() => {
    if (!active || !target.length) return
    const next = recordDraftDelta(accRef.current, prevDraftRef.current, draft, target, Date.now(), composing)
    if (!composing) prevDraftRef.current = draft
    accRef.current = next
    setAcc(next)
  }, [draft, target, active, composing])

  const peekResult = useCallback(
    (raw: string) => {
      const at = Date.now()
      const finalAcc = recordDraftDelta(accRef.current, prevDraftRef.current, raw, target, at)
      const accuracy = finalizeAccuracy(finalAcc)
      return { cpm: computeTypingStats(finalAcc, raw.length, target.length, accuracy, at).cpm, accuracy, missed: finalAcc.missed }
    },
    [target],
  )

  const submitSentence = useCallback(
    (raw: string) => {
      setSubmittedAccuracy(peekResult(raw).accuracy)
      if (!finished) setNow(Date.now())
    },
    [peekResult, finished],
  )

  const snapshot = useMemo(
    () => computeTypingStats(acc, typed.length, target.length, finished ? finalizeAccuracy(acc) : submittedAccuracy, now),
    [acc, typed.length, target.length, finished, submittedAccuracy, now],
  )

  return useMemo(
    () => ({
      ...snapshot,
      submitSentence,
      peekResult,
    }),
    [snapshot, submitSentence, peekResult],
  )
}
