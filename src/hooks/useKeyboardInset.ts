import { useLayoutEffect, useState } from 'react'

type VirtualKeyboard = EventTarget & { boundingRect: DOMRectReadOnly }
type Viewport = {
  width: number
  height: number
  visibleHeight: number
  offsetTop: number
  keyboardTop?: number
  editing: boolean
}

export type VisualViewportLayout = {
  inset: number
  height: number
  offsetTop: number
  keyboard?: 'portrait' | 'landscape'
}

// The visible rectangle can be wider than tall on a portrait phone with
// the keyboard open. Decide the split using the *unobscured* window size.
export function measureTypingViewport(view: Viewport, restingHeight: number): VisualViewportLayout {
  const { width, height, visibleHeight, offsetTop, keyboardTop, editing } = view
  const fullHeight = editing ? Math.max(restingHeight, height) : height
  const top = Math.max(0, offsetTop)
  const available = Math.max(0, Math.min(visibleHeight, (keyboardTop ?? height) - top))
  // iOS can pan the viewport up the page. That pan changes the origin of
  // the fixed shell, not how much space the keyboard occupies.
  const inset = Math.max(0, fullHeight - available)
  const open = editing && (keyboardTop !== undefined || inset >= 100)
  return {
    height: Math.round(available),
    offsetTop: Math.round(top),
    inset: open ? Math.round(inset) : 0,
    keyboard: open ? (width > fullHeight ? 'landscape' : 'portrait') : undefined,
  }
}

export function useVisualViewportLayout(): VisualViewportLayout {
  const [layout, setLayout] = useState<VisualViewportLayout>(() => ({
    inset: 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
    offsetTop: 0,
  }))

  useLayoutEffect(() => {
    const vv = window.visualViewport
    const vk = (navigator as Navigator & { virtualKeyboard?: VirtualKeyboard }).virtualKeyboard
    const root = document.documentElement
    let width = window.innerWidth
    let restingHeight = window.innerHeight
    let frame = 0

    const update = () => {
      const editing = document.activeElement instanceof HTMLTextAreaElement
      const height = window.innerHeight
      // Some WebViews resize both viewports. Keep the height measured before
      // focus, resetting it on rotation and when the keyboard is dismissed.
      if (!editing || width !== window.innerWidth) restingHeight = height
      width = window.innerWidth
      const rect = vk?.boundingRect
      const next = measureTypingViewport({
        width, height, editing,
        visibleHeight: vv?.height ?? height,
        offsetTop: vv?.offsetTop ?? 0,
        keyboardTop: rect && rect.height > 0 ? rect.top : undefined,
      }, restingHeight)
      root.style.setProperty('--vv-height', next.height + 'px')
      root.style.setProperty('--vv-offset-top', next.offsetTop + 'px')
      setLayout(previous =>
        previous.height === next.height && previous.offsetTop === next.offsetTop &&
        previous.inset === next.inset && previous.keyboard === next.keyboard ? previous : next)
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    update()
    const events: [EventTarget | undefined | null, string][] = [
      [vv, 'resize'], [vv, 'scroll'], [vk, 'geometrychange'],
      [window, 'resize'], [window, 'orientationchange'], [document, 'fullscreenchange'],
      [document, 'focusin'], [document, 'focusout'],
    ]
    events.forEach(([target, name]) => target?.addEventListener(name, schedule))
    return () => {
      cancelAnimationFrame(frame)
      events.forEach(([target, name]) => target?.removeEventListener(name, schedule))
      root.style.removeProperty('--vv-height')
      root.style.removeProperty('--vv-offset-top')
    }
  }, [])

  return layout
}
