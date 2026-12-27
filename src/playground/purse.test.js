// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { roundGate } from './purse'

vi.mock('./saves', () => ({ showStatus: vi.fn() }))
vi.mock('../lib/firebase', () => ({ getPicbookAuth: vi.fn(), getPicbookFirestore: vi.fn() }))

const frame = document.createElement('iframe')
let day
function gate() { return roundGate({ name: '여름', mode: { day: () => day } }, frame) }
const choose = () => document.querySelector('.round-sheet button')?.click()

beforeEach(() => {
  day = 20100
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { document.body.replaceChildren() })

it('마스터와 설치 앱에는 입장 제한과 차감이 없다', () => {
  for (const exempt of ['마스터', '설치 앱'])
    expect(roundGate({ mode: { exempt } }, frame)).toBeNull()
  expect(roundGate(null, frame)).toBeNull()
})

it('첫 판을 끝낸 뒤에는 저장 응답과 다음 판 선택을 기다린다', () => {
  const g = gate()
  const start = vi.fn()
  g.enter({ got: 1 }, start)
  expect(start).toHaveBeenCalledOnce()
  expect(g.finish()).toEqual({ price: 'free', day })
  expect(g.pending).toBe(true)
  expect(g.playing).toBe(false)
  g.waiting()
  expect(frame.inert).toBe(true)
  g.saved({ paid: 'free', wallet: { day, got: 1 } })
  expect(g.playing).toBe(false)
  choose()
  expect(g.playing).toBe(true)
  expect(g.finish()).toEqual({ price: 'coin', day })
  g.saved({ paid: 'coin', wallet: { day, got: 1, used: 1 } })
  expect(frame.inert).toBe(true)
  expect(document.querySelector('.round-sheet button')).toBeNull()
})

it('다른 기기에서 무료 판을 쓰면 자동 유료 전환을 막는다', () => {
  const g = gate()
  g.enter({ got: 1 }, vi.fn())
  g.update({ day, got: 1 })
  expect(g.playing).toBe(false)
  expect(document.body.textContent).toContain('1코인으로 계속')
  g.update({ day, got: 1, used: 1 })
  expect(document.querySelector('.round-sheet button')).toBeNull()
})

it('잔액이 없는 직접 링크에서 새 적립 또는 자정 갱신을 반영한다', () => {
  const g = gate()
  const start = vi.fn()
  g.enter({ day }, start)
  expect(start).not.toHaveBeenCalled()
  g.update({ day, got: 1 })
  expect(document.body.textContent).toContain('1코인으로 계속')
  day++
  g.update({ day: day - 1, got: 1 })
  expect(start).toHaveBeenCalledOnce()
  expect(g.finish().price).toBe('free')
})
