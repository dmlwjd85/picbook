// Installed mode shares the origin's auth. No account pages or records in the HTTP cache.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith(
    fetch(e.request, { cache: 'no-store' }).catch(
      () =>
        new Response(
          '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>쨈 교실</title><body style="min-height:90vh;display:grid;place-content:center;background:#fff7ec;text-align:center;font-family:sans-serif"><h2>쨈 교실</h2><p>연결이 필요해요. 인터넷을 확인해 주세요.</p><a href="/diary/?open=today">다시 열기</a></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
        ),
    ),
  )
})
