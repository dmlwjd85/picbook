import src from '../assets/voice/bichum-picturebook-welcome.mp3'

type State = 'idle' | 'starting' | 'playing' | 'blocked' | 'error'
const seenKey = 'bichum.picbook.greeted.v1'
const muteKey = 'bichum.picbook.skipWelcome.v1'
const listeners = new Set<() => void>()
let state: State = 'idle'
let clip: HTMLAudioElement | undefined
let greeted = false

function update(next: State) {
  state = next
  listeners.forEach(notify => notify())
}

export function subscribeWelcome(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    // StrictMode reattaches its subscriber synchronously.
    queueMicrotask(() => { if (!listeners.size) stopWelcome() })
  }
}

export const welcomeState = () => state

export function stopWelcome() {
  const old = clip
  clip = undefined
  old?.pause()
  update('idle')
}

function play() {
  if (clip || typeof Audio === 'undefined' || document.hidden) return
  const audio = new Audio(src)
  clip = audio
  update('starting')
  audio.onended = () => {
    if (clip === audio) stopWelcome()
  }
  audio.onerror = () => {
    if (clip !== audio) return
    clip = undefined
    update('error')
  }
  void Promise.resolve(audio.play()).then(() => {
    if (clip !== audio) return
    greeted = true
    try { sessionStorage.setItem(seenKey, '1') } catch { /* memory only */ }
    update('playing')
  }).catch((error) => {
    if (clip !== audio) return
    clip = undefined
    update(error?.name === 'NotAllowedError' ? 'blocked' : 'error')
  })
}

// Start in the portal click itself so mobile browsers retain user activation.
export function enterPicbook(event?: Pick<MouseEvent, 'button' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'defaultPrevented'>) {
  if (event && (event.defaultPrevented || event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)) return
  if (greeted || state !== 'idle') return
  try {
    if (sessionStorage.getItem(seenKey) || localStorage.getItem(muteKey)) return
  } catch { /* memory only */ }
  play()
}

export function toggleWelcome() {
  if (clip) {
    greeted = true
    try { localStorage.setItem(muteKey, '1') } catch { /* memory only */ }
    stopWelcome()
  } else {
    try { localStorage.removeItem(muteKey) } catch { /* memory only */ }
    play()
  }
}
