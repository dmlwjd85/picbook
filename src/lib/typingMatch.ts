/** 입력이 목표 문장 앞부분과 얼마나 일치하는지 계산 */
export function longestMatchingPrefix(input: string, target: string): string {
  let i = 0
  const limit = Math.min(input.length, target.length)
  while (i < limit && input[i] === target[i]) i += 1
  return target.slice(0, i)
}

export function isSentenceComplete(raw: string, target: string, composing: boolean): boolean {
  return !composing && target.length > 0 && raw === target
}

const CHOSEONG = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const

const JAMO_CHO: Record<string, string> = Object.fromEntries(CHOSEONG.map((c) => [c, c]))

function choseongOfSyllable(ch: string): string | null {
  const c = ch.charCodeAt(0)
  if (c >= 0xac00 && c <= 0xd7a3) {
    return CHOSEONG[Math.floor((c - 0xac00) / 588)] ?? null
  }
  return JAMO_CHO[ch] ?? null
}

/* 초성 선행은 연출 전용이다. 앞에서 틀린 글자를 건너뛰지 않는다. */
export function playbackTypedPrefix(raw: string, target: string): string {
  const prefix = longestMatchingPrefix(raw, target)
  const i = prefix.length
  if (i >= target.length || raw.length !== i + 1) return prefix
  const cho = choseongOfSyllable(target[i])
  return cho && choseongOfSyllable(raw[i]) === cho ? target.slice(0, i + 1) : prefix
}

/** 타이핑·조합 중 글자 수(연출 큐·청크와 동일하게 draft 반영) */
export function playbackTypedLength(target: string, typed: string, draft: string): number {
  const raw = draft.length > typed.length ? draft : typed
  return playbackTypedPrefix(raw, target).length
}
