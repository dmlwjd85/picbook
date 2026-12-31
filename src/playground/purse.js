import { doc, getDocFromServer } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { coins } from '../lib/playgroundFamily'
import { hostingDay } from '../lib/dailyStars'
import { offer, priceFor, turnOf } from '../lib/roundCoins'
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

export const studyLabel = '비춤어휘 이어하기'
function earnLink(parent, study = false) {
  const a = link(parent, study ? studyLabel : '별 따러 가기', earnPath + '&from=playground', 'earn-stars')
  a.setAttribute('aria-description', '비춤 어휘에서 이어서 탐험하기')
  return a
}

// Never send a player's identity, account or wallet in the URL.
// The same tab restores the selected universe from the signed-in session.
function panel(title, text, { action, proceed, earn, study, label, intro, waiting, loginUrl } = {}) {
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
    if (loginUrl) {
      const login = link(dialog, '비춤넷으로 로그인', loginUrl, 'round-login')
      dialog.insertBefore(login, controls)
      login.autofocus = true
    }
    if (action) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = action
      button.onclick = () => { dialog.close(); dialog.remove(); proceed() }
      controls.append(button)
      if (intro && !loginUrl) button.autofocus = true
    }
    if (earn) {
      earnLink(controls, study)
      if (study) dialog.classList.add('out-of-stars')
      if (action || study) {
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

export function trialIntro(name, start, game, loginUrl) {
  const turn = turnOf(game)
  const hint = loginUrl ? ' · 키메라 아이디나 Google은 무료로 시작한 뒤 게임 상단의 로그인에서 선택해요.' : ''
  return panel(turn.trial, '로그인한 아이는 ' + turn.rule + hint, {
    label: name, intro: true, loginUrl, action: '무료로 시작', proceed: start,
  })
}

export function trialResult(signup, game, separate = false, loginUrl) {
  const info = separate ? '키메라 계정의 기록은 비춤넷과 따로 보관돼요. 비춤넷에 가입하면 아이별로 놀이터를 이용할 수 있어요.'
    : '로그인하면 방금 한 게임을 원하는 아이에게 남길 수 있어요. 처음이라면 가입하고 이어 해요.'
  return panel(turnOf(game).tried, info, {
    label: '비회원 체험', loginUrl: separate ? undefined : loginUrl, action: separate ? '비춤넷 가입' : '가입하고 계속', proceed: signup, earn: true,
  })
}

// Exempt games never interrupt play with a price or confirmation.
export function offerStars(study = false) {
  document.querySelector('.free-round-invite')?.remove()
  const notice = document.createElement('aside')
  notice.className = 'free-round-invite'
  notice.append(study ? '남은 별 0개' : '비춤 어휘')
  earnLink(notice, study)
  const dismiss = document.createElement('button')
  dismiss.type = 'button'
  dismiss.textContent = '×'
  dismiss.setAttribute('aria-label', '별 안내 닫기')
  dismiss.onclick = () => notice.remove()
  notice.append(dismiss)
  document.body.append(notice)
  if (!study) setTimeout(() => { if (!notice.matches(':focus-within')) notice.remove() }, 9000)
  return () => notice.remove()
}

// The outer page holds the next play until the previous finish is committed.
// This also keeps the iframe from accepting input when a child has run out.
// A game that asks to rest keeps its result and menus open after paying,
// and is stopped only when the child starts the next stage.
export function roundGate(player, frame, game) {
  if (!player || player.mode.exempt) return null
  const turn = turnOf(game)
  let phase = 'closed'
  let close, current
  let resting = false, rested = false, offline = false, purse
  const day = player.mode.day
  const name = player.name
  const studyHint = name + '의 다음 수업을 바로 열어요. 새 수업을 마치면 1별, 내일 접속하면 2별을 받아요.'
  function restWallet(wallet) {
    const empty = priceFor(wallet) === 'empty'
    const changed = !purse || priceFor(purse) !== priceFor(wallet)
    purse = wallet
    if (!changed) return
    close?.()
    close = empty ? offerStars(true) : undefined
  }
  function pause() {
    frame.inert = true
    frame.blur()
    if (document.fullscreenElement && document.fullscreenElement !== document.documentElement)
      document.exitFullscreen?.().catch(() => {})
  }
  function hold() {
    close?.()
    pause()
    close = offline ? panel('인터넷 연결을 기다리고 있어요', '연결되면 기록 저장과 별 확인을 다시 시도해요.')
      : panel('이번 판을 저장하고 있어요', '잠시만 기다려 주세요.', { waiting: true })
  }
  function enter(wallet, start, result, again = false) {
    resting = rested = false
    close?.()
    pause()
    const next = priceFor(wallet)
    const left = coins(wallet)
    current = { start, result, left, next, again }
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
        ? studyHint
        : again ? turn.againGuide : turn.guide
      close = panel(empty ? '별을 다 썼어요' : again ? turn.again : turn.title, explanation, {
        label, intro, earn: empty, study: empty, action: empty ? null : '1별로 시작', proceed: resume,
      })
      return
    }
    const hint = next === 'empty' ? studyHint
      : '비춤 어휘에서 새 수업을 마치면 1별을 받아요.'
    close = panel(result, hint, {
      label, earn: true, study: next === 'empty', action: next === 'empty' ? null : '1별로 한 판 더',
      proceed: resume,
    })
  }
  return {
    get playing() { return phase === 'playing' },
    get pending() { return phase === 'saving' },
    get resting() { return resting },
    enter,
    update(wallet) {
      if (!current || phase === 'saving' || phase === 'closed') return
      if (phase === 'resting') { restWallet(wallet); return }
      const next = priceFor(wallet)
      if (phase === 'prompt') {
        if (next !== current.next || coins(wallet) !== current.left)
          enter(wallet, current.start, current.result, current.again)
      } else if (next === 'empty') {
        // Recheck with the player if another device has spent the last star.
        enter(wallet, () => {}, '다른 기기에서 먼저 한 판을 마쳤어요')
      }
    },
    finish(rest = false) {
      phase = 'saving'
      resting = rest
      offline = false
      const charge = { day: day(), price: 'coin' }
      if (!resting) hold()
      return charge
    },
    next() {
      if (!resting) return
      resting = false
      if (phase === 'resting') return enter(purse, () => {}, undefined, true)
      rested = true
      hold()
    },
    waiting() {
      if (phase !== 'saving') return
      offline = true
      if (!resting) hold()
    },
    saved({ wallet, paid }) {
      if (phase !== 'saving') return
      if (resting) {
        phase = 'resting'
        purse = undefined
        restWallet(wallet)
        return
      }
      const result = paid === 'coin' ? '한 판 완료! 1별을 썼어요' : '한 판 완료!'
      enter(wallet, () => {}, rested ? undefined : result, rested)
    },
    fail(reason) {
      phase = 'closed'
      resting = false
      pause()
      close?.()
      close = panel('다시 확인해 주세요', reason)
    },
  }
}

// Display the quote in the trusted parent. The game only gets a yes/no and hearts.
export function confirmTheme(name, title, left, key, play) {
  const dialog = document.createElement('dialog')
  dialog.className = 'round-sheet round-intro detective-quote'
  dialog.setAttribute('aria-labelledby','theme-title')
  const tag = document.createElement('span')
  tag.className = 'round-tag'
  tag.textContent = name + ' · 한눈탐정'
  const heading = document.createElement('h2')
  heading.id = 'theme-title'
  heading.textContent = title
  heading.tabIndex = -1
  heading.autofocus = true
  const rule = document.createElement('p')
  rule.textContent = key.endsWith('-party') ? '여럿이 함께하는 다섯 밤에 1코인을 써요.'
    : '이 테마에서 ' + (play === 'lens' ? '하트' : '촛불') + ' 3개를 다 쓸 때까지 계속 도전해요.'
  const quote = document.createElement('strong')
  quote.setAttribute('aria-live','polite')
  const actions = document.createElement('div')
  const cancel = document.createElement('button')
  cancel.textContent = '취소'
  const buy = document.createElement('button')
  buy.textContent = '1코인 쓰고 시작'
  const study = earnLink(actions,true)
  actions.prepend(cancel)
  actions.append(buy)
  dialog.append(tag,heading,rule,quote,actions)
  const update = n => {
    left = n
    quote.textContent = n ? '내 코인  ' + n + '개  →  ' + (n-1) + '개' : '새 테마를 시작하려면 1코인이 필요해요.'
    buy.disabled = buy.hidden = !n
    study.hidden = !!n
  }
  update(left)
  const result = new Promise(resolve => {
    function done(ok) { dialog.close(); dialog.remove(); resolve(ok) }
    dialog.oncancel = e => { e.preventDefault(); done(false) }
    cancel.onclick = () => done(false)
    buy.onclick = () => done(left > 0)
  })
  document.body.append(dialog)
  dialog.showModal()
  return { result, update }
}
