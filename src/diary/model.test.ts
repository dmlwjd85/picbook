import { expect, it } from 'vitest'
import { activePass, canReopen, change, fromDiary, initial, pilot, valid } from './model'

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
it('인터넷 없이 열기: 같은 계정이 확인해 둔 이용권이 오늘도 유효할 때만', () => {
  const now = Date.parse('2027-04-16')
  const setup = { ...initial(), step: 'ready' as const, name: '한봄', pilotId: pilot }
  const paid = { ...setup, pilotId: undefined }
  const pass = { state: 'active', expiresAt: '2027-05-01' }
  expect(canReopen({ uid: 'a', setup }, 'a', now)).toBe(true)
  expect(canReopen({ uid: 'a', setup: paid, pass }, 'a', now)).toBe(true)
  expect(canReopen({ uid: 'a', setup: paid, pass }, 'a', Date.parse('2027-05-02'))).toBe(false)
  expect(canReopen({ uid: 'a', setup: paid, pass: null }, 'a', now)).toBe(false)
  expect(canReopen({ uid: 'a', setup }, 'b', now)).toBe(false)
  expect(canReopen({ uid: 'a', setup }, '', now)).toBe(false)
  expect(canReopen({ uid: 'a', setup: { ...setup, step: 'time' } }, 'a', now)).toBe(false)
  expect(canReopen({ uid: 'a', setup: { ...setup, grade: 9 } }, 'a', now)).toBe(false)
  expect(canReopen({ uid: 'a' }, 'a', now)).toBe(false)
  expect(canReopen(null, 'a', now)).toBe(false)
})

it('전담은 담임과 같은 설정에 표시 하나만 더하고, 모르는 값은 받지 않는다', () => {
  const ready = { ...initial(), step: 'ready' as const, name: '한봄' }
  expect(valid({ ...ready, role: 'subject' })).toBe(true)
  expect(valid(ready)).toBe(true)
  expect(valid({ ...ready, role: 'admin' as unknown as 'subject' })).toBe(false)
})
