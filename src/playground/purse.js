import { doc, getDocFromServer } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { coins } from '../lib/playgroundFamily'
import { koreaDay, offer, priceFor } from '../lib/roundCoins'
import { playgroundPath } from '../lib/playgroundEntry'
import { installMode } from '../lib/webInstall'
import { showStatus } from './saves'

export function installedApp() {
  return installMode() === 'installed'
}

// Use the public Hosting clock so a phone's local timezone and time settings
// cannot grant a second free game. Keep counting while a round is offline.
async function clock() {
  const response = await fetch(import.meta.env.BASE_URL + 'release.json', {
    method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(6000),
  })
  const base = Date.parse(response.headers.get('date'))
  if (!response.ok || !Number.isFinite(base)) throw Error('clock unavailable')
  const start = performance.now()
  return () => koreaDay(base + performance.now() - start)
}

export async function playingMode(uid) {
  if (installedApp()) return { exempt: '설치 앱' }
  const db = await getPicbookFirestore()
  // A failed role lookup is not permission to charge the account.
  const admin = await getDocFromServer(doc(db, 'admins', uid))
  if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('account changed')
  if (admin.exists()) return { exempt: '마스터' }
  return { day: await clock() }
}

export function caption(mode, wallet) {
  if (mode.exempt) return mode.exempt + ' · 코인 없이 자유롭게 놀아요'
  return offer(wallet, mode.day())
}

function link(parent, label, href) {
  const a = document.createElement('a')
  a.textContent = label
  a.href = href
  parent.append(a)
}

function panel(title, text, action, proceed) {
  const dialog = document.createElement('dialog')
  dialog.className = 'round-sheet'
  dialog.setAttribute('aria-labelledby', 'round-title')
  const heading = document.createElement('h2')
  heading.id = 'round-title'
  heading.textContent = title
  const info = document.createElement('p')
  info.textContent = text
  const controls = document.createElement('div')
  dialog.append(heading, info, controls)
  link(controls, '놀이터로', playgroundPath())
  if (action) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = action
    button.onclick = () => { dialog.close(); dialog.remove(); proceed() }
    controls.append(button)
  } else link(controls, '비춤 어휘로', '/wordverse/')
  dialog.oncancel = e => { e.preventDefault(); location.replace(playgroundPath()) }
  document.body.append(dialog)
  dialog.showModal()
  return () => dialog.remove()
}

// The outer page holds the next play until the previous finish is committed.
// This also keeps the iframe from accepting input when a child has run out.
export function roundGate(player, frame) {
  if (!player || player.mode.exempt) return null
  let phase = 'closed'
  let price
  let close, current
  const day = player.mode.day
  const name = player.name
  function pause() {
    frame.inert = true
    frame.blur()
    if (document.fullscreenElement && document.fullscreenElement !== document.documentElement)
      document.exitFullscreen?.().catch(() => {})
  }
  function enter(wallet, start, result) {
    close?.()
    pause()
    const next = priceFor(wallet, day())
    const left = coins(wallet)
    current = { start, result, left, next }
    const remaining = '남은 코인 ' + left + '개'
    const resume = () => {
      price = next
      phase = 'playing'
      frame.inert = false
      start()
    }
    phase = 'prompt'
    if (next === 'empty') {
      close = panel(result || name + '의 오늘 무료 한 판을 다 썼어요',
        '코인 0개 · 어휘 수업을 새로 마치면 1개를 받아요. 한국 시간 자정에 다시 한 판이 무료예요.')
    } else if (next === 'free' && !result) {
      resume()
      showStatus(name + ' · 오늘 첫 판은 무료예요')
    } else {
      const paid = next === 'coin'
      close = panel(result || name + '의 우주 · ' + remaining,
        (result ? remaining + ' · ' : '') + (paid ? '한 판을 끝내면 1개를 써요. 도중에 나오면 그대로예요.' : '오늘 첫 판은 무료예요.'),
        paid ? '1코인으로 계속' : '무료로 계속', resume)
    }
  }
  return {
    get playing() { return phase === 'playing' },
    get pending() { return phase === 'saving' },
    enter,
    update(wallet) {
      if (!current || phase === 'saving' || phase === 'closed') return
      const next = priceFor(wallet, day())
      if (phase === 'prompt') {
        if (next !== current.next || coins(wallet) !== current.left)
          enter(wallet, current.start, current.result)
      } else if (next === 'empty' || (price === 'free' && next === 'coin')) {
        // Another device used the last coin or the free round. Never start
        // spending coins for a game originally opened as a free round.
        enter(wallet, () => {}, '다른 기기에서 먼저 한 판을 마쳤어요')
      }
    },
    finish() {
      phase = 'saving'
      pause()
      const charge = { day: day(), price }
      close = panel('이번 판을 저장하고 있어요', '연결되면 자동으로 이어서 저장해요.')
      return charge
    },
    waiting() {
      if (phase !== 'saving') return
      close?.()
      close = panel('인터넷 연결을 기다리고 있어요', '연결되면 기록 저장과 코인 확인을 다시 시도해요.')
    },
    saved({ wallet, paid }) {
      if (phase !== 'saving') return
      const result = paid === 'free' ? '오늘의 무료 한 판 완료!' :
        paid === 'coin' ? '한 판 완료! 코인 1개를 썼어요' : '한 판 완료!'
      enter(wallet, () => {}, result)
    },
    fail(reason) {
      phase = 'closed'
      pause()
      close?.()
      close = panel('다시 확인해 주세요', reason)
    },
  }
}
