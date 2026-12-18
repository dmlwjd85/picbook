type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Capture the one-use prompt before React restores the family session. The
// entrance can remount or be reached through client-side navigation.
let promptEvent: InstallPrompt | null = null
let installed = false
const notify = () => window.dispatchEvent(new Event('bichum:install'))
window.addEventListener('beforeinstallprompt', (event) => {
  if (!/\/picbook\/(together|family)\/?$/.test(location.pathname)) return
  event.preventDefault()
  promptEvent = event as InstallPrompt
  notify()
})
window.addEventListener('appinstalled', () => {
  installed = true
  promptEvent = null
  notify()
})

export function installMode() {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone
  if (installed || standalone || window.matchMedia?.('(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)').matches) return 'installed'
  if (promptEvent) return 'prompt'
  return 'manual'
}
export function onInstallChange(listener: () => void) {
  window.addEventListener('bichum:install', listener)
  return () => window.removeEventListener('bichum:install', listener)
}
export async function install() {
  const event = promptEvent
  if (!event) return 'manual'
  promptEvent = null
  notify()
  try {
    // Must run synchronously from a user gesture. Do not re-prompt on dismissal.
    await event.prompt()
    return (await event.userChoice).outcome
  } catch {
    return 'manual'
  }
}

export function guideFor(userAgent: string, touchPoints: number) {
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(userAgent)) return 'embedded'
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'ios'
  if (/Android/.test(userAgent)) return 'android'
  if (/Macintosh/.test(userAgent) && /Safari/.test(userAgent) && !/Chrome|Chromium|Edg/.test(userAgent)) return 'safari'
  return 'desktop'
}
