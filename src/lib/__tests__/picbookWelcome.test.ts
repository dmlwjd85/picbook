// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const play = vi.fn(async () => {})
const pause = vi.fn()
beforeEach(() => {
  vi.resetModules()
  sessionStorage.clear()
  localStorage.clear()
  vi.stubGlobal('Audio', class { play = play; pause = pause })
})
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

it('plays once per tab and supports manual replay and an explicit stop', async () => {
  const voice = await import('../picbookWelcome')
  voice.enterPicbook()
  voice.enterPicbook()
  await Promise.resolve()
  expect(voice.welcomeState()).toBe('playing')
  voice.stopWelcome()
  voice.enterPicbook()
  expect(play).toHaveBeenCalledOnce()
  voice.toggleWelcome()
  expect(play).toHaveBeenCalledTimes(2)
  voice.toggleWelcome()
  await Promise.resolve()
  expect(voice.welcomeState()).toBe('idle')
  expect(pause).toHaveBeenCalledTimes(2)
  sessionStorage.clear()
  vi.resetModules()
  const next = await import('../picbookWelcome')
  next.enterPicbook()
  expect(play).toHaveBeenCalledTimes(2)
})

it('does not mark a blocked autoplay as heard and can replay from a click', async () => {
  const voice = await import('../picbookWelcome')
  play.mockRejectedValueOnce(new DOMException('activation required', 'NotAllowedError'))
  voice.enterPicbook()
  await vi.waitFor(() => expect(voice.welcomeState()).toBe('blocked'))
  expect(sessionStorage.length).toBe(0)
  voice.toggleWelcome()
  await Promise.resolve()
  expect(voice.welcomeState()).toBe('playing')
  voice.stopWelcome()
})
