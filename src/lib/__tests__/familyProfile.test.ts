// @vitest-environment jsdom
import { expect, it } from 'vitest'
import {
  activeChild,
  chooseReader,
  readers,
  readerKey,
  readerLabel,
  cleanNickname,
  validNickname,
} from '../familyProfile'
const one = { id: 'a'.repeat(32), name: '보리', planet: 1, createdAt: 1 }
const two = { ...one, id: 'b'.repeat(32), name: '바다', createdAt: 2 }

it('reads only valid Wordverse profiles without copying journals', () => {
  const result = readers({
    [two.id]: two,
    bad: one,
    ['f'.repeat(32)]: { ...one, planet: 12 },
    [one.id]: { ...one, book: {} },
  })
  expect(result).toEqual([one, two])
  expect(cleanNickname('  나  비 ')).toBe('나 비')
  expect(validNickname('나\u200B비')).toBe(false)
})
it('uses the same tab preference as Wordverse, isolated per Firebase user', () => {
  expect(chooseReader('dad', one)).toBe(true)
  expect(sessionStorage.getItem('malbit:child:dad')).toBe(one.id)
  expect(activeChild('mom')).toBeUndefined()
  expect(readerKey('dad')).toBe('dad:' + one.id)
  chooseReader('dad', two)
  expect(readerLabel('dad')).toBe('바다')
  expect(readerKey('dad')).not.toBe('dad:' + one.id)
  chooseReader('dad')
  expect(readerKey('dad')).toBe('dad')
  sessionStorage.setItem('malbit:child:dad', 'preview')
  expect(activeChild('dad')).toBeUndefined()
  sessionStorage.clear()
})
