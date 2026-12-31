import { labels, readOrigin, type Origin } from './inflow'

export type Entry = Origin & { at: number; joined?: number }
type Family = { joined: string; origin?: Origin }
export type Dimension = keyof Origin
export function report(entries: Entry[], families: Family[], start: number, end: number, by: Dimension) {
  const rows = new Map<string, { name: string; visits: number; conversions: number; accounts: number }>()
  function group(origin: Origin) {
    const name = (labels[by] as Record<string, string>)[origin[by]]
    if (!rows.has(name)) rows.set(name, { name, visits: 0, conversions: 0, accounts: 0 })
    return rows.get(name)!
  }
  let visits = 0,
    conversions = 0,
    accounts = 0,
    unknown = 0
  for (const entry of entries) {
    if (!readOrigin(entry) || !(entry.at >= start && entry.at < end)) continue
    const row = group(entry)
    visits++
    row.visits++
    if (entry.joined && entry.joined >= entry.at && entry.joined - entry.at <= 86400000) {
      conversions++
      row.conversions++
    }
  }
  for (const family of families) {
    const t = Date.parse(family.joined)
    if (!(t >= start && t < end)) continue
    const origin = readOrigin(family.origin)
    if (!origin) {
      unknown++
      continue
    }
    accounts++
    group(origin).accounts++
  }
  return {
    visits,
    conversions,
    accounts,
    unknown,
    rows: [...rows.values()].sort(
      (a, b) => b.visits - a.visits || b.accounts - a.accounts || a.name.localeCompare(b.name, 'ko'),
    ),
  }
}

export const destinations = {
  '/explore/': '3분 문해력 탐험',
  '/words/su/': '수의 열 가지 뜻',
  '/words/sudo/': '두 가지 수도',
  '/words/susang/': '두 가지 수상',
  '/': '비춤 연구소',
  '/#experiment': '십색 체험',
  '/wordverse/': '비춤 어휘',
  '/picbook/': '비춤 픽쳐북',
  '/number/': '비춤 수학',
  '/playground/': '비춤 놀이터',
  '/playground/?game=boardgame&play=lens': '한눈 탐정',
  '/catchhunter/': '캐치헌터',
  '/apps/': '설치형 앱',
  '/tools/': '도구모음',
}
export function trackingLink(path: string, source: string, medium: string) {
  if (!Object.hasOwn(destinations, path)) throw Error('지원하지 않는 페이지')
  const url = new URL(path, 'https://bichum.net')
  url.searchParams.set('utm_source', source)
  url.searchParams.set('utm_medium', medium)
  return url.href
}
