import { Timestamp } from 'firebase/firestore'
import { row } from './membership'

export type Signal = { reader: string; source: '어휘' | '픽쳐북'; at: number; day?: number }
export const idleTime = 90_000

// Only accept the small, typed signals emitted by lesson views. Sign-in times,
// imported journals and saved typing totals cannot activate the green light.
export function readSignals(value: unknown): Signal[] {
  const out: Signal[] = []
  for (const [key, raw] of Object.entries(row(value)).slice(-16)) {
    if (!/^[vp]_\d+_\d+_\d+$/.test(key)) continue
    const { reader, at, day } = row(raw)
    if (typeof reader !== 'string' || !/^(family|[a-f0-9]{32})$/.test(reader) || !(at instanceof Timestamp)) continue
    const vocab = key[0] === 'v'
    const current = vocab && typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= 365
    out.push({ reader, at: at.toMillis(), source: vocab ? '어휘' : '픽쳐북', ...(current ? { day } : {}) })
  }
  return out
}

export function studying(signals: Signal[], now: number, reader?: string) {
  if (now <= 0) return ''
  const active = signals.filter(s => (!reader || reader === s.reader) &&
    s.at > now - idleTime && s.at <= now + 5000)
  return [...new Set(active.map(s => s.source))].join(' · ')
}

// A device can be viewing a lesson before answering its first question.
// Never increase a saved result simply because a screen was opened.
export function liveDay(signals: Signal[], now: number, reader: string) {
  if (!now) return 0
  const latest = signals.filter(s => s.source === '어휘' && s.reader === reader &&
    s.at > now - idleTime && s.at <= now + 5000).sort((a, b) => b.at - a.at)[0]
  return latest?.day ?? 0
}
