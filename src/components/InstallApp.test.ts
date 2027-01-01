// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { guideFor } from '../lib/webInstall'
import { InstallApp } from './InstallApp'

it('selects the installation route for phones, tablets and in-app browsers', () => {
  expect(guideFor('iPhone Safari', 1)).toBe('ios')
  expect(guideFor('Macintosh Safari', 5)).toBe('ios')
  expect(guideFor('Macintosh Safari', 0)).toBe('safari')
  expect(guideFor('Android Chrome', 1)).toBe('android')
  expect(guideFor('iPhone KAKAOTALK', 1)).toBe('embedded')
  expect(guideFor('Windows Chrome', 0)).toBe('desktop')
})

it('keeps the prompt until a tap, uses it once, and hides the button after installation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const previous = location.href
  try {
    history.replaceState(null, '', '/picbook/together/')
    const prompt = vi.fn(async () => undefined)
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt, userChoice: Promise.resolve({ outcome: 'dismissed' }),
    })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await act(() => root.render(createElement(InstallApp)))
    const trigger = host.querySelector<HTMLButtonElement>('.bi-install')!
    const guide = host.querySelector('dialog')!
    guide.showModal = () => { guide.open = true }
    guide.close = () => { guide.open = false }
    expect(prompt).not.toHaveBeenCalled()
    await act(async () => { trigger.click() })
    expect(guide.open).toBe(false)
    await act(async () => { trigger.click() })
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(guide.open).toBe(true)
    // In browsers without clipboard support the address must still be usable.
    await act(async () => { guide.querySelector<HTMLButtonElement>('.bi-action')!.click() })
    expect(guide.querySelector<HTMLInputElement>('input[aria-label="통합 홈 주소"]')?.value)
      .toBe('https://bichum.net/')
    act(() => { window.dispatchEvent(new Event('appinstalled')) })
    expect(host.querySelector('button')).toBeNull()
  } finally {
    await act(() => root.unmount())
    host.remove()
    history.replaceState(null, '', previous)
    vi.unstubAllGlobals()
  }
})
