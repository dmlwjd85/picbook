import { collectDaily } from '../lib/attendance'
import { watchVisits } from '../lib/dailyStars'
import { addReader } from '../lib/familyCloud'
import { activeChild, chooseReader } from '../lib/familyProfile'
import { coins, draftKey, playerList, childBook, sharedField } from '../lib/playgroundFamily'
import { logField } from '../lib/coinLog'
import { chimeraLabels, summary, saveKey } from '../lib/chimeraRecords'
import { offersFor } from './guestTransfer'
import { reviewGames, shouldOffer, when } from './guestPicker'
import { fields, guestGame, unpack } from '../lib/gameProgress'
import { playgroundPath } from '../lib/playgroundEntry'
import { playgroundCards } from './catalog'
import { playingMode, caption as policy, earnPath, studyLabel } from './purse'
import { familySnapshot, resumeFinishes, transfer, showStatus, watchWallet } from './saves'

const title = id => playgroundCards.find(card => card.id === id)?.name ||
  ({ mansion: '저택 탐험', gems: '거상', rr: '철도' }[id] ?? id)
function make(parent, tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text) node.textContent = text
  parent.append(node)
  return node
}
function button(parent, text, click, cls = '') {
  const b = make(parent, 'button', cls, text)
  b.type = 'button'
  b.onclick = click
  return b
}
function avatar(parent, player) {
  const badge = make(parent, 'span', 'orbit-avatar')
  badge.dataset.planet = player.planet
  badge.setAttribute('aria-hidden', 'true')
}
function balance(parent, n) {
  const badge = make(parent, 'span', 'orbit-coins', '별 ' + n + '개')
  badge.setAttribute('aria-label', '놀이터 별 ' + n + '개')
}

// The dialog lives outside the game iframe, including during a QR launch.
// Names, account IDs and wallet information never cross the frame boundary.
function ask(heading, hint, render) {
  const dlg = make(document.body, 'dialog', 'orbit-picker')
  const h = make(dlg, 'h2', '', heading)
  h.id = 'orbit-title'
  dlg.setAttribute('aria-labelledby', h.id)
  make(dlg, 'p', '', hint)
  return new Promise(resolve => {
    const done = choice => { dlg.close(); dlg.remove(); resolve(choice) }
    dlg.oncancel = e => { e.preventDefault(); done(null) }
    render(dlg, done)
    dlg.showModal()
  })
}

async function pick(uid, players, current) {
  return ask('누구의 우주로 놀러 갈까?', players.length
    ? '내 우주를 고르면 게임 기록과 놀이터 별이 함께 따라와요.'
    : '아이 이름이나 별명으로 첫 우주를 만들어 주세요. 비춤 어휘와 픽쳐북에서도 함께 써요.', (dlg, done) => {
    for (const player of players) {
      const row = button(dlg, '', () => done(player), 'orbit-player')
      avatar(row, player)
      make(row, 'strong', '', player.name)
      if (current === player.id) make(row, 'small', '', '선택 중')
      balance(row, player.balance)
    }
    const form = make(dlg, 'form', 'orbit-create')
    if (players.length) {
      form.hidden = true
      const add = button(dlg, '＋ 새 우주 만들기', () => {
        form.hidden = false
        add.hidden = true
        input.focus()
      }, 'orbit-minor')
    }
    const input = make(form, 'input')
    input.placeholder = '아이 별명'
    input.setAttribute('aria-label', '아이 별명')
    input.autocomplete = 'off'
    input.required = true
    input.maxLength = 10
    make(form, 'button', 'orbit-action', '만들기').type = 'submit'
    const message = make(form, 'div')
    message.setAttribute('role', 'alert')
    const cancel = button(dlg, players.length && current ? '취소' : '연구소로 돌아가기', () => done(null), 'orbit-minor')
    form.onsubmit = async e => {
      e.preventDefault()
      if (!input.reportValidity()) return
      const controls = dlg.querySelectorAll('button,input')
      controls.forEach(el => { el.disabled = true })
      dlg.oncancel = ev => ev.preventDefault()
      try {
        const added = await addReader(uid, input.value)
        done({ ...added, balance: 0 })
      } catch (error) {
        controls.forEach(el => { el.disabled = false })
        dlg.oncancel = ev => { ev.preventDefault(); cancel.click() }
        message.textContent = error.message === 'duplicate' ? '이미 쓰는 별명이에요.' :
          error.message === 'invalid' ? '별명을 1~10자로 입력해 주세요.' : '연결을 확인하고 다시 시도해 주세요.'
      }
    }
  })
}

function sharedGames(data) {
  return Object.keys(data[sharedField] || {}).filter(id => Object.hasOwn(fields, id) && data[sharedField][id]?.rev)
}

function options(data, player) {
  const left = coins(data.coinsV1)
  return ask('가족 기록 나누기', '기존 가족 기록에서 ' + player.name + '의 우주로 가져올 항목을 골라 주세요. 남은 기록은 다른 아이가 가져갈 수 있어요.', (dlg, done) => {
    if (left) {
      make(dlg, 'h3', '', '남은 가족 코인 ' + left + '개')
      const form = make(dlg, 'form', 'orbit-create')
      const input = make(form, 'input')
      input.type = 'number'
      input.inputMode = 'numeric'
      input.step = '1'
      input.min = '1'
      input.max = String(left)
      input.required = true
      input.value = '1'
      input.setAttribute('aria-label', '나눠 줄 코인 수')
      make(form, 'button', 'orbit-action', '코인 나누기').type = 'submit'
      form.onsubmit = e => {
        e.preventDefault()
        if (input.reportValidity()) done({ amount: input.valueAsNumber })
      }
    }
    const games = sharedGames(data)
    if (games.length) make(dlg, 'h3', '', '이어받을 게임')
    for (const game of games) {
      const saved = data[sharedField][game]
      const occupied = !!childBook(data, player.id)[game]
      const label = title(game) + (occupied ? ' · 이미 내 기록이 있어요' : (saved.rounds ? ' · ' + saved.rounds + '판' : '') + '  ›')
      button(dlg, label, () => done({ game, rev: saved.rev }), 'orbit-player').disabled = occupied
    }
    button(dlg, '닫기', () => done(null), 'orbit-minor')
  })
}

function confirmGift(player, gift) {
  const item = gift.game ? title(gift.game) + ' 기록' : '가족 코인 ' + gift.amount + '개'
  return ask(player.name + '의 우주로 옮길까요?', item + (gift.game ? '을' : '를') + ' 옮기면 다른 아이에게 다시 줄 수 없어요.', (dlg, done) => {
    button(dlg, player.name + '에게 옮기기', () => done(true), 'orbit-action')
    button(dlg, '취소', () => done(false), 'orbit-minor')
  })
}

export async function playerSession(uid, welcome, direct) {
  const mode = await playingMode(uid)
  let data = await familySnapshot(uid)
  let players = playerList(data)
  let selected = players.find(p => p.id === activeChild(uid)) || (players.length === 1 ? players[0] : null)
  const query = new URLSearchParams(location.search)
  const offered = offersFor(uid, data)
  const review = (query.get('guest') === 'review' && offered.length) || shouldOffer(uid, offered)
  if (query.has('guest')) {
    const url = new URL(location.href)
    url.searchParams.delete('guest')
    history.replaceState(history.state, '', url)
  }
  if (!players.length) {
    selected = await pick(uid, players)
    if (!selected) { location.replace('/'); return }
    data = await familySnapshot(uid)
    players = playerList(data)
  }
  if (review) {
    const dest = await reviewGames(uid, data, query.get('play') || query.get('game'))
    data = await familySnapshot(uid)
    players = playerList(data)
    selected = players.find(p => p.id === (dest || selected)?.id)
  }
  if (!selected) {
    selected = await pick(uid, players)
    if (!selected) { location.replace('/'); return }
    if (!players.some(p => p.id === selected.id)) data = await familySnapshot(uid)
  }
  chooseReader(uid, selected)
  const id = selected.id
  async function refresh() {
    data = await familySnapshot(uid)
    players = playerList(data)
    selected = players.find(p => p.id === id)
    if (!selected) throw Error('missing child')
  }
  if (await resumeFinishes(uid, id, childBook(data,id))) await refresh()
  const wallet = d => d.wordverseV1[id]?.coinsV1 ?? {}
  const reward = async day => {
    if (activeChild(uid) && activeChild(uid) !== id) return
    await collectDaily(uid, id, day)
  }
  if (mode.day) {
    // Commit the gift before showing the price, including a direct game link.
    const today = mode.day()
    if (await collectDaily(uid, id, mode.day)) await refresh()
    watchVisits(reward, mode.day, today)
  } else {
    if (await collectDaily(uid, id)) await refresh()
    watchVisits(reward)
  }
  async function move(gift) {
    if (!await confirmGift(selected, gift)) return false
    await transfer(uid, id, gift)
    await refresh()
    showStatus(selected.name + '의 우주로 옮겼어요.')
    return true
  }
  // Only offer the old family game when this child has no save. Never mix
  // progress across siblings or silently replace a game on a second device.
  async function prepare(game) {
    const saved = childBook(data, id)
    const imports = game ? Object.keys(saved).filter(key => guestGame(key) === game) : []
    const slots = (game === 'chimera' ? Object.keys(chimeraLabels) : [game])
      .filter(key => Object.hasOwn(saved, key)).concat(imports)
    if (slots.some(key => key !== game)) {
      let original = sharedGames(data).includes(game)
      try { original ||= !!localStorage.getItem(draftKey(uid, id, game)) } catch { /* unavailable */ }
      if (original && !slots.includes(game)) slots.unshift(game)
      if (slots.length === 1) return slots[0]
      const receipts = Object.values(data.playgroundGuestImportsV1 || {})
      const choices = await Promise.all(slots.map(async key => {
        const entry = saved[key] ?? data[sharedField]?.[key]
        if (!entry) return { key, detail:'저장 대기 중' }
        const time = receipts.find(r => r.slot === key && r.child === id)?.at?.toMillis?.()
        const extra = time && guestGame(key) ? ' · ' + when(time) : ''
        try {
          const record = await unpack(key,entry)
          if (game !== 'chimera') {
            const status = record.rounds ? record.rounds + '판' : '진행 중'
            return { key, detail:status + (record.score ? ' · ' + record.score : '') + extra }
          }
          const raw = record.slots[saveKey]
          if (!raw) return { key, detail:'처음부터' }
          const stats = summary(raw)
          return { key, detail:'깬 스테이지 ' + stats.cleared + ' · 별 ' + stats.stars + ' · 에센스 ' + stats.essence + extra }
        } catch { return { key, detail:'기록을 확인할 수 없어요', blocked:true } }
      }))
      const slot = await ask(selected.name + '의 ' + title(game), '어떤 기록을 이어 갈까요? 고른 기록에만 저장돼요.', (dlg, done) => {
        for (const {key, detail, blocked} of choices) {
          const row = button(dlg, '', () => done(key), 'orbit-player')
          const label = guestGame(key) ? '비회원 기록' + (imports.length > 1 ? ' ' + (imports.indexOf(key)+1) : '') :
            key === game && !saved[key] && data[sharedField]?.[key] ? '가족 기록' : chimeraLabels[key] || '비춤넷 기록'
          make(row, 'strong', '', label)
          make(row, 'small', '', detail)
          row.disabled = !!blocked
        }
        button(dlg, '놀이터로 돌아가기', () => done(null), 'orbit-minor')
      })
      if (!slot) { location.replace(playgroundPath()); return false }
      if (slot !== game) return slot
    }
    if (!game || !sharedGames(data).includes(game) || childBook(data, id)[game]) return
    const familySaved = data[sharedField][game]
    const choice = await ask(title(game) + ' 기록이 있어요', '이전에 가족 계정으로 플레이한 기록이에요. ' + selected.name + '의 우주에 새 기록을 저장하면 이 우주로는 이전 기록을 옮길 수 없어요.', (dlg, done) => {
      button(dlg, '가족 기록 이어받기', () => done('claim'), 'orbit-action')
      button(dlg, '가족 기록은 남겨 두고 새로 시작', () => done('fresh'), 'orbit-minor')
      button(dlg, '놀이터로 돌아가기', () => done(null), 'orbit-minor')
    })
    if (choice === 'claim' && !await move({ game, rev: familySaved.rev })) return prepare(game)
    if (!choice) { location.replace(playgroundPath()); return false }
  }
  let book, loading = false
  function closeBook() {
    book?.remove()
    book = null
    welcome.querySelector('.orbit-book')?.focus({ preventScroll: true })
  }
  function refreshBook() {
    book?.update({ name: selected.name, balance: selected.balance, log: data.wordverseV1[id][logField],
      today: mode.day, close: closeBook })
  }
  async function showBook() {
    if (loading || book) return
    loading = true
    try {
      const { mountBook } = await import('./mountCoinBook')
      book = mountBook()
      refreshBook()
    } catch { showStatus('코인 통장을 열지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', true) }
    finally { loading = false }
  }
  function render() {
    welcome.replaceChildren()
    welcome.hidden = false
    welcome.classList.add('orbit-bar')
    avatar(welcome, selected)
    const caption = make(welcome, 'div', 'orbit-caption')
    make(caption, 'b', '', selected.name + '의 우주')
    make(caption, 'small', '', '내 기록이 여기에 쌓여요.')
    const passbook = button(welcome, '', showBook, 'orbit-book')
    passbook.setAttribute('aria-haspopup', 'dialog')
    balance(passbook, selected.balance)
    make(passbook, 'span', '', '코인 통장 ›')
    refreshBook()
    const actions = make(welcome, 'div', 'orbit-actions')
    const rule = make(welcome, 'div', 'orbit-rule')
    make(rule, 'strong', '', policy(mode, wallet(data)))
    if (!mode.exempt && !selected.balance) {
      const earn = make(rule, 'a', 'earn-stars', studyLabel)
      earn.href = earnPath
    }
    if (offersFor(uid, data).length) {
      const take = button(actions, '비회원 기록 가져오기', async () => {
        take.disabled = true
        try {
          await refresh()
          const dest = await reviewGames(uid, data)
          if (dest) {
            chooseReader(uid, dest)
            location.reload()
          } else {
            await refresh()
            render()
          }
        } catch { showStatus('연결을 확인하고 다시 시도해 주세요.', true) }
        finally { take.disabled = false }
      }, 'orbit-share')
    }
    const old = sharedGames(data).length
    const left = coins(data.coinsV1)
    if (old || left) {
      const share = button(actions, '가족 기록 나누기', async () => {
        share.disabled = true
        try {
          await refresh()
          const gift = await options(data, selected)
          if (gift) await move(gift)
          render()
        } catch {
          showStatus('기록이 바뀌었거나 연결이 끊겼어요. 다시 열어 확인해 주세요.', true)
        } finally { share.disabled = false }
      }, 'orbit-share')
      make(caption, 'small', 'orbit-left', '가족 ' + [old && '게임 ' + old + '개', left && '코인 ' + left + '개'].filter(Boolean).join(' · '))
    }
    button(actions, '우주 바꾸기', async () => {
      try {
        await refresh()
        const player = await pick(uid, players, id)
        if (player) {
          const stored = chooseReader(uid, player)
          if (stored) location.reload()
          else showStatus('우주를 기억할 수 없어요. 브라우저의 사이트 저장 설정을 확인해 주세요.', true)
        }
      } catch { showStatus('연결을 확인하고 다시 시도해 주세요.', true) }
    })
  }
  if (!direct) {
    render()
    const url = new URL(location.href)
    if (url.searchParams.get('coins') === '1') {
      url.searchParams.delete('coins')
      history.replaceState(history.state, '', url)
      void showBook()
    }
    const summary = d => JSON.stringify([playerList(d), d.wordverseV1?.[id]?.[logField]?.head, coins(d.coinsV1), sharedGames(d)])
    await watchWallet(uid, id, next => {
      if (summary(data) === summary(next)) return
      const updated = playerList(next)
      const current = updated.find(p => p.id === id)
      if (!current) { location.reload(); return }
      data = next
      players = updated
      selected = current
      render()
    })
  }
  return { id, prepare, mode, name: selected.name }
}
