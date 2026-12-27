// Keep the outer document fullscreen when a city change reloads the game frame.
// A remembered choice still needs a new user gesture. Never request it on load.
export function setupGameScreen(report, closing, game) {
  const key = 'bichum:' + game + ':fullscreen'
  const root = document.documentElement
  let pending = false
  let owned = false
  function preferred() {
    try { return localStorage.getItem(key) === '1' } catch { return false }
  }
  document.addEventListener('fullscreenchange', () => {
    if (closing()) return // Leaving a guest round exits fullscreen automatically.
    if (document.fullscreenElement === root || owned) {
      owned = document.fullscreenElement === root
      try {
        if (owned) localStorage.setItem(key, '1')
        else localStorage.removeItem(key)
      } catch { /* Fullscreen still works without persistent storage. */ }
    }
    report(false)
  })
  return async op => {
    if (pending || (op !== 'toggle' && op !== 'start')) return
    if (op === 'start' && (document.fullscreenElement || !preferred())) return
    if (navigator.userActivation && !navigator.userActivation.isActive) return report(op === 'toggle')
    pending = true
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      report(op === 'toggle')
    } finally {
      pending = false
    }
  }
}
