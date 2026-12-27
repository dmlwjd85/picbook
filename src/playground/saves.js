import { doc, FieldPath, getDocFromServer, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { cleanProgress, fields, loadGuest, saveGuest, pack, unpack } from '../lib/gameProgress'

const field = 'playgroundV1'
const pending = 'bichum:game-draft:1:'
const status = document.createElement('div')
status.className = 'save-status'
status.setAttribute('role', 'status')
let hide
export function showStatus(text, failure = false) {
  if (!status.isConnected) document.body.append(status)
  status.textContent = text
  status.hidden = false
  status.classList.toggle('problem', failure)
  clearTimeout(hide)
  if (!failure) hide = setTimeout(() => { status.hidden = true }, 3400)
}
function checkAccount(uid) {
  const current = getPicbookAuth()?.currentUser
  if (!uid || uid !== current?.uid || current.isAnonymous) throw Error('account changed')
}
function summary(progress) {
  return (progress.rounds ? ' · ' + progress.rounds + '판 완료' : '') + (progress.score ? ' · 최근 ' + progress.score : '')
}
function readDraft(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function removeDraft(key, rev) {
  try { if (readDraft(key)?.rev === rev) localStorage.removeItem(key) } catch { /* no persistent storage */ }
}

export async function openSave(game, uid) {
  if (!game) return { keys: [], progress: { slots: {} }, change() {}, flush() {} }
  const keys = fields[game]
  let progress = cleanProgress(game)
  let db, ref, base, dirty, writing, retry, timer, lastEnd = 0, conflict = false
  const key = pending + uid + ':' + game
  if (uid) {
    db = await getPicbookFirestore()
    checkAccount(uid)
    ref = doc(db, 'users', uid)
    const profile = await getDocFromServer(ref)
    checkAccount(uid)
    if (!profile.exists()) throw Error('missing account')
    const saved = profile.get(field)?.[game]
    progress = await unpack(game, saved)
    base = saved?.rev ?? null
    const draft = readDraft(key)
    if (draft?.rev && draft.base === base) {
      progress = cleanProgress(game, draft.progress)
      dirty = draft
    } else if (draft?.rev) {
      removeDraft(key, draft.rev)
      if (draft.rev !== base) showStatus('다른 기기에서 저장한 최신 기록을 불러왔어요.')
    }
    // Dongne reopens the frame on each city change. A routine load message
    // would cover its city picker each time. Keep conflict and error notices.
    if (game !== 'dongne' && (base || dirty)) showStatus('계정 기록을 불러왔어요' + summary(progress))
  } else {
    progress = loadGuest(game) || progress
    if (game !== 'dongne') showStatus('한 판 맛보기 · 가입하면 이 기록이 이어져요')
  }

  function remember() {
    try { localStorage.setItem(key, JSON.stringify(dirty)) } catch { /* online writes still work */ }
  }
  async function flush() {
    clearTimeout(timer)
    timer = null
    if (!uid || !dirty || writing || conflict) return
    const next = dirty
    writing = true
    try {
      checkAccount(uid)
      const packed = await pack(next.progress, next.rev)
      // Compare only this game. A family, book or another game's update is independent.
      await runTransaction(db, async tx => {
        const profile = await tx.get(ref)
        checkAccount(uid)
        const games = profile.get(field) || {}
        const remote = games[game]?.rev ?? null
        if (remote === next.rev) return
        if (remote !== base) throw Error('newer save')
        if (new Blob([JSON.stringify({ ...games, [game]: packed })]).size > 630000) throw Error('large save')
        tx.update(ref, new FieldPath(field, game), packed)
      })
      base = next.rev
      if (dirty === next) {
        dirty = null
        removeDraft(key, next.rev)
        if (next.completed || retry) showStatus('계정에 저장했어요' + summary(next.progress))
      } else {
        dirty.base = base
        remember()
        timer = setTimeout(flush, 200)
      }
      retry = false
    } catch (error) {
      if (error.message === 'account changed') return
      if (error.message === 'newer save') {
        conflict = true
        showStatus('다른 기기의 새 기록을 보호하기 위해 저장을 멈췄어요. 다시 열어 주세요.', true)
      } else if (error.message === 'large save' || error.code === 'invalid-argument') {
        showStatus('저장 용량이 부족해 계정에 반영하지 못했어요.', true)
      } else {
        showStatus('계정 저장 대기 중 · 연결되면 다시 시도해요.', true)
        retry = true
        timer = setTimeout(flush, 30000)
      }
    } finally { writing = false }
  }
  function change(slots, finish, detail) {
    if (conflict) return
    if (finish && Date.now() - lastEnd < 1500) finish = false
    if (finish) lastEnd = Date.now()
    const next = cleanProgress(game, {
      slots: slots ?? progress.slots,
      rounds: progress.rounds + Number(finish),
      score: (finish && detail) || progress.score,
    })
    if (!finish && JSON.stringify(next.slots) === JSON.stringify(progress.slots)) return
    progress = next
    if (!uid) {
      try { saveGuest(game, next) }
      catch { showStatus('임시 저장이 차단돼 가입 후 이어받기가 어려워요.', true) }
      return
    }
    dirty = { rev: crypto.randomUUID(), base, progress, completed: finish || dirty?.completed || false }
    remember()
    if (finish) void flush()
    else if (!timer && !writing) timer = setTimeout(flush, 6000)
  }
  if (dirty) void flush()
  return { keys, progress, change, flush }
}
