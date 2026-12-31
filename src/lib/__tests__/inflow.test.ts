import { afterEach, expect, it, vi } from 'vitest'
import { classify, currentVisit, idle, readOrigin, startVisit, store } from '../inflow'
import { report, trackingLink } from '../inflowReport'
import { periodStart } from '../guestMetrics'
import { setMeasuring } from '../guestKey'
const url = (path: string) => new URL(path, 'https://bichum.net')
const page = url('/words/sudo/')
const origin = { source: 'naver', medium: 'search', landing: 'dictionary' } as const
function fakeStorage() {
  for (const key of ['localStorage', 'sessionStorage']) {
    const map = new Map<string, string>()
    vi.stubGlobal(key, {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    })
  }
  vi.stubGlobal('navigator', {})
}
afterEach(() => vi.unstubAllGlobals())
it('saves fixed public categories only, without keywords, member URLs or redirect domains', () => {
  expect(classify(page, 'https://search.naver.com/search.naver?query=child')).toEqual(origin)
  expect(classify(page, 'https://m.blog.naver.com/private')).toMatchObject({
    source: 'naver_blog',
    medium: 'referral',
  })
  expect(classify(page, 'https://cafe.naver.com/')).toMatchObject({ source: 'naver_cafe' })
  expect(classify(page, 'https://www.google.co.kr/search?q=test')).toMatchObject({
    source: 'google',
    medium: 'search',
  })
  expect(classify(page, 'https://google.com.example.org/')).toMatchObject({ source: 'other' })
  expect(classify(page, 'https://accounts.google.com')).toMatchObject({ source: 'direct' })
  expect(classify(url('/picbook/members/#inflow'))).toBeUndefined()
  expect(classify(url('/picbook/login?utm_source=kakao'))).toBeUndefined()
  expect(classify(url('/?utm_source=__proto__&utm_medium=real-name'))).toEqual({
    source: 'other',
    medium: 'link',
    landing: 'home',
  })
  expect(readOrigin({ ...origin, source: 'constructor' })).toBeUndefined()
  expect(readOrigin({ ...origin, child: 'example' })).toEqual(origin)
})
it('preserves the hash, game and source separately for QR, social sharing and search ads', () => {
  const link = trackingLink('/playground/?game=boardgame&play=lens', 'school', 'qr')
  expect(classify(url(link), 'https://google.com')).toEqual({ source: 'school', medium: 'qr', landing: 'lens' })
  expect(classify(url(trackingLink('/#experiment', 'kakao', 'social')))).toEqual({
    source: 'kakao',
    medium: 'social',
    landing: 'experiment',
  })
  expect(classify(url('/wordverse/?utm_source=Google&utm_medium=cpc'))).toEqual({
    source: 'google',
    medium: 'paid',
    landing: 'wordverse',
  })
  expect(() => trackingLink('//other.example', 'school', 'qr')).toThrow()
})
it('deduplicates a refresh and internal navigation and resets on a new campaign or 30 minutes of inactivity', () => {
  fakeStorage()
  const first = startVisit(page, 'https://search.naver.com?query=secret', 1)!
  expect(first.id).toMatch(/^[0-9a-f]{32}$/)
  expect(startVisit(page, '', 2, true)?.id).toBe(first.id)
  expect(startVisit(url('/picbook/signup'), 'https://bichum.net/', 3)).toMatchObject({
    ...origin,
    id: first.id,
  })
  expect(sessionStorage.getItem(store)).not.toContain('secret')
  const next = startVisit(url('/?utm_source=teacher'), 'https://bichum.net/', 4)!
  expect(next.id).not.toBe(first.id)
  expect(startVisit(url('/'), '', 4 + idle)?.source).toBe('direct')
  setMeasuring(false)
  expect(sessionStorage.getItem(store)).toBeNull()
  expect(startVisit(page, '', 4 + idle + 1)).toBeUndefined()
  setMeasuring(true)
  vi.stubGlobal('navigator', { globalPrivacyControl: true })
  expect(startVisit(page, '', 5)).toBeUndefined()
  expect(currentVisit(5)).toBeUndefined()
})
it('separates signup date from a visit that converted at KST midnight, and does not invent a source for old accounts', () => {
  const day = Date.parse('2026-12-24T15:00:00Z')
  const visits = [
    { ...origin, at: day - 1, joined: day + 5 },
    { ...origin, at: day + 3 },
  ]
  const members = [{ origin, joined: new Date(day + 5).toISOString() }, { joined: new Date(day).toISOString() }]
  const start = periodStart(day + 6, 1)
  expect(start).toBe(day)
  expect(report(visits, members, start, day + 86400000, 'source')).toMatchObject({
    visits: 1,
    conversions: 0,
    accounts: 1,
    unknown: 1,
  })
  expect(report(visits, members, periodStart(day, 7), day + 86400000, 'landing')).toMatchObject({
    visits: 2,
    conversions: 1,
    rows: [{ name: '비춤 사전', accounts: 1 }],
  })
})
