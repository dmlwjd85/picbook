// The two Pages projects share an app icon, not a service-worker scope.
// Always revalidate documents. Never put accounts, progress or payments in a cache.
const scope = self.registration.scope
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      !request.url.startsWith(scope) || request.url.startsWith(scope + 'engine/')) return
  event.respondWith(
    fetch(request, { cache: 'no-store' }).catch(() => new Response(
      `<!doctype html><html lang="ko"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>비춤 · 인터넷 연결 확인</title>
      <body style="margin:0;background:#060f26;color:#fffbf2;font:17px/1.6 system-ui;text-align:center">
      <main style="padding:22vh 24px 24px;word-break:keep-all">
      <h1 style="color:#ffe3a0;font-size:26px">비춤에 연결할 수 없어요</h1>
      <p>인터넷 연결을 확인한 뒤 다시 열어 주세요.</p>
      <button style="padding:12px 24px;border-radius:24px;border:0;font:inherit;font-weight:700;background:#ffe3a0;color:#152045" onclick="location.reload()">다시 열기</button>
      </main></body></html>`,
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    )),
  )
})

// Only handle our own notices. The members route rechecks sign-in and role.
self.addEventListener('notificationclick', event => {
  if (event.notification.data?.type !== 'bichum-payment') return
  event.notification.close()
  const url = new URL('members/#payments', scope)
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const found = tabs.find(tab => new URL(tab.url).pathname.replace(/\/$/, '') === url.pathname.slice(0, -1))
    if (!found) return self.clients.openWindow(url.href)
    await found.focus()
    found.postMessage({ type: 'bichum:open-payments' })
  })())
})

// Keep only a random installation id, a test receipt and a bounded list of opaque
// message ids. Never persist a member id, payment details, FCM token or payload here.
const phoneState = change => new Promise((resolve, reject) => {
  const open = indexedDB.open('bichum-inbox:' + scope, 1)
  open.onupgradeneeded = () => open.result.createObjectStore('local')
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const db = open.result
    const tx = db.transaction('local', 'readwrite')
    const store = tx.objectStore('local')
    const get = store.get('phone')
    let result
    get.onsuccess = () => {
      const state = get.result || { device: '', test: '', seen: [] }
      result = change(state)
      store.put(state, 'phone')
    }
    tx.oncomplete = () => { db.close(); resolve(result) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  }
})
const validDevice = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
const validEvent = id => typeof id === 'string' && /^(?:(paid|cancelled|test)-[a-f0-9]{32}|daily-[0-9]{8})$/.test(id)
function dailyText(encoded) {
  let result
  try { result = JSON.parse(encoded) } catch { return }
  if (!['sales', 'paid', 'refunds', 'cancelled', 'joined', 'active'].every(key =>
    Number.isSafeInteger(result?.[key]) && result[key] >= 0)) return
  const { sales, paid, refunds, cancelled, joined, active } = result
  return '매출 ' + sales.toLocaleString('ko-KR') + '원(' + paid + '건) · 취소 ' +
    refunds.toLocaleString('ko-KR') + '원(' + cancelled + '건)'+ '\n신규 가입 ' + joined + '가족 · 활성 학습자 ' + active + '명'
}

let pending = Promise.resolve()
function showPayment(id, device, metrics) {
  const daily = id.startsWith('daily-')
  const summary = daily && dailyText(metrics)
  if (daily && !summary) return Promise.resolve()
  // Serialize foreground and FCM arrivals even when the tab is open.
  const show = pending.then(async () => {
    const accept = await phoneState(state =>
      (device === undefined || (state.device === device && (!daily || state.daily))) && !state.seen.includes(id))
    if (!accept) return
    const test = id.startsWith('test-')
    const title = daily ? '밤 9시 운영 요약' : test ? '휴대폰 푸시 도착' : id.startsWith('paid-') ? '결제 확인' : '결제 취소 확인'
    await self.registration.showNotification('비춤 · ' + title, {
      body: summary || (test ? '서버에서 보낸 테스트 알림이에요. 실제 결제가 아니에요.' :
        '스마트스토어 주문 내역을 회원관리에서 확인해 주세요.'),
      data: { type: 'bichum-payment' }, tag: 'bichum-' + id,
      icon: new URL('apple-touch-icon.png', scope).href,
    })
    await phoneState(state => {
      state.seen = [id, ...state.seen].slice(0, 120)
      if (test && state.device === device) state.test = id.slice(5)
    })
    if (test) for (const tab of await self.clients.matchAll({type: 'window', includeUncontrolled: true}))
      tab.postMessage({ type: 'bichum:phone-receipt' })
  })
  pending = show.catch(() => {})
  return show
}

self.addEventListener('push', event => {
  let data
  try { data = event.data?.json()?.data } catch { return }
  if (data?.type !== 'bichum-payment' || !validDevice(data.device) || !validEvent(data.id)) return
  event.waitUntil(showPayment(data.id, data.device, data.metrics))
})
self.addEventListener('message', event => {
  const msg = event.data
  const reply = event.ports[0]
  if (!reply || !event.source?.url?.startsWith(scope) || msg?.type !== 'bichum:payment-phone') return
  const handle = async () => {
    if (msg.action === 'notice' && validEvent(msg.id) && !msg.id.startsWith('test-')) {
      await showPayment(msg.id, undefined, msg.metrics)
      return true
    }
    if (!validDevice(msg.device)) return false
    return phoneState(state => {
      if (msg.action === 'bind' && state.device !== msg.device) {
        state.device = msg.device
        state.test = ''
      }
      if (state.device === msg.device && (msg.action === 'bind' || msg.action === 'daily')) {
        state.daily = msg.daily === 'yes'
      }
      if (msg.action === 'clear' && state.device === msg.device) {
        state.device = ''
        state.test = ''
      }
      return { bound: state.device === msg.device, tested: !!msg.request && state.test === msg.request }
    })
  }
  event.waitUntil(handle().then(result => reply.postMessage(result), () => reply.postMessage(false)))
})
