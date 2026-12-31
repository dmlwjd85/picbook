// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { roundGate, trialIntro, trialResult } from './purse'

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
  g.enter({ got: 2 }, start)
  expect(start).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('매일 접속하면 2별 · 한 판에 1별')
  choose()
  expect(start).toHaveBeenCalledOnce()
  expect(g.finish()).toEqual({ price: 'coin', day })
  expect(g.pending).toBe(true)
  expect(g.playing).toBe(false)
  g.waiting()
  expect(frame.inert).toBe(true)
  g.saved({ paid: 'coin', wallet: { day, got: 2, used: 1 } })
  expect(g.playing).toBe(false)
  choose()
  expect(g.playing).toBe(true)
  expect(g.finish()).toEqual({ price: 'coin', day })
  g.saved({ paid: 'coin', wallet: { day, got: 2, used: 2 } })
  expect(frame.inert).toBe(true)
  expect(document.querySelector('.round-sheet button')).toBeNull()
})

it('다른 기기에서 마지막 별을 쓰면 플레이를 중지한다', () => {
  const g = gate()
  g.enter({ got: 1 }, vi.fn())
  choose()
  g.update({ day, got: 1, used: 1 })
  expect(g.playing).toBe(false)
  expect(document.querySelector('.round-sheet button')).toBeNull()
})

it('잔액이 없는 직접 링크에서 새 적립 또는 자정 갱신을 반영한다', () => {
  const g = gate()
  const start = vi.fn()
  g.enter({ day }, start)
  expect(start).not.toHaveBeenCalled()
  day++
  g.update({ day: day - 1 })
  expect(document.querySelector('.round-sheet button')).toBeNull()
  g.update({ day, got: 2 })
  expect(start).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('1별로 시작')
  choose()
  expect(start).toHaveBeenCalledOnce()
  expect(g.finish().price).toBe('coin')
})

it('남은 별이 있어도 유료 판의 저장이 끝난 뒤 비춤 어휘 다음 수업으로 안내한다', () => {
  const g = gate()
  const start = vi.fn()
  g.enter({ got: 2 }, start)
  for (const used of [1, 2]) {
    choose()
    expect(g.playing).toBe(true)
    const charge = g.finish()
    expect(document.querySelector('.earn-stars')).toBeNull()
    g.saved({ paid: charge.price, wallet: { day, got: 2, used } })
    const link = document.querySelector('a.earn-stars')
    expect(link.textContent).toBe(used === 2 ? '비춤어휘 이어하기' : '별 따러 가기')
    expect(link.getAttribute('href')).toBe('/wordverse/?start=1&from=playground')
    expect(document.body.textContent).toContain('남은 별 ' + (2-used) + '개')
    expect(!!document.querySelector('.round-sheet button')).toBe(used < 2)
  }
  expect(start).toHaveBeenCalledOnce()
})

it('직접 접속하는 유료 판도 시작 전 1별 가격과 출석 규칙을 읽고 선택한다', () => {
  const g = gate()
  const start = vi.fn()
  g.enter({ day, got: 3 }, start)
  expect(start).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('매일 접속하면 2별')
  expect(document.body.textContent).toContain('1별로 시작')
  choose()
  expect(start).toHaveBeenCalledOnce()
  expect(g.finish().price).toBe('coin')
})

it('비회원은 맛보기 이후 어휘 또는 가입을 직접 고른다', () => {
  const start = vi.fn(), signup = vi.fn()
  trialIntro('체스', start)
  expect(document.body.textContent).toContain('한 판에 1별')
  choose()
  expect(start).toHaveBeenCalledOnce()
  trialResult(signup)
  expect(signup).not.toHaveBeenCalled()
  expect(document.querySelector('.earn-stars').textContent).toBe('별 따러 가기')
  choose()
  expect(signup).toHaveBeenCalledOnce()
})

it('별이 없으면 현재 프로필로 수업을 이어가고 주소에는 사용자 정보를 넣지 않는다', () => {
  const g = gate()
  g.enter({ got: 1, used: 1 }, vi.fn())
  const a = document.querySelector('.out-of-stars a.earn-stars')
  expect(a.textContent).toBe('비춤어휘 이어하기')
  expect(document.getElementById('round-info').textContent).toContain('여름의 다음 수업')
  expect(a.getAttribute('href')).toBe('/wordverse/?start=1&from=playground')
  g.update({ got: 2, used: 1 })
  expect(a.isConnected).toBe(false)
})

it('결과 화면을 유지하는 게임도 마지막 별을 저장한 직후에만 학습 링크를 제공한다', () => {
  const g = gate()
  g.enter({ got: 1 }, vi.fn())
  choose()
  g.finish(true)
  expect(document.querySelector('a.earn-stars')).toBeNull()
  g.saved({ paid: 'coin', wallet: { got: 1, used: 1 } })
  expect(document.querySelector('aside a.earn-stars').textContent).toBe('비춤어휘 이어하기')
  g.update({ got: 2, used: 1 })
  expect(document.querySelector('aside')).toBeNull()
})
