// Production-only first-party metrics. No Firebase SDK, cookies, URL, referrer or user id in the request.
import { currentVisit, rememberVisit, startVisit, sourceCollection, readOrigin } from './inflow'

async function record() {
  if (
    window.top !== window ||
    !['bichum.net', 'www.bichum.net'].includes(location.hostname) ||
    /bot\b|crawler|spider|preview|slurp|facebookexternalhit|yeti\b/i.test(navigator.userAgent)
  )
    return
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const visit = startVisit(
    new URL(location.href),
    document.referrer,
    Date.now(),
    nav?.type === 'reload' || nav?.type === 'back_forward',
  )
  if (!visit || visit.sent) return
  const denied = 'bichum:entry:unavailable'
  // A disabled collection must not generate another failed request on each page.
  if (Number(sessionStorage.getItem(denied)) > Date.now()) return
  const root = 'projects/picbook-app-f0ce0/databases/(default)/documents'
  const fields = Object.fromEntries(
    Object.entries(readOrigin(visit)!).map(([k, stringValue]) => [k, { stringValue }]),
  )
  const result = await fetch('https://firestore.googleapis.com/v1/' + root + ':commit', {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: { name: root + '/' + sourceCollection + '/' + visit.id, fields },
          updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { exists: false },
        },
      ],
    }),
  })
  if (result.status === 403 || result.status === 429)
    sessionStorage.setItem(denied, String(Date.now() + 5 * 60000))
  const current = currentVisit()
  if ((result.ok || result.status === 409) && current?.id === visit.id)
    rememberVisit({ ...current, sent: true })
}
const run = () =>
  void record().catch(() => {
    /* registration and gameplay remain available */
  })
if (document.visibilityState === 'visible') run()
else document.addEventListener('visibilitychange', run, { once: true })
