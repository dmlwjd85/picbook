// Installed mode shares the origin's auth. This cache holds only the diary's
// own screens. Account pages and records are never put in it.
//
// scripts/build-hosting.mjs replaces the next line with the version and the
// content hash of every file the diary loads.
const build = null
const prefix = 'jam-classroom-'
const home = '/diary/'
const name = build && prefix + build.version
const files = build ? { ...build.core, ...build.art } : {}
const listing = '/diary/files.json'
const patience = 3000

// Put `wanted` in this version's cache: what an earlier version already holds
// is copied, the rest is downloaded and checked against its hash.
async function collect(wanted, download = true) {
  const cache = await caches.open(name)
  const have = new Set((await cache.keys()).map((r) => r.url.slice(location.origin.length)))
  const older = []
  for (const key of await caches.keys())
    if (key.startsWith(prefix) && key !== name) {
      const before = await caches.open(key)
      const list = await before.match(listing)
      if (list)
        older.push([
          before,
          new Map(Object.entries(await list.json()).map(([url, hash]) => [hash, url])),
        ])
    }
  const queue = Object.keys(wanted).filter((url) => !have.has(url))
  const one = async (url) => {
    for (const [before, byHash] of older) {
      const same = byHash.get(wanted[url])
      const copy = same && (await before.match(same, { ignoreVary: true }))
      if (copy) return cache.put(url, copy)
    }
    if (!download) return
    const response = await fetch(url, { cache: 'no-cache', integrity: wanted[url] })
    if (!response.ok) throw Error(url)
    await cache.put(url, response)
  }
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (queue.length) await one(queue.shift())
    }),
  )
}
async function prepare() {
  // A copy of one version only. If a newer one is being published right now,
  // stop here and keep the earlier copy.
  const page = await fetch(home, { cache: 'no-store' })
  const text = await page.clone().text()
  if (!page.ok || !text.includes(`data-build="${build.version}"`)) throw Error('version')
  await collect(build.core)
  const cache = await caches.open(name)
  await cache.put(home, page)
  await cache.put(listing, new Response(JSON.stringify(files)))
}
async function activate() {
  if (build && (await caches.has(name))) {
    await collect(build.art, false)
    for (const key of await caches.keys())
      if (key.startsWith(prefix) && key !== name) await caches.delete(key)
  }
  await self.clients.claim()
}
async function state() {
  if (!build || !(await caches.has(name))) return { version: build?.version, ready: false }
  const cache = await caches.open(name)
  const have = new Set((await cache.keys()).map((r) => r.url.slice(location.origin.length)))
  const all = Object.keys(files)
  return {
    version: build.version,
    ready: have.has(home) && Object.keys(build.core).every((url) => have.has(url)),
    done: all.filter((url) => have.has(url)).length,
    total: all.length,
  }
}

// The network decides which version opens. The copy steps in when there is no
// answer, or none within a few seconds, as on a moving bus.
async function open(request) {
  const saved = build && (await caches.match(home, { cacheName: name, ignoreVary: true }))
  const online = fetch(request, { cache: 'no-store' }).then((response) => {
    if (response.status >= 500) throw Error('server')
    return response
  })
  try {
    if (!saved) return await online
    online.catch(() => {})
    return await Promise.race([
      online,
      new Promise((_, no) => setTimeout(() => no(Error('slow')), patience)),
    ])
  } catch {
    return (
      saved ||
      new Response(
        '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>쨈 교실</title><body style="min-height:90vh;display:grid;place-content:center;background:#fff7ec;text-align:center;font-family:sans-serif"><h2>쨈 교실</h2><p>연결이 필요해요. 인터넷을 확인해 주세요.</p><a href="/diary/?open=today">다시 열기</a></body></html>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
      )
    )
  }
}
// Code and styles carry their version in the address, so a stored file always
// belongs to the page that asks for it.
async function stored(request, url) {
  const copy = await caches.match(url, { cacheName: name, ignoreVary: true })
  if (!copy) return fetch(request)
  // Safari plays sounds only from partial answers.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '')
  if (!range) return copy
  const body = await copy.blob()
  const from = Number(range[1]),
    to = Math.min(range[2] ? Number(range[2]) : Infinity, body.size - 1)
  if (from > to) return new Response(null, { status: 416 })
  return new Response(body.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': copy.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${from}-${to}/${body.size}`,
      'Content-Length': String(to + 1 - from),
      'Accept-Ranges': 'bytes',
    },
  })
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  // Only a device that has opened its own diary keeps a copy. Someone just
  // looking at the first page downloads nothing extra.
  if (build)
    e.waitUntil(
      caches.keys().then((keys) => keys.some((key) => key.startsWith(prefix)) && prepare()),
    )
})
self.addEventListener('activate', (e) => e.waitUntil(activate()))
self.addEventListener('message', (e) => {
  const port = e.ports[0]
  if (!port || !['fill', 'state'].includes(e.data)) return
  e.waitUntil(
    (async () => {
      if (build && e.data === 'fill')
        try {
          if (!(await state()).ready) await prepare()
          await collect(files)
        } catch {
          /* Interrupted. The next visit downloads the rest. */
        }
      port.postMessage(await state())
    })(),
  )
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET') return
  if (request.mode === 'navigate') {
    if (request.url.startsWith(self.registration.scope)) e.respondWith(open(request))
    return
  }
  const url = request.url.slice(location.origin.length)
  if (request.url.startsWith(location.origin + '/') && Object.hasOwn(files, url))
    e.respondWith(stored(request, url))
})
