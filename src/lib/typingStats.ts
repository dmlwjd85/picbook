import { longestMatchingPrefix } from './typingMatch'

// Stored speeds and public rankings share the limit in firestore.rules.
export const MAX_CPM = 1500

export type TypingStatsAccumulator = {
  startedAt: number | null
  keystrokes: number
  errors: number
  peakCorrect: number
  /** First mismatch per committed edit. Never retain the supplied characters. */
  missed: number[]
}

export type TypingStatsSnapshot = {
  /** 분당 타수(맞게 입력한 글자 기준) */
  cpm: number
  /** 0–100 — 제출 후에만 의미 있음 */
  accuracy: number
  /** 엔터·스페이스로 문장 제출 후 true */
  accuracySubmitted: boolean
  elapsedSec: number
  keystrokes: number
  errors: number
  typedChars: number
  targetChars: number
}

export function createTypingStatsAccumulator(): TypingStatsAccumulator {
  return {
    startedAt: null,
    keystrokes: 0,
    errors: 0,
    peakCorrect: 0,
    missed: [],
  }
}

/* 조합 중에는 시간만 재고, 확정된 입력의 바뀐 부분만 채점한다. */
export function recordDraftDelta(
  acc: TypingStatsAccumulator,
  prevDraft: string,
  nextDraft: string,
  target: string,
  now = Date.now(),
  composing = false,
): TypingStatsAccumulator {
  if (prevDraft === nextDraft) return acc

  const next = { ...acc }
  if (next.startedAt == null) next.startedAt = now

  if (composing) return next

  const start = longestMatchingPrefix(prevDraft, nextDraft).length
  let end = nextDraft.length
  let oldEnd = prevDraft.length
  while (end > start && oldEnd > start && nextDraft[end - 1] === prevDraft[oldEnd - 1]) {
    end--
    oldEnd--
  }
  for (let i = start; i < end; i++) {
    next.keystrokes++
    if (nextDraft[i] !== target[i]) next.errors++
  }
  const matched = longestMatchingPrefix(nextDraft, target).length
  // An extra letter can shift the rest of the sentence. Count that location
  // once, not every subsequent character typed before the child corrects it.
  if (matched >= start && matched < end && matched < nextDraft.length) {
    next.missed = [...acc.missed, Math.min(matched, target.length - 1)]
  }
  next.peakCorrect = Math.max(next.peakCorrect, matched)
  return next
}

/** 제출 시점 누적값으로 정확도 산출 */
export function finalizeAccuracy(acc: TypingStatsAccumulator): number {
  if (acc.keystrokes === 0) return 100
  return Math.min(100, Math.round(((acc.keystrokes - acc.errors) / acc.keystrokes) * 100))
}

/** 제출 직전 raw 한 번 더 반영(조합 종료 직후 draft와 동기화) */
export function recordSentenceSubmit(
  acc: TypingStatsAccumulator,
  prevDraft: string,
  submitRaw: string,
  target: string,
  now = Date.now(),
): { acc: TypingStatsAccumulator; accuracy: number } {
  const next = recordDraftDelta(acc, prevDraft, submitRaw, target, now)
  return { acc: next, accuracy: finalizeAccuracy(next) }
}

export function computeTypingStats(
  acc: TypingStatsAccumulator,
  typedChars: number,
  targetChars: number,
  submittedAccuracy: number | null,
  now = Date.now(),
): TypingStatsSnapshot {
  const elapsedMs = acc.startedAt != null ? Math.max(0, now - acc.startedAt) : 0
  const minutes = elapsedMs / 60000
  const cpm = minutes > 0 ? Math.round(typedChars / minutes) : 0

  return {
    // A pasted sentence can complete in one tick. Save the completion without a speed.
    cpm: cpm > 0 && cpm <= MAX_CPM ? cpm : 0,
    accuracy: submittedAccuracy ?? 100,
    accuracySubmitted: submittedAccuracy != null,
    elapsedSec: Math.round(elapsedMs / 1000),
    keystrokes: acc.keystrokes,
    errors: acc.errors,
    typedChars,
    targetChars,
  }
}

export function formatTypingStatsLine(stats: TypingStatsSnapshot): string {
  if (stats.keystrokes === 0) return ''
  if (!stats.accuracySubmitted) return `${stats.cpm}타/분`
  return `${stats.cpm}타/분 · 정확도 ${stats.accuracy}%`
}
