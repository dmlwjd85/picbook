import { useEffect, useState } from 'react'

type SafariDocument = Document & {
  webkitFullscreenElement?: Element
  webkitExitFullscreen?: () => Promise<void>
}
type ScreenRoot = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }

// React unmounts one surface before mounting the next. Leave fullscreen only
// when the whole sequence of shelf, review and reader has been left.
let surfaces = 0

export function useFullscreen() {
  const doc = document as SafariDocument
  const root = doc.documentElement as ScreenRoot
  const [active, setActive] = useState(false)
  const [guide, setGuide] = useState(() => {
    try { return localStorage.getItem('picbook.screen-guide') !== 'seen' } catch { return true }
  })
  const [fallback, setFallback] = useState(false)
  function dismiss() {
    setGuide(false)
    try { localStorage.setItem('picbook.screen-guide', 'seen') } catch { /* session only */ }
  }
  useEffect(() => {
    surfaces++
    const sync = () => {
      const on = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement || root.classList.contains('window-fit'))
      root.classList.toggle('play-fullscreen', on)
      setActive(on)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || doc.querySelector('dialog[open]')) return
      root.classList.remove('window-fit')
      setFallback(false)
      sync()
    }
    sync()
    doc.addEventListener('fullscreenchange', sync)
    doc.addEventListener('webkitfullscreenchange', sync)
    doc.addEventListener('keydown', escape)
    return () => {
      doc.removeEventListener('fullscreenchange', sync)
      doc.removeEventListener('webkitfullscreenchange', sync)
      doc.removeEventListener('keydown', escape)
      surfaces--
      queueMicrotask(() => {
        if (surfaces) return
        root.classList.remove('play-fullscreen', 'window-fit')
        if (doc.fullscreenElement === root) void doc.exitFullscreen().catch(() => {})
        else if (doc.webkitFullscreenElement === root) void doc.webkitExitFullscreen?.()
      })
    }
  }, [doc, root])

  async function toggle() {
    dismiss()
    if (root.classList.contains('window-fit')) {
      root.classList.remove('window-fit', 'play-fullscreen')
      setActive(false)
      setFallback(false)
      return
    }
    try {
      if (doc.fullscreenElement) await doc.exitFullscreen()
      else if (doc.webkitFullscreenElement) await doc.webkitExitFullscreen?.()
      else if (root.requestFullscreen) await root.requestFullscreen()
      else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen()
      else throw new Error('Fullscreen unavailable')
    } catch {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) return
      root.classList.add('window-fit', 'play-fullscreen')
      setActive(true)
      setFallback(true)
    }
  }
  return { active, toggle, guide, dismiss, fallback }
}
