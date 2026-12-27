// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { lakeLine, pages } from '../data/lakeTrial'
import TrialPage from './TrialPage'

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

it('uses the same water meanings in both activities and leaves the particle uncoloured', () => {
  expect(pages.map(page => page.word)).toEqual(['수상', '수중'])
  for (const page of pages) {
    const line = lakeLine(page)
    expect(page.text.startsWith(page.word)).toBe(true)
    expect(line.terms[0].parts.map(part => part?.key)).toEqual(['수水', page.word === '수상' ? '상上' : '중中'])
    expect(Array.from(line.marks.keys())).toEqual([0, 1])
    expect(page.order.slice().sort()).toEqual(page.text.split(' ').map((_, i) => i))
  }
})

it('lets a guest retry, switch keyboards, complete the story and start over without writing records', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('Audio', class { play = async () => {}; pause = vi.fn() })
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const stored = JSON.stringify(localStorage)
  async function tap(label: string) {
    const button = Array.from(host.querySelectorAll('button')).find(b => b.textContent === label)
    expect(button, label).toBeDefined()
    await act(() => button!.click())
  }
  try {
    await act(() => root.render(createElement(MemoryRouter, null, createElement(TrialPage))))
    await tap('배가')
    expect(host.querySelector('[role=status]')?.textContent).toContain('수상에')
    await tap('수상에')
    await tap('키보드로 따라 쓰기')
    expect(host.querySelector('textarea')?.value).toBe('수상에 ')
    await tap('낱말 눌러 쓰기')
    await tap('배가')
    await tap('떠요')
    await tap('다음 쪽으로 →')
    await tap('수중에')
    await tap('물고기가')
    await tap('살아요')
    await tap('완성한 그림책 보기 →')
    expect(host.querySelectorAll('figure')).toHaveLength(2)
    expect(host.querySelector('a[href*="wordverse"]')?.getAttribute('href')).toContain('?trial=1')
    await tap('다시 해 보기')
    expect(host.querySelector('.lake-target')?.textContent).toBe(pages[0].text)
    expect(host.querySelectorAll('button:disabled')).toHaveLength(0)
    expect(JSON.stringify(localStorage)).toBe(stored)
  } finally {
    await act(() => root.unmount())
  }
})

it('enables school read-along by default and remembers an explicit mute', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('scrollTo', vi.fn())
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const renderSchool = (key: number) => act(() => root.render(
    createElement(MemoryRouter, { key }, createElement(TrialPage, { school: true })),
  ))
  const toggle = () => host.querySelector<HTMLButtonElement>('button.read-along')!
  try {
    await renderSchool(1)
    expect(toggle().getAttribute('aria-pressed')).toBe('true')
    await act(() => toggle().click())
    await renderSchool(2)
    expect(toggle().getAttribute('aria-pressed')).toBe('false')
  } finally {
    await act(() => root.unmount())
    localStorage.removeItem('bichum.picbook.readAlong.v1')
  }
})

it('offers fullscreen in the classroom and exits window fit when fullscreen is unavailable', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('scrollTo', vi.fn())
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  try {
    await act(() => root.render(createElement(MemoryRouter, null, createElement(TrialPage, { school: true }))))
    const button = host.querySelector<HTMLButtonElement>('button.screen-toggle')!
    expect(button.getAttribute('aria-label')).toBe('전체화면')
    await act(() => button.click())
    expect(button.getAttribute('aria-label')).toBe('전체화면 닫기')
    expect(document.documentElement.classList.contains('window-fit')).toBe(true)
    await act(() => button.click())
    expect(document.documentElement.classList.contains('window-fit')).toBe(false)
  } finally {
    await act(() => root.unmount())
    localStorage.removeItem('picbook.screen-guide')
  }
})

it('requires the last word again when switching to tiles after a trailing typo', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('scrollTo', vi.fn())
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const click = async (selector: string) => act(() => host.querySelector<HTMLButtonElement>(selector)!.click())
  try {
    await act(() => root.render(createElement(MemoryRouter, null, createElement(TrialPage, { school: true }))))
    await click('.lake-switch')
    const input = host.querySelector('textarea')!
    const value = pages[0].text + '오'
    await act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(host.querySelector('.lake-hint')?.textContent).toContain('문장 끝')
    await click('.lake-switch')
    expect(host.querySelector('.lake-primary')).toBeNull()
    expect(host.querySelectorAll('.lake-tiles button:enabled')).toHaveLength(1)
    await click('.lake-switch')
    expect(host.querySelector('textarea')!.value).toBe(value)
    await click('.lake-switch')
    await click('button[aria-label="떠요"]')
    expect(host.querySelector('.lake-primary')?.textContent).toContain('다음 쪽')
  } finally {
    await act(() => root.unmount())
  }
})
