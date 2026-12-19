// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { BichumFilterDemo } from './BichumFilterDemo'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

it.each([false, true])('reveals the two readings of 수상 in context (reduced motion %s)', async (reduced) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  vi.useFakeTimers()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  try {
    await act(() => root.render(createElement(BichumFilterDemo)))
    expect(host.querySelector('button')?.textContent).toContain('비춤 필터로 보기')
    expect(host.textContent).not.toContain('비춤 렌즈')
    const dialog = host.querySelector('dialog')!
    dialog.showModal = () => { dialog.open = true }
    const sentence = host.querySelector('.filter-demo-text')!
    const [first, second] = sentence.querySelectorAll('button')
    const colors = () => Array.from(sentence.querySelectorAll('span'), (el) => el.style.color)
    await act(() => host.querySelector('button')!.click())
    expect(sentence.textContent).toBe('수상 스키 대회에서 수상했어요.')
    expect(colors()).toEqual(['', '', '', ''])
    if (reduced) {
      act(() => { vi.advanceTimersByTime(5000) })
      expect(colors()).toEqual(['', '', '', ''])
      act(() => first.click())
    } else act(() => { vi.advanceTimersByTime(1300) })
    expect(colors()).toEqual(['rgb(255, 164, 82)', 'rgb(255, 113, 110)', '', ''])
    expect(dialog.querySelector('p')?.textContent).toContain('물 위')
    if (reduced) act(() => second.click())
    else act(() => { vi.advanceTimersByTime(3000) })
    expect(colors()).toEqual(['rgb(255, 164, 82)', 'rgb(255, 113, 110)', 'rgb(89, 190, 255)', 'rgb(191, 200, 218)'])
    expect(dialog.querySelector('p')?.textContent).toContain('상을 받았어요')
    expect(sentence.textContent).toBe('수상 스키 대회에서 수상했어요.')
  } finally {
    await act(() => root.unmount())
  }
})
