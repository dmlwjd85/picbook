import { expect, it } from 'vitest'
import { activePass, change, fromDiary, initial, pilot, valid } from './model'

it('등록 재전송은 기존 화면과 설정을 바꾸지 않는다', () => {
  const begun = change(undefined, initial(), 'activate')
  expect(begun.pilotId).toBe(pilot)
  const ready = change(begun, { ...begun, step: 'ready', name: '한봄', room: 2 }, 'save')
  expect(change(ready, initial(), 'activate')).toBe(ready)
  expect(() => change(ready, begun, 'save')).toThrow('conflict')
})
it('설정 범위를 확인하고 프로필만으로 시범권을 추가할 수 없다', () => {
  const first = initial()
  expect(valid(first)).toBe(true)
  expect(valid({ ...first, step: 'ready' })).toBe(false)
  for (const wrong of [
    { grade: 0 },
    { grade: 7 },
    { room: 100 },
    { theme: 3 },
    { start: first.end },
    { end: '8:30' },
    { end: '24:00' },
  ]) {
    expect(valid({ ...first, ...wrong })).toBe(false)
  }
  expect(() => change(undefined, { ...first, pilotId: pilot }, 'save')).toThrow('invalid')
})
it('비춤넷의 확인된 이용권과 고정된 복귀 경로만 사용한다', () => {
  expect(activePass({ state: 'active', expiresAt: '2027-01-01' }, Date.parse('2026-12-01'))).toBe(true)
  expect(activePass({ state: 'active', expiresAt: '2027-01-01' }, Date.parse('2027-01-01'))).toBe(false)
  expect(activePass({ state: 'canceled' })).toBe(false)
  expect(activePass()).toBe(false)
  expect(fromDiary('?from=diary')).toBe(true)
  expect(fromDiary('?from=playground')).toBe(false)
  expect(fromDiary('?from=diary/elsewhere')).toBe(false)
})
