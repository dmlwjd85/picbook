// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useSwipeSentences } from './useSwipeSentences'

it('turns pages on the picture, without hijacking edits, dialogs or cancelled touches', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const onPrev = vi.fn()
  const onNext = vi.fn()
  function Reader() {
    return createElement('main', useSwipeSentences({ onPrev, onNext }),
      createElement('img'), createElement('textarea'),
      createElement('button', null, createElement('span')),
      createElement('div', { role: 'dialog' }, createElement('p')))
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  const swipe = (selector: string, dx: number, cancel = false) => {
    const el = host.querySelector(selector)!
    const point = (x: number) => ({ clientX: x, clientY: 60 })
    const send = (type: string) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), {
      touches: type === 'touchstart' ? [point(100)] : [], changedTouches: [point(100 + dx)],
    }))
    send('touchstart')
    if (cancel) send('touchcancel')
    send('touchend')
  }
  try {
    act(() => root.render(createElement(Reader)))
    for (const target of ['textarea', 'button span', '[role=dialog] p']) swipe(target, -90)
    swipe('img', 90, true)
    swipe('img', -15)
    expect(onNext).not.toHaveBeenCalled()
    expect(onPrev).not.toHaveBeenCalled()
    swipe('img', -90)
    swipe('img', 90)
    expect(onPrev).toHaveBeenCalledOnce()
    expect(onNext).toHaveBeenCalledOnce()
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
