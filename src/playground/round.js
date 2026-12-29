import { boardPath, boardShelf, playgroundAuthQuery, playgroundPath } from '../lib/playgroundEntry.ts'

import { rememberGame } from './returnGame'
import { boardTitle } from './catalog.ts'
import { baseGame, dongneRoomScope, roomCache } from '../lib/gameProgress'
import { openSave, showStatus, watchWallet } from './saves.js'
import { installedApp, roundGate, trialIntro, trialResult, offerStars } from './purse.js'
import { detectiveSession } from './detective'
import { setupGameScreen } from './screen.js'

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
export function openGame([id, app], member, params, player) {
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
  function updateTitle() {
    frame.title = boardTitle(play) || app.name
    document.title = frame.title
    document.querySelector('#game-launch strong').textContent = frame.title
  }
  frame.allow = 'fullscreen; clipboard-write; screen-wake-lock'
  frame.allowFullscreen = true
  frame.referrerPolicy = 'origin'
  let roomScope, reconnect
  const gate = roundGate(player, frame, id)
  const trial = !member && !installedApp()
  const store = trial && storage()
  let closeTrial
  let watching = false, detective = null, themed = false
  const key = () => 'bichum:trial:v1:' + id + (play ? ':' + play : '')
  const spent = () => trial && (!board || play) && store?.getItem(key()) === '1'
  const loginUrl = import.meta.env.BASE_URL + 'login' + playgroundAuthQuery(id, pack, params)
  const signup = () => location.replace(import.meta.env.BASE_URL + 'signup' + playgroundAuthQuery(id, pack, params))
  if (spent()) return signup()

  let closing = false
  let tried = false
  let separateTrial = false
  let active = false
  let save, channel, generation = 0
  const screen = document.fullscreenEnabled && setupGameScreen(failed => {
    if (active && frame.isConnected) frame.contentWindow.postMessage({
      type: 'bichum:screen', game: id, play, channel, fullscreen: !!document.fullscreenElement, failed,
    }, host)
  }, () => closing, id)
  window.addEventListener('storage', event => {
    if (!closing && event.key === key() && spent()) signup()
  })
  // "Game list" inside a board game opens the app's shelf. Show the playground instead,
  // after giving a pending save a moment to reach the account.
  async function toPlayground(records = false) {
    closing = true
    active = false
    frame.inert = true
    await Promise.race([save?.flush(), new Promise(done => setTimeout(done, 1200))])
    location.replace(playgroundPath() + (records ? '?chimera=records' : ''))
  }
  function endTrial() {
    closing = true
    frame.inert = true
    document.exitFullscreen?.().catch(() => {})
    trialResult(signup, themed ? 'lens' : id, separateTrial, loginUrl)
  }
  const message = async event => {
    if (event.origin !== host || event.source !== frame.contentWindow) return
    const data = event.data
    if (data?.game !== id || typeof data.play !== 'string') return
    if (data.play && (!board || !boardPath(data.play))) return
    if (data.type === 'bichum:ready') {
      if (closing || gate?.pending || detective?.busy) return
      themed = data.themePlay === 1 && board && ['lens','mansion'].includes(data.play)
      detective = null
      if (board && boardShelf(data.play, params.get('view'))) return toPlayground()
      closeTrial?.()
      const turn = ++generation
      active = false
      channel = data.channel
      const previous = save
      save = null
      if (previous) {
        await previous.flush()
        if (turn !== generation || closing || !frame.isConnected) return
      }
      if (board && play !== data.play) {
        play = data.play
        updateTitle()
        for (const key of ['room', 'role', 'join', 'view']) params.delete(key)
        params.set('play', play)
        history.replaceState(null, '', playgroundPath(id, null, params))
      }
      if (spent()) return signup()
      try {
        const game = board ? play : id
        const choice = await player?.prepare(game)
        if (choice === false) return
        const slot = choice && baseGame(choice) === game ? choice : game
        if (turn !== generation || !frame.isConnected) return
        const loaded = await openSave(slot, member, player?.id, themed ? null : gate)
        if (turn !== generation || !frame.isConnected) return
        if (id === 'dongne') {
          roomScope = dongneRoomScope(member, slot === game ? player?.id : player.id + '_' + slot)
          reconnect = roomCache(roomScope)
        }
        save = loaded
        if (themed && gate) {
          detective = detectiveSession(save,player,play,
            message => frame.contentWindow.postMessage({ ...message, game:id, play, channel },host),
            () => turn === generation && !closing && active && frame.isConnected)
        }
      } catch {
        if (turn === generation) {
          showStatus('계정 기록을 불러오지 못했어요. 안전하게 다시 열려면 눌러 주세요.', true)
          document.querySelector('.save-status').onclick = () => location.reload()
        }
        return
      }
      const start = () => {
        if (turn !== generation || !frame.isConnected) return
        active = true
        document.documentElement.classList.remove('opening-game')
        document.body.dataset.screenOwner = id === 'dongne' || data.fullscreenControl === true
          ? 'game' : board && (!play || boardTitle(play)) ? 'board' : 'host'
        window.dispatchEvent(new Event('bichum:screen-ready'))
        // The account owns the save even when the master or installed app plays for free.
        if (member && id === 'chimera') showStatus('비춤넷 연결됨 · ' + player.name + '의 우주에 자동 저장')
        frame.contentWindow.postMessage({
          type: 'bichum:enter', game: id, play, channel, guest: !member, stars: !!gate, owned: !!member || trial,
          fullscreen: screen ? !!document.fullscreenElement : undefined,
          ...(id === 'chimera' && member ? { records: true } : {}),
          keys: save.keys, slots: Object.fromEntries(save.keys.map(k => [k,save.progress.slots[k]]).filter(([,v]) => v !== undefined)),
          ...(themed ? { themePlay:1, trial, hearts:detective ? save.hearts() : {} } : {}),
          ...(save.checkpoint ? { checkpoint:save.checkpoint.value } : {}),
          ...(roomScope ? { roomScope, resume: reconnect.read() } : {}),
        }, host)
      }
      if (gate && (!board || play)) {
        if (detective) start()
        else gate.enter(save.wallet, start)
        if (!watching) {
          watching = true
          void watchWallet(member, player.id, profile => {
            const wallet = profile.wordverseV1?.[player.id]?.coinsV1 ?? {}
            if (detective) detective.update(wallet)
            else gate.update(wallet)
          }).catch(() => { watching = false })
        }
      } else if (trial && (!board || play)) {
        frame.inert = true
        closeTrial = trialIntro(frame.title, () => { frame.inert = false; start() }, themed ? 'lens' : id, id === 'chimera' ? loginUrl : undefined)
      } else start()
    } else if (detective && active && !closing && data.channel === channel && data.play === play &&
      (data.type === 'bichum:theme' || data.type === 'bichum:heart')) {
      await detective.receive(data)
    } else if (id === 'chimera' && member && active && !closing && channel &&
      data.channel === channel && !data.play && data.type === 'bichum:records') {
      return toPlayground(true)
    } else if (id === 'chimera' && !member && active && !closing && channel &&
      data.channel === channel && !data.play && data.type === 'bichum:login') {
      // Never take a URL or an identity from the game frame.
      closing = true
      location.assign(loginUrl)
    } else if (id === 'dongne' && member && save?.checkpoint && active && !closing && channel &&
      data.channel === channel && data.type === 'bichum:checkpoint' && !data.play && typeof data.request === 'string') {
      const session = save
      let ok = false
      try { await session.checkpoint.write(data.value); ok = true } catch { /* retain the previous save */ }
      if (active && !closing && session === save && channel === data.channel)
        frame.contentWindow.postMessage({type:'bichum:checkpoint-ack', game:id, play, channel, request:data.request, ok}, host)
    } else if (roomScope && channel && data.type === 'bichum:resume' && active && !closing &&
      data.channel === channel && play === data.play) {
      reconnect.write(data.value)
    } else if (screen && channel && data.type === 'bichum:screen' && active && !closing &&
      data.channel === channel && play === data.play) {
      void screen(data.op)
    } else if (data.type === 'bichum:next' && active && !closing && data.channel === channel && play === data.play) {
      // The child has seen the result and is starting another stage.
      if (gate) gate.next()
      else if (tried) endTrial()
    } else if (active && data.channel === channel && play === data.play && (!board || play) &&
      (data.type === 'bichum:finish' || data.type === 'bichum:save')) {
      const finish = data.type === 'bichum:finish'
      if (gate && !detective && !gate.playing && (finish || !gate.resting)) return
      if ((closing || tried) && finish) return
      const rest = data.rest === true
      // A separate Chimera account still consumes its guest trial, but never
      // produces a guest record that could be offered for import on signup.
      const separate = !member && id === 'chimera' && data.separate === true
      if (separate && finish) separateTrial = true
      try { if (!separate) save.change(data.slots, finish, data.detail, rest) }
      catch { showStatus('게임 기록을 저장할 수 없어요. 저장 용량을 확인해 주세요.', true) }
      if (finish && detective) return offerStars()
      if (!finish || gate) return
      if (!trial) return offerStars()
      try { store?.setItem(key(), '1') } catch { /* Still show signup. */ }
      if (rest) tried = true
      else endTrial()
    }
  }
  // Resolve the game at the click, since board games can change inside the frame.
  document.addEventListener('click', event => {
    if (!event.target.closest?.('a.earn-stars') || event.defaultPrevented) return
    rememberGame(member, player?.id, id, play, pack, frame.title)
  })
  window.addEventListener('message', message)
  window.addEventListener('online', () => save?.flush())
  window.addEventListener('pagehide', () => save?.flush())
  document.addEventListener('visibilitychange', () => { if (document.hidden) void save?.flush() })
  updateTitle()
  document.body.classList.add('in-game')
  frame.src = url.href
  document.body.append(frame)
}
