// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { googleOnly, maskedId, rememberedIds } from '../loginHints'
import { validateLoginId } from '../accountRules'

afterEach(() => localStorage.clear())

it('only exposes partial hints for all supported ID lengths', () => {
  for (let n = 4; n <= 16; n++) {
    const id = 'abcdefghijklmnopqrstuvwxyz'.slice(0, n)
    const hint = maskedId(id)
    expect(hint.length).toBe(n)
    expect(hint).not.toContain(id)
    expect(hint).toContain('••')
  }
})

it('combines a remembered Wordverse ID with recent logins, never nicknames or Google identifiers', () => {
  localStorage.setItem('bichum:remember-login:v1', 'Demo4')
  expect(rememberedIds([
    { loginId: 'demo4', lastLoginAt: '3' }, { loginId: 'g-aabbccddeeff', lastLoginAt: '0' },
    { loginId: 'demo6', lastLoginAt: '1' }, { loginId: 'demo5', lastLoginAt: '2' },
    { loginId: 'invalid@example.org', lastLoginAt: '4' },
  ])).toEqual(['demo4', 'demo5', 'demo6'])
  expect(googleOnly('g-aabbccddeeff')).toBe(true)
  expect(validateLoginId('g-aabbccddeeff')).not.toBeNull()
})
