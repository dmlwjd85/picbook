import { Timestamp } from 'firebase/firestore'
import { row } from './membership'

export type Signal = { reader: string; source: '어휘' | '픽쳐북'; at: number }
export const idleTime = 90_000

// Only accept the small, typed signals emitted by lesson views. Sign-in times,
// imported journals and saved typing totals cannot activate the green light.
export function readSignals(value: unknown): Signal[] {
  const out: Signal[] = []
  for (const [key, raw] of Object.entries(row(value)).slice(-16)) {
    if (!/^[vp]_\d+_\d+_\d+$/.test(key)) continue
    const { reader, at } = row(raw)
    if (typeof reader !== 'string' || !/^(family|[a-f0-9]{32})$/.test(reader) || !(at instanceof Timestamp)) continue
    out.push({ reader, at: at.toMillis(), source: key[0] === 'v' ? '어휘' : '픽쳐북' })
  }
  return out
}

export function studying(signals: Signal[], now: number, reader?: string) {
  if (now <= 0) return ''
  const active = signals.filter(s => (!reader || reader === s.reader) &&
    s.at > now - idleTime && s.at <= now + 5000)
  return [...new Set(active.map(s => s.source))].join(' · ')
}
