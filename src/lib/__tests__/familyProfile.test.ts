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

it('reads only valid 비춤 profiles without copying journals', () => {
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
it('uses the same tab preference as 비춤, isolated per Firebase user', () => {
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

it('놀이터에서 아이를 바꾸면 캐치헌터에 남은 이전 아이 선택만 지운다', () => {
  const session = 'bichum.hunter.session'
  chooseReader('dad', one)
  sessionStorage.setItem(session, JSON.stringify(['dad', one.id, 0]))
  expect(chooseReader('dad', two)).toBe(true)
  expect(activeChild('dad')).toBe(two.id)
  expect(sessionStorage.getItem(session)).toBeNull()
  // Reopening the same playground child after a change inside the game.
  sessionStorage.setItem(session, JSON.stringify(['dad', one.id, 0]))
  chooseReader('dad', two)
  expect(sessionStorage.getItem(session)).toBeNull()
  for (const state of [['dad', two.id, 0], ['mom', one.id, 0], ['dad', '', 7]]) {
    sessionStorage.setItem(session, JSON.stringify(state))
    chooseReader('dad', two)
    expect(sessionStorage.getItem(session)).toBe(JSON.stringify(state))
  }
  sessionStorage.clear()
})
