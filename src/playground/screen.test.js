import { afterEach, expect, it, vi } from 'vitest'
import { setupGameScreen } from './screen'

afterEach(() => vi.unstubAllGlobals())

function browser(saved = false) {
  const storage = new Map(saved ? [['bichum:dongne:fullscreen', '1']] : [])
  const change = () => doc.dispatchEvent(new Event('fullscreenchange'))
  const root = { requestFullscreen: vi.fn(async () => { doc.fullscreenElement = root; change() }) }
  const doc = Object.assign(new EventTarget(), {
    documentElement: root, fullscreenElement: null,
    exitFullscreen: async () => { doc.fullscreenElement = null; change() },
  })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('navigator', { userActivation: { isActive: true } })
  vi.stubGlobal('localStorage', {
    getItem: key => storage.get(key), removeItem: key => storage.delete(key),
    setItem: (key, value) => storage.set(key, value),
  })
  const report = vi.fn()
  const closing = vi.fn(() => false)
  return { doc, root, storage, report, closing, request: setupGameScreen(report, closing, 'dongne') }
}

it('첫 게임은 창 모드로 두고 명시적으로 켠 전체화면만 기억한다', async () => {
  const { doc, root, storage, request } = browser()
  await request('start')
  expect(root.requestFullscreen).not.toHaveBeenCalled()
  await request('toggle')
  expect(doc.fullscreenElement).toBe(root)
  expect(storage.size).toBe(1)
  await request('start')
  expect(root.requestFullscreen).toHaveBeenCalledTimes(1)
  await doc.exitFullscreen()
  await request('start')
  expect(doc.fullscreenElement).toBeNull()
  expect(storage.size).toBe(0)
})

it('다음 방문은 사용자 동작이 있어야 복원하고 자동 종료 시 선택을 지우지 않는다', async () => {
  const { doc, root, storage, request, closing } = browser(true)
  navigator.userActivation.isActive = false
  await request('start')
  expect(root.requestFullscreen).not.toHaveBeenCalled()
  navigator.userActivation.isActive = true
  await request('start')
  expect(doc.fullscreenElement).toBe(root)
  closing.mockReturnValue(true)
  await doc.exitFullscreen()
  expect(storage.size).toBe(1)
})

it('브라우저가 거부해도 게임을 막지 않고 다음 클릭으로 재시도한다', async () => {
  const { doc, root, request, report } = browser()
  root.requestFullscreen.mockRejectedValueOnce(new Error('denied'))
  await request('toggle')
  expect(report).toHaveBeenCalledWith(true)
  await request('toggle')
  expect(doc.fullscreenElement).toBe(root)
})
