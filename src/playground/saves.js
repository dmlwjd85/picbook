import { doc, deleteField, FieldPath, getDocFromServer, onSnapshot, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { cleanProgress, fields, loadGuest, saveGuest, pack, unpack } from '../lib/gameProgress'
import { booksField, sharedField, childBook, checkSize, draftKey, splitCoins, familyGame, coinField } from '../lib/playgroundFamily'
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

export async function openSave(game, uid, child) {
  if (!game) return { keys: [], progress: { slots: {} }, change() {}, flush() {} }
  const keys = fields[game]
  let progress = cleanProgress(game)
  let db, ref, base, dirty, writing, retry, timer, lastEnd = 0, conflict = false
  const key = uid ? draftKey(uid, child, game) : ''
  if (uid) {
    db = await getPicbookFirestore()
    checkAccount(uid)
    ref = doc(db, 'users', uid)
    const profile = await getDocFromServer(ref)
    checkAccount(uid)
    if (!profile.exists()) throw Error('missing account')
    const saved = childBook(profile.data(), child)[game]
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
  } else {
    progress = loadGuest(game) || progress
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
        const games = childBook(profile.data(), child)
        const remote = games[game]?.rev ?? null
        if (remote === next.rev) return
        if (remote !== base) throw Error('newer save')
        checkSize(profile.data(), child, game, packed)
        tx.update(ref, new FieldPath(booksField, child, game), packed)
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
      if (error.message === 'missing child') {
        conflict = true
        showStatus('이 우주를 찾을 수 없어요. 놀이터에서 다시 선택해 주세요.', true)
        return
      }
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

async function account(uid) {
  const db = await getPicbookFirestore()
  checkAccount(uid)
  return doc(db, 'users', uid)
}

// An older tab may have closed before its final family-level upload. Recover
// only drafts based on the exact family revision. Never put one in a child's slot.
export async function familySnapshot(uid) {
  const ref = await account(uid)
  const snap = await getDocFromServer(ref)
  checkAccount(uid)
  if (!snap.exists()) throw Error('missing account')
  const data = snap.data()
  for (const game of Object.keys(fields)) {
    const key = pending + uid + ':' + game
    const draft = readDraft(key)
    if (!draft?.rev) continue
    const shared = data[sharedField]?.[game]
    if (draft.rev === shared?.rev) { removeDraft(key, draft.rev); continue }
    if (draft.base !== (shared?.rev ?? null)) continue
    const packed = await pack(cleanProgress(game, draft.progress), draft.rev)
    await runTransaction(ref.firestore, async tx => {
      const latest = await tx.get(ref)
      checkAccount(uid)
      if ((latest.get(sharedField)?.[game]?.rev ?? null) !== draft.base) throw Error('newer save')
      tx.update(ref, new FieldPath(sharedField, game), packed)
    })
    data[sharedField] = { ...data[sharedField], [game]: packed }
    removeDraft(key, draft.rev)
  }
  return data
}

export async function transfer(uid, child, gift) {
  const ref = await account(uid)
  await runTransaction(ref.firestore, async tx => {
    const profile = await tx.get(ref)
    checkAccount(uid)
    if (!profile.exists()) throw Error('missing account')
    if (gift.game) {
      const saved = familyGame(profile.data(), child, gift.game, gift.rev)
      if (readDraft(draftKey(uid, child, gift.game))?.rev) throw Error('newer save')
      tx.update(ref, new FieldPath(booksField, child, gift.game), saved,
        new FieldPath(sharedField, gift.game), deleteField())
    } else {
      const { got, used } = splitCoins(profile.data(), child, gift.amount)
      tx.update(ref, new FieldPath('wordverseV1', child, coinField, 'got'), got,
        new FieldPath(coinField, 'used'), used)
    }
  })
}

// Keep only the signed-in lobby subscribed. A game session reads its own
// latest revision on entry and never swaps its player during a round.
export async function watchWallet(uid, listener) {
  const ref = await account(uid)
  const stop = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites || !snap.exists()) return
    if (getPicbookAuth()?.currentUser?.uid === uid) listener(snap.data())
  }, () => showStatus('코인 잔액을 새로 받지 못했어요. 다시 열어 확인해 주세요.'))
  window.addEventListener('pagehide', stop, { once: true })
}
