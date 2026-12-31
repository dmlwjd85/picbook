import { buildDigest, DAY } from '../../functions/dailyMetrics.mjs'
import { activity, available, type Room, type Seat } from './classroom'
import { logRows, type CoinEvent } from './coinLog'
import { gameName, voyageTitle } from './coinStatement'
import { summarizeGuests, type Observation } from './guestMetrics'
import { numeric, percent, row, summarizeFamily } from './membership'
import { koreaDay } from './roundCoins'
import { giftRef } from './starGifts'

// Counts for the master only. Nothing here keeps a name, an account or an answer:
// each family is reduced to days and totals before a chart sees it.
export const spans = [7, 30, 90] as const
export const logDays = 30 // coinLog and guestStudyV1 keep a rolling month
export const history = 2 * Math.max(...spans)
const paused = 14 * DAY
const on = (date: string) => koreaDay(Date.parse(date))
// The first Korean day of each log. Earlier days are unknown, not zero.
export const logStart = on('2026-12-27')
export const guestStart = on('2026-12-24')
export const dayStart = (day: number) => day * DAY - 9 * 3600_000

type Event = { day: number; hour: number } & Pick<CoinEvent, 'kind' | 'ref' | 'delta'>
type Child = {
  study: number[]
  first: number
  events: Event[]
  balance: number
  reached: number
  learned: boolean
  last: number
  typed: number
}
export type Family = { joined: number; written: number; children: Child[] }
export type Order = { id: string; data: Record<string, unknown> }
export type Loaded = {
  at: number
  families: Family[]
  // undefined = this part could not be read. The other cards still work.
  guests?: Observation[]
  sales?: Order[]
  refunds?: Order[]
  coupons?: { day: number; used: boolean }[]
  rooms?: Room[]
  seats?: Seat[]
}

export function familyFacts(data: Record<string, unknown>, now: number): Family {
  const today = koreaDay(now)
  const known = (day: unknown): day is number => Number.isSafeInteger(day) && Number(day) > 0 && Number(day) <= today
  const m = summarizeFamily('', data)
  const joined = koreaDay(Date.parse(m.joined))
  return {
    joined: known(joined) ? joined : 0,
    written: m.written,
    children: m.people.map((c) => {
      const raw = row(row(data.wordverseV1)[c.id])
      const { studyStartV1 } = row(row(Object.hasOwn(raw, 'bookV2') ? raw.bookV2 : raw.book).week)
      const study = c.progress.studyDays.filter(known)
      return {
        study,
        // The rolling history drops days after a year. The start window keeps the first one.
        first: Math.min(...study, ...(Array.isArray(studyStartV1) ? studyStartV1.filter(known) : [])),
        events: logRows(c.coinLog, today).map(({ at, kind, ref, delta }) => {
          const day = koreaDay(at.seconds * 1000)
          return { day, hour: Math.floor((at.seconds * 1000 - dayStart(day)) / 3600_000), kind, ref, delta }
        }),
        balance: c.balance,
        reached: c.progress.reached,
        learned: c.learned,
        last: c.lastStudy,
        typed: numeric(c.last),
      }
    }),
  }
}

export type Series = { day: number; value: number | null }[]
export type Metric = { total: number; today: number; before?: number; series: Series }

export function siteStats(source: Loaded, span: number, now = source.at) {
  const today = koreaDay(now)
  const { families } = source
  const children = families.flatMap((f) => f.children)
  const range = (length: number) => Array.from({ length }, (_, i) => today - length + 1 + i)
  const logs = Math.min(span, logDays)

  // A comparison is shown only when every earlier day was recorded and is still kept.
  function metric(length: number, since: number, kept: number, count: (from: number, to: number) => number): Metric {
    const from = today - length + 1
    const comparable = from - length >= since && 2 * length <= kept
    return {
      total: count(from, today),
      today: count(today, today),
      ...(comparable && { before: count(from - length, from - 1) }),
      series: range(length).map((day) => ({ day, value: day < since ? null : count(day, day) })),
    }
  }
  const between = (day: number, from: number, to: number) => day >= from && day <= to
  const kids = (days: (c: Child) => number[]) => (from: number, to: number) =>
    children.filter((c) => days(c).some((day) => between(day, from, to))).length
  const isPlay = (e: Event) => e.kind === 'play' || e.kind === 'free'
  const starts = children.map((c) => c.first).filter(Number.isFinite)

  const study = metric(span, Math.min(...starts), 366, kids((c) => c.study))
  const visits = metric(logs, logStart, logDays, kids((c) => c.events.filter((e) => e.kind === 'daily').map((e) => e.day)))
  const plays = metric(logs, logStart, logDays, (from, to) =>
    children.reduce((n, c) => n + c.events.filter((e) => isPlay(e) && between(e.day, from, to)).length, 0))
  const joins = metric(span, Math.min(...families.map((f) => f.joined).filter(Boolean)), Infinity,
    (from, to) => families.filter((f) => between(f.joined, from, to)).length)

  const start = today - logs + 1
  const games = new Map<string, { name: string; plays: number; kids: number }>()
  const stars = { daily: 0, lesson: 0, voyage: 0, gold: 0, gift: 0, used: 0, held: 0 }
  const hours: number[] = Array(24).fill(0)
  let lessons = 0
  for (const c of children) {
    stars.held += c.balance
    const played = new Set<string>()
    const seen = new Set<number>()
    for (const e of c.events) {
      if (e.day < start) continue
      if (isPlay(e)) {
        const name = gameName(e.ref)
        const game = games.get(name) ?? { name, plays: 0, kids: 0 }
        game.plays++
        if (!played.has(name)) game.kids++
        played.add(name)
        games.set(name, game)
        stars.used -= Math.min(0, e.delta)
      }
      if (e.kind === 'daily') stars.daily += e.delta
      if (e.kind === 'lesson') {
        stars.lesson += e.delta
        lessons += e.delta
      }
      if (e.kind === 'gift' && e.ref === 'voyage/gold') {
        stars.gold += e.delta
      } else if (e.kind === 'gift' && voyageTitle(e.ref)) {
        stars.voyage += e.delta
      } else if (e.kind === 'gift') {
        // A family's own transfer is not a new star.
        if (giftRef.test(e.ref)) stars.gift += e.delta
        continue
      }
      // One child counts once an hour, however many rounds are finished in it.
      const slot = e.day * 24 + e.hour
      if (!seen.has(slot)) hours[e.hour]++
      seen.add(slot)
    }
  }

  // Same rule as 비춤 어휘's return rate: studied again on exactly that date.
  const returns = [1, 7, 30].map((offset) => {
    const due = children.filter((c) => c.first + offset < today)
    const back = due.filter((c) => c.study.includes(c.first + offset)).length
    return { offset, due: due.length, back, rate: due.length ? percent(back, due.length) : undefined }
  })

  const resting = children.filter((c) => c.learned && c.last > 0 && c.last < now - paused)
  const stops = new Map<number, number>()
  for (const { reached } of resting) if (reached) stops.set(reached, (stops.get(reached) ?? 0) + 1)

  const { guests, sales, refunds, coupons, rooms, seats } = source
  const guestDays = guests?.filter((g) => g.first <= g.seen).map((g) => koreaDay(g.first))
  const money = sales && refunds && range(span).map((day) => ({
    day, ...buildDigest(dayStart(day + 1), 0, [], sales, refunds),
  }))
  const opened = rooms?.filter((r) => available(r, now))
  const codes = new Set(opened?.map((r) => r.code))

  return {
    span, logs, today,
    families: families.length,
    children: children.length,
    learners: children.filter((c) => c.learned).length,
    study, visits, plays, joins, lessons, stars, hours,
    games: [...games.values()].sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name, 'ko')),
    picbook: {
      written: families.reduce((n, f) => n + f.written, 0),
      kids: children.filter((c) => c.typed >= dayStart(today - span + 1)).length,
    },
    returns,
    resting: resting.length,
    stops: [...stops].map(([day, count]) => ({ day, count }))
      .sort((a, b) => b.count - a.count || a.day - b.day).slice(0, 5),
    guests: guests && guestDays && {
      ...summarizeGuests(guests, now, logs),
      daily: metric(logs, guestStart, logDays, (from, to) => guestDays.filter((d) => between(d, from, to)).length),
    },
    sales: money && {
      paid: money.reduce((n, d) => n + d.paid, 0),
      amount: money.reduce((n, d) => n + d.sales, 0),
      cancelled: money.reduce((n, d) => n + d.cancelled, 0),
      refunds: money.reduce((n, d) => n + d.refunds, 0),
      days: money,
    },
    coupons: coupons && {
      issued: coupons.filter((c) => c.day > today - span).length,
      used: coupons.filter((c) => c.day > today - span && c.used).length,
    },
    school: opened && seats && {
      rooms: opened.length,
      seats: opened.reduce((n, r) => n + r.seats, 0),
      ...activity(seats.filter((s) => codes.has(s.code)), span, now),
    },
  }
}
export type SiteStats = ReturnType<typeof siteStats>

/** An even axis end, so that the half-way line is a whole number too. */
export function axisEnd(top: number) {
  let base = 1
  while (base * 10 < top) base *= 10
  return Math.max(4, [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((n) => n * base).find((n) => n >= top && n % 2 === 0)!)
}
