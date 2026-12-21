import { describe, expect, it } from 'vitest'
import { parseCutoverFlag, officialUrl, recordState } from '../cutover'
import {
  applyGuestRecords,
  buildGuestPayload,
  collectGuestRecords,
  decodeGuestFragment,
  encodeGuestFragment,
} from '../guestMigrate'
import { allowsStorefront, usesSameOriginWordverse } from '../hosts'
import { filmAssetUrl, mediaOrigin } from '../media'
import { wordverseHome } from '../trial'

describe('host routing', () => {
  it('keeps wordverse on the same origin for official and preview hosts', () => {
    for (const host of [
      'bichum.net',
      'www.bichum.net',
      'picbook-app-f0ce0.web.app',
      'picbook-app-f0ce0.firebaseapp.com',
      'dmlwjd85.github.io',
    ]) {
      expect(usesSameOriginWordverse(host)).toBe(true)
    }
    expect(wordverseHome === '/wordverse/' || wordverseHome === 'https://bichum.net/wordverse/').toBe(true)
  })

  it('does not open the storefront on GitHub Pages', () => {
    expect(allowsStorefront('dmlwjd85.github.io')).toBe(false)
    expect(allowsStorefront('bichum.net')).toBe(true)
    expect(allowsStorefront('www.bichum.net')).toBe(true)
    expect(allowsStorefront('picbook-app-f0ce0.web.app')).toBe(true)
  })
})

describe('large film media origin', () => {
  it('falls back to the local picbook path when R2 is unset', () => {
    expect(mediaOrigin('')).toBe('')
    expect(filmAssetUrl('Bichum-111s-1080p.mp4', 'abc', '/picbook/', '')).toBe(
      '/picbook/films/Bichum-111s-1080p.mp4?v=abc',
    )
  })

  it('uses the R2 origin only for the two large originals', () => {
    expect(filmAssetUrl('Bichum-111s-1080p.mp4', 'abc', '/picbook/', 'https://media.bichum.net')).toBe(
      'https://media.bichum.net/films/Bichum-111s-1080p.mp4?v=abc',
    )
    expect(filmAssetUrl('picbook.mp4', 'abc', '/picbook/', 'https://media.bichum.net')).toBe(
      '/picbook/films/picbook.mp4?v=abc',
    )
  })
})

describe('guest record bridge', () => {
  it('keeps member typing history and linked journals out of guest transfers', () => {
    const saved = new Map([
      ['picbook.typing-records.v1', JSON.stringify({ state: { byUser: { private: [] } } })],
      ['malbit:guest-linked:1', '1'],
      ['malbit:week:1', '{"steps":[6]}'],
      ['picbook.discoveries.v1.guest', '{}'],
    ])
    const items = collectGuestRecords({ getItem: key => saved.get(key) ?? null })
    expect(items).toEqual({ 'picbook.discoveries.v1.guest': '{}' })
    const bad = buildGuestPayload({ 'malbit:week:1': 'not json' })
    expect(decodeGuestFragment(encodeGuestFragment(bad))).toBeNull()
  })

  it('round-trips allowlisted keys and never writes other accounts', () => {
    const memory = new Map<string, string>([
      ['malbit:week:1', '{"steps":[6]}'],
      ['picbook.accounts.v2', '{"secret":true}'],
    ])
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value)
      },
    }
    const items = collectGuestRecords(storage)
    expect(items['malbit:week:1']).toBe('{"steps":[6]}')
    expect(items['picbook.accounts.v2' as never]).toBeUndefined()
    const encoded = encodeGuestFragment(buildGuestPayload(items, 'https://dmlwjd85.github.io', '2026-12-20T00:00:00.000Z'))
    const decoded = decodeGuestFragment('#' + encoded)
    expect(decoded?.items['malbit:week:1']).toBe('{"steps":[6]}')
    const dest = new Map<string, string>([['malbit:week:1', '{"steps":[1]}']])
    const destStorage = {
      getItem: (key: string) => dest.get(key) ?? null,
      setItem: (key: string, value: string) => {
        dest.set(key, value)
      },
    }
    expect(applyGuestRecords(decoded!.items, destStorage, false).skipped).toContain('malbit:week:1')
    expect(dest.get('malbit:week:1')).toBe('{"steps":[1]}')
    applyGuestRecords(decoded!.items, destStorage, true)
    expect(dest.get('malbit:week:1')).toBe('{"steps":[6]}')
    expect(memory.get('picbook.accounts.v2')).toBe('{"secret":true}')
  })
})

describe('pages cutover flag', () => {
  it('stays off unless the flag is explicitly enabled', () => {
    expect(parseCutoverFlag({ enabled: false }, '')).toEqual({
      enabled: false,
      redirect: false,
      origin: 'https://bichum.net',
    })
    expect(parseCutoverFlag(null, 'banner').enabled).toBe(true)
    expect(parseCutoverFlag(null, 'redirect').redirect).toBe(true)
    expect(officialUrl('/picbook/together/', '', '', 'https://bichum.net')).toBe(
      'https://bichum.net/picbook/together/',
    )
  })
})

describe('기존 주소의 기록 보호', () => {
  it('전환 대상은 비춤넷에 한정하고 어휘 사전의 검색 조건도 유지한다', () => {
    expect(parseCutoverFlag({ enabled: true, redirect: true, origin: 'https://other.invalid' }, '').origin).toBe('https://bichum.net')
    expect(officialUrl('/wordverse/', '?dictionary=sky', '#read')).toBe('https://bichum.net/wordverse/?dictionary=sky#read')
    expect(officialUrl('//other.invalid/')).toBe('https://bichum.net/')
  })
  it('미저장 회원 기록, 비회원 기록, 연동된 기록을 구분한다', () => {
    const data = new Map<string,string>()
    const store = {
      get length() { return data.size },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (k: string) => data.get(k) ?? null,
    } as Storage
    expect(recordState(store)).toBe('clear')
    data.set('malbit:week:1','{"steps":[6]}')
    expect(recordState(store)).toBe('guest')
    data.set('malbit:guest-linked:1','1')
    expect(recordState(store)).toBe('clear')
    data.set('picbook.discoveries.v1.guest','{"수水":{}}')
    expect(recordState(store)).toBe('guest')
    data.set('malbit:pending:1:parent:child','{}')
    expect(recordState(store)).toBe('pending')
  })
})
