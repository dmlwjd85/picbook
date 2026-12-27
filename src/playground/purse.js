import { doc, getDocFromServer } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { coins } from '../lib/playgroundFamily'
import { hostingDay } from '../lib/dailyStars'
import { offer, playRule, priceFor } from '../lib/roundCoins'
import { playgroundPath } from '../lib/playgroundEntry'
import { installMode } from '../lib/webInstall'
export const earnPath = '/wordverse/?start=1'

export function installedApp() {
  return installMode() === 'installed'
}

export async function playingMode(uid) {
  if (installedApp()) return { exempt: '설치 앱' }
  const db = await getPicbookFirestore()
  // A failed role lookup is not permission to charge the account.
  const admin = await getDocFromServer(doc(db, 'admins', uid))
  if (getPicbookAuth()?.currentUser?.uid !== uid) throw Error('account changed')
  if (admin.exists()) return { exempt: '마스터' }
  return { day: await hostingDay() }
}

export function caption(mode, wallet) {
  if (mode.exempt) return mode.exempt + ' · 별을 쓰지 않고 자유롭게 놀아요'
  return offer(wallet)
}

function link(parent, label, href, cls = '') {
  const a = document.createElement('a')
  a.className = cls
  a.textContent = label
  a.href = href
  parent.append(a)
  return a
}

function earnLink(parent) {
  const a = link(parent, '별 따러 가기', earnPath + '&from=playground', 'earn-stars')
  a.setAttribute('aria-description', '비춤 어휘에서 이어서 탐험하기')
  return a
}

// Never send a player's identity, account or wallet in the URL.
// The same tab restores the selected universe from the signed-in session.
function panel(title, text, { action, proceed, earn, label, intro, waiting } = {}) {
  const dialog = document.createElement('dialog')
  dialog.className = 'round-sheet' + (intro ? ' round-intro' : '')
  dialog.setAttribute('aria-labelledby', 'round-title')
  dialog.setAttribute('aria-describedby', 'round-info')
  if (label) {
    const tag = document.createElement('span')
    tag.className = 'round-tag'
    tag.textContent = label
    dialog.append(tag)
  }
  const heading = document.createElement('h2')
  heading.id = 'round-title'
  heading.textContent = title
  if (!intro || !action) {
    // An Enter key still held at the end of a round must not start another one.
    heading.tabIndex = -1
    heading.autofocus = true
  }
  const info = document.createElement('p')
  info.id = 'round-info'
  info.textContent = text
  const controls = document.createElement('div')
  dialog.append(heading, info, controls)
  if (!waiting) {
    const back = link(controls, '놀이터로', playgroundPath(), 'back-to-games')
    if (action) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = action
      button.onclick = () => { dialog.close(); dialog.remove(); proceed() }
      controls.append(button)
      if (intro) button.autofocus = true
    }
    if (earn) {
      earnLink(controls)
      if (action) {
        controls.classList.add('with-stars')
        dialog.insertBefore(back, dialog.firstChild)
      }
    }
  }
  dialog.oncancel = e => {
    e.preventDefault()
    if (!waiting) location.replace(playgroundPath())
  }
  document.body.append(dialog)
  dialog.showModal()
  return () => dialog.remove()
}

export function trialIntro(game, start) {
  return panel('한 판 무료로 체험해 봐요', '로그인한 아이는 ' + playRule, {
    label: game, intro: true, action: '무료로 시작', proceed: start,
  })
}

export function trialResult(signup) {
  return panel('맛보기 한 판 완료!', '가입하면 방금 한 게임을 이어 하고 비춤 어휘에서 놀이터 별도 받을 수 있어요.', {
    label: '비회원 체험', action: '가입하고 계속', proceed: signup, earn: true,
  })
}

// Exempt games never interrupt play with a price or confirmation.
export function offerStars() {
  document.querySelector('.free-round-invite')?.remove()
  const notice = document.createElement('aside')
  notice.className = 'free-round-invite'
  notice.append('비춤 어휘')
  earnLink(notice)
  const dismiss = document.createElement('button')
  dismiss.type = 'button'
  dismiss.textContent = '×'
  dismiss.setAttribute('aria-label', '별 안내 닫기')
  dismiss.onclick = () => notice.remove()
  notice.append(dismiss)
  document.body.append(notice)
  setTimeout(() => { if (!notice.matches(':focus-within')) notice.remove() }, 9000)
}

// The outer page holds the next play until the previous finish is committed.
// This also keeps the iframe from accepting input when a child has run out.
export function roundGate(player, frame) {
  if (!player || player.mode.exempt) return null
  let phase = 'closed'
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
    const next = priceFor(wallet)
    const left = coins(wallet)
    current = { start, result, left, next }
    const remaining = '남은 별 ' + left + '개'
    const intro = !result
    const label = (intro ? (frame.title || '놀이터') + ' · ' + name + ' · ' : '') + remaining
    const resume = () => {
      if (phase !== 'prompt') return
      phase = 'playing'
      frame.inert = false
      start()
    }
    phase = 'prompt'
    if (intro) {
      const empty = next === 'empty'
      const explanation = empty
        ? '지금은 별을 다 썼어요. 내일 접속하면 2별, 비춤 어휘에서 새 수업을 마치면 1별을 받아요.'
        : '한 판을 마칠 때 1별을 써요. 도중에 나오면 그대로예요. 남은 별은 내일도 쓸 수 있어요.'
      close = panel(playRule, explanation, {
        label, intro, earn: empty, action: empty ? null : '1별로 시작', proceed: resume,
      })
      return
    }
    const hint = next === 'empty' ? '내일 접속하면 2별을 받아요. 새 어휘 수업을 마쳐도 1별을 받아요.'
      : '비춤 어휘에서 새 수업을 마치면 1별을 받아요.'
    close = panel(result, hint, {
      label, earn: true, action: next === 'empty' ? null : '1별로 한 판 더',
      proceed: resume,
    })
  }
  return {
    get playing() { return phase === 'playing' },
    get pending() { return phase === 'saving' },
    enter,
    update(wallet) {
      if (!current || phase === 'saving' || phase === 'closed') return
      const next = priceFor(wallet)
      if (phase === 'prompt') {
        if (next !== current.next || coins(wallet) !== current.left)
          enter(wallet, current.start, current.result)
      } else if (next === 'empty') {
        // Recheck with the player if another device has spent the last star.
        enter(wallet, () => {}, '다른 기기에서 먼저 한 판을 마쳤어요')
      }
    },
    finish() {
      phase = 'saving'
      pause()
      const charge = { day: day(), price: 'coin' }
      close = panel('이번 판을 저장하고 있어요', '잠시만 기다려 주세요.', { waiting: true })
      return charge
    },
    waiting() {
      if (phase !== 'saving') return
      close?.()
      close = panel('인터넷 연결을 기다리고 있어요', '연결되면 기록 저장과 별 확인을 다시 시도해요.')
    },
    saved({ wallet, paid }) {
      if (phase !== 'saving') return
      const result = paid === 'coin' ? '한 판 완료! 1별을 썼어요' : '한 판 완료!'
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
