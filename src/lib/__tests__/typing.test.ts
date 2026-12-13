import { describe, expect, it } from 'vitest'
import { isSentenceComplete, playbackTypedPrefix } from '../typingMatch'
import { createTypingStatsAccumulator, finalizeAccuracy, recordDraftDelta } from '../typingStats'

describe('한글 입력과 정답 판정', () => {
  const goal = '그림의 떡'
  it('초성으로 장면만 앞당기고 확정된 완전 일치만 정답으로 인정한다', () => {
    expect(playbackTypedPrefix('그림의 ㄸ', goal)).toBe(goal)
    expect(playbackTypedPrefix('그림의 xㄸ', goal)).toBe('그림의 ')
    for (const input of ['그림의 ㄸ', '그림의 떠', '그림의 땅', '그림의떡', '그림의 떡 ', '그림의 떡!']) {
      expect(isSentenceComplete(input, goal, false)).toBe(false)
    }
    expect(isSentenceComplete('', '', false)).toBe(false)
    expect(isSentenceComplete(goal, goal, true)).toBe(false)
    expect(isSentenceComplete(goal, goal, false)).toBe(true)
  })

  it('조합 시작부터 시간을 재고 확정된 글자만 한 번 채점한다', () => {
    let acc = createTypingStatsAccumulator()
    for (const draft of ['ㄸ', '떠', '떡']) {
      acc = recordDraftDelta(acc, '', draft, '떡', 100, true)
    }
    expect(acc).toMatchObject({ startedAt: 100, keystrokes: 0, errors: 0 })
    acc = recordDraftDelta(acc, '', '떡', '떡', 500)
    expect(acc).toMatchObject({ startedAt: 100, keystrokes: 1, errors: 0 })
    expect(finalizeAccuracy(acc)).toBe(100)
  })

  it('같은 초성의 오답을 고쳐도 오타가 사라지지 않고, 수정하지 않은 뒷글자는 다시 세지 않는다', () => {
    let acc = recordDraftDelta(createTypingStatsAccumulator(), '', '그림의 땅', goal)
    acc = recordDraftDelta(acc, '그림의 땅', '그림의 ', goal)
    acc = recordDraftDelta(acc, '그림의 ', goal, goal)
    expect(acc).toMatchObject({ keystrokes: 6, errors: 1 })
    expect(finalizeAccuracy(acc)).toBe(83)
    const mid = recordDraftDelta(createTypingStatsAccumulator(), '그림이 떡', goal, goal)
    expect(mid).toMatchObject({ keystrokes: 1, errors: 0 })
  })
})
