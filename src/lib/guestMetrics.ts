export type Observation = {
  first: number
  seen: number
  day: number
  done: number
  outcome?: 'signup' | 'login'
}
const dayMs = 86400000
const kst = 9 * 3600000
export function periodStart(now: number, days: number) {
  return (Math.floor((now + kst) / dayMs) - days + 1) * dayMs - kst
}

export function summarizeGuests(rows: Observation[], now: number, days: number) {
  const start = periodStart(now, days)
  let total = 0,
    guests = 0,
    active = 0,
    first = 0,
    signed = 0,
    login = 0,
    highest = 0,
    finished = 0
  const progress = new Map<number, { count: number; completed: number }>()
  for (const row of rows) {
    if (
      row.seen < start ||
      !Number.isFinite(row.seen) ||
      !Number.isFinite(row.first) ||
      row.first > row.seen ||
      !Number.isInteger(row.day) ||
      row.day < 0 ||
      row.day > 99 ||
      !Number.isInteger(row.done) ||
      row.done < 0 ||
      row.done > row.day
    )
      continue
    total++
    if (row.first >= start) {
      first++
      if (row.outcome === 'signup') signed++
      if (row.outcome === 'login') login++
    }
    if (row.outcome) continue
    guests++
    if (row.seen >= now - 90000) active++
    highest = Math.max(highest, row.day)
    finished = Math.max(finished, row.done)
    const bin = progress.get(row.day) ?? { count: 0, completed: 0 }
    bin.count++
    if (row.day && row.done === row.day) bin.completed++
    progress.set(row.day, bin)
  }
  return {
    total,
    guests,
    active,
    highest,
    finished,
    first,
    signed,
    login,
    rate: first ? ((100 * signed) / first).toFixed(1) + '%' : '—',
    bins: [...progress].sort(([a], [b]) => a - b),
  }
}
