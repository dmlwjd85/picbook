// @vitest-environment jsdom
import { act, createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { FullscreenButton } from '../components/Fullscreen'
import { useFullscreen } from './useFullscreen'

it('keeps the browser fit across the shelf and review pages, then releases it on exit', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  function Surface() {
    return createElement(FullscreenButton, { screen: useFullscreen() })
  }
  const render = (key: string) => act(() => root.render(createElement(StrictMode, null, createElement(Surface, { key }))))
  try {
    await render('shelf')
    await act(() => host.querySelector('button')!.click())
    for (const key of ['album', 'reader', 'finished']) {
      await render(key)
      expect(host.querySelector('button')!.getAttribute('aria-pressed')).toBe('true')
      expect(document.documentElement.classList.contains('window-fit')).toBe(true)
    }
    await act(() => root.render(null))
    expect(document.documentElement.classList.contains('window-fit')).toBe(false)
  } finally {
    await act(() => root.unmount())
    host.remove()
    localStorage.removeItem('picbook.screen-guide')
    vi.unstubAllGlobals()
  }
})
