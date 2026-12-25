import { boardPath, playgroundAuthQuery, playgroundPath } from '../lib/playgroundEntry.ts'

const host = 'https://dmlwjd85.github.io'
function storage() {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const store = window[name]
      store.setItem('bichum:storage-check', '1')
      store.removeItem('bichum:storage-check')
      return store
    } catch { /* Private browsing may disable a store. */ }
  }
}

// Keep the session and the per-game markers first party, even on visits from a QR or Pages.
export function openGame([id, app], member, params) {
  if (id === 'catchhunter') return location.replace('/catchhunter/')
  const board = id === 'boardgame'
  let play = board ? params.get('play') || '' : ''
  const pack = params.get('pack')
  const url = new URL(boardPath(play) || './', app.href)
  if (url.origin !== host) throw new Error('Unknown game host')
  if (pack) url.searchParams.set('pack', pack)
  for (const key of ['join', 'room', 'role']) {
    if (params.has(key)) url.searchParams.set(key, params.get(key))
  }
  if (params.has('view') && play !== 'janggi') url.hash = params.get('view')
  const frame = document.createElement('iframe')
  frame.id = 'game-frame'
  frame.title = app.name
  frame.allow = 'fullscreen; clipboard-write; screen-wake-lock'
  frame.allowFullscreen = true
  frame.referrerPolicy = 'origin'
  const store = !member && storage()
  const key = () => 'bichum:trial:v1:' + id + (play ? ':' + play : '')
  const spent = () => !member && (!board || play) && store?.getItem(key()) === '1'
  const signup = () => location.replace(import.meta.env.BASE_URL + 'signup' + playgroundAuthQuery(id, pack, params))
  if (spent()) return signup()

  let closing = false
  let active = false
  window.addEventListener('storage', event => {
    if (!closing && event.key === key() && spent()) signup()
  })
  window.addEventListener('message', event => {
    if (closing || event.origin !== host || event.source !== frame.contentWindow) return
    const data = event.data
    if (data?.game !== id || typeof data.play !== 'string') return
    if (data.play && (!board || !boardPath(data.play))) return
    if (data.type === 'bichum:ready') {
      if (board && play !== data.play) {
        play = data.play
        for (const key of ['room', 'role', 'join', 'view']) params.delete(key)
        params.set('play', play)
        history.replaceState(null, '', playgroundPath(id, null, params))
      }
      if (spent()) return signup()
      active = true
      frame.contentWindow.postMessage({ type: 'bichum:enter', game: id, play }, host)
    } else if (active && !member && data.type === 'bichum:finish' && play === data.play && (!board || play)) {
      closing = true
      frame.inert = true
      try { store?.setItem(key(), '1') } catch { /* Still show signup. */ }
      document.exitFullscreen?.().catch(() => {})
      const notice = document.createElement('div')
      notice.className = 'game-notice'
      notice.setAttribute('role', 'status')
      notice.textContent = '한 판 완료! 잠시 후 회원가입 화면으로 이동해요.'
      document.body.append(notice)
      setTimeout(signup, 4000)
    }
  })
  document.title = app.name + ' · 비춤 놀이터'
  document.body.classList.add('in-game')
  frame.src = url.href
  document.body.append(frame)
}
