import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { idleTime, readSignals, studying } from '../studyStatus'

const now = 1_800_000_000_000
const a = '1'.repeat(32)
const b = '2'.repeat(32)
const at = Timestamp.fromMillis(now)

describe('member study activity', () => {
  it('distinguishes siblings and counts concurrent tabs once per service', () => {
    const signals = readSignals({
      v_1_2_3: { reader: a, at },
      v_3_2_1: { reader: a, at },
      p_4_5_6: { reader: b, at },
      p_1_2_3: { reader: 'family', at },
    })
    expect(studying(signals, now, a)).toBe('어휘')
    expect(studying(signals, now, b)).toBe('픽쳐북')
    expect(studying(signals, now, 'family')).toBe('픽쳐북')
    expect(studying(signals, now)).toBe('어휘 · 픽쳐북')
  })

  it('expires stale lamps even without another database write', () => {
    const signals = readSignals({ v_1_2_3: { reader: b, at } })
    expect(studying(signals, now + idleTime - 1)).toBe('어휘')
    expect(studying(signals, now + idleTime)).toBe('')
    expect(studying(signals, now - 60_000)).toBe('')
    expect(studying(signals, 0)).toBe('')
  })

  it('ignores sign-in, imported progress, unknown readers and malformed dates', () => {
    expect(readSignals({ updatedAt: at, lastLogin: at, studyLastV1: at,
      v_1_3_2: { reader: 'someone', at }, p_1_3_2: { reader: b, at: now },
      x_1_2_3: { reader: a, at }, v_3_4_5: null })).toEqual([])
    expect(readSignals(undefined)).toEqual([])
  })
})
