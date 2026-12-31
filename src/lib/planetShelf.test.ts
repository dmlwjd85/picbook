import { it, expect } from 'vitest'
import { planetProfile } from './planetShelf'

const a = 'a'.repeat(32), b = 'b'.repeat(32)
const steps = Array(100).fill(6)
const child = { name: '나비', planet: 0, book: { week: { steps } }, coinsV1: { got: 200 } }

it('keeps the private letter body out of the book and binds its receipt to the active generation', () => {
  const item = { ...child, parentLetterV1: { source: 'book', text: '가족의 편지' } }
  const profile = planetProfile({ [a]: item }, a)
  expect(profile?.parentSent).toBe(true)
  expect(JSON.stringify(profile)).not.toContain('가족의 편지')
  expect(planetProfile({ [a]: { ...item, bookV2: child.book } }, a)?.parentSent).toBe(false)
})

it('shows only the selected child’s completed edition and excludes unrelated private fields', () => {
  const family = { [a]: child, [b]: { ...child, name: '구름', book: { week: { steps: steps.slice(1) } } } }
  const profile = planetProfile(family, a)
  expect(profile?.name).toBe('나비')
  expect(profile).not.toHaveProperty('coinsV1')
  expect(planetProfile(family, b)).toBeUndefined()
  expect(planetProfile(family, 'guest')).toBeUndefined()
})

it('does not reopen an old edition after a reset or a missing lesson', () => {
  expect(planetProfile({ [a]: { ...child, bookV2: {} } }, a)).toBeUndefined()
  expect(planetProfile({ [a]: { ...child, bookV2: { week: { steps: [...steps.slice(1), 5, 6] } } } }, a)).toBeUndefined()
  expect(planetProfile({ [a]: { ...child, bookV2: child.book } }, a)).toHaveProperty('bookV2')
})
