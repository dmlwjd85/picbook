// One control per top-level browser window. Content with its own button keeps
// its own event handlers, including the reading app's fit-to-window fallback.
const root = document.documentElement
const native = 'button.screen-toggle, button.fullscreen.only, button[data-bichum-fullscreen]'
const enter = root.requestFullscreen || root.webkitRequestFullscreen
const leave = document.exitFullscreen || document.webkitExitFullscreen
const supported = document.fullscreenEnabled ?? document.webkitFullscreenEnabled

function install() {
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'bichum-screen'
  button.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path/></svg><span></span>'
  const icon = button.querySelector('path')
  const caption = button.querySelector('span')
  let timer
  let pending = false
  const active = () => document.fullscreenElement || document.webkitFullscreenElement
  function sync() {
    const on = !!active()
    clearTimeout(timer)
    button.setAttribute('aria-pressed', String(on))
    button.title = on ? '전체화면 해제' : '전체화면으로 보기'
    caption.textContent = on ? '전체화면 해제' : '전체화면'
    icon.setAttribute('d', on ? 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5' : 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')
    button.classList.toggle('compact', on)
    if (!on) timer = setTimeout(() => button.classList.add('compact'), 5200)
  }

  // Move the tab out of the way of a control in a game or lesson. A drag
  // must not count as the tap that asks the browser for fullscreen.
  let drag
  let moved = false
  button.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    e.preventDefault() // Suppress browser text/image dragging beneath the moving tab.
    moved = false
    drag = { id: e.pointerId, y: e.clientY, top: button.getBoundingClientRect().top }
    button.setPointerCapture(e.pointerId)
  }
  button.onpointermove = button.onpointerup = e => {
    if (e.pointerId !== drag?.id) return
    const delta = e.clientY - drag.y
    if (!moved && Math.abs(delta) < 7) return
    moved = true
    const y = Math.max(8, Math.min(innerHeight - 52, drag.top + delta))
    button.style.setProperty('--screen-y', (100 * y / innerHeight) + 'dvh')
  }
  button.onlostpointercapture = () => { drag = null }
  button.onclick = async e => {
    if (pending || (moved && e.detail)) return
    pending = true
    try {
      if (active()) await leave.call(document)
      else await enter.call(root, { navigationUI: 'hide' })
    } catch {
      clearTimeout(timer)
      caption.textContent = '전체화면 불가'
      button.classList.remove('compact')
      timer = setTimeout(sync, 1800)
    } finally { pending = false }
  }
  document.addEventListener('fullscreenchange', sync)
  document.addEventListener('webkitfullscreenchange', sync)
  window.addEventListener('pageshow', sync)
  window.addEventListener('bichum:screen-ready', sync)
  sync()
  document.body.append(button)

  if (location.pathname.startsWith('/playground')) return

  // React and Wordverse mount their own controls as the route changes.
  // Observe element insertions only, never canvas frames or style changes.
  let current
  function visibility() {
    button.hidden = !!current?.getClientRects().length
  }
  const size = new ResizeObserver(visibility)
  function findControl() {
    const found = document.querySelector(native)
    if (current === found) return
    size.disconnect()
    current = found
    if (found) size.observe(found)
    visibility()
  }
  findControl()
  const observer = new MutationObserver(records => {
    if (current && current.isConnected) return
    if (current || records.some(record => Array.from(record.addedNodes).some(node =>
      node.nodeType === 1 && (node.matches(native) || node.querySelector(native))
    ))) findControl()
  })
  observer.observe(document.body, { childList: true, subtree: true })
}

if (window === window.top && enter && leave && supported !== false && !document.getElementById('bichum-screen')) install()
