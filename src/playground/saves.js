import { readThemes, themeSlot, validTheme } from './themeLives'
import { collectDaily } from '../lib/attendance'
import { starKey } from '../lib/starGifts'
import { doc, deleteField, FieldPath, serverTimestamp, getDocFromServer, onSnapshot, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { settle } from '../lib/roundCoins'
import { cleanProgress, fields, saveFields, baseGame, guestGame, saveKeys, loadGuest, saveGuest, pack, unpack } from '../lib/gameProgress'
import { appendCoin, logField } from '../lib/coinLog'
import { coins, booksField, sharedField, childBook, checkSize, draftKey, splitCoins, familyGame, coinField } from '../lib/playgroundFamily'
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

// One revision owns both the final game state and its price. A retry of a
// committed revision (including a lost response) must never debit twice.
async function persist(ref, uid, child, game, next) {
  checkAccount(uid)
  const packed = await pack(next.progress, next.rev)
  return runTransaction(ref.firestore, async tx => {
    const profile = await tx.get(ref)
    checkAccount(uid)
    const data = profile.data()
    const remote = childBook(data, child)[game]?.rev ?? null
    const wallet = data.wordverseV1[child][coinField] ?? {}
    if (remote === next.rev) return { paid: wallet.lastPaid, wallet }
    if (remote !== next.base && remote !== next.prior) throw Error('newer save')
    checkSize(data, child, game, packed)
    const path = new FieldPath(booksField, child, game)
    if (!next.charge) {
      tx.update(ref, path, packed)
      return
    }
    const admin = await tx.get(doc(ref.firestore, 'admins', uid))
    checkAccount(uid)
    if (admin.exists()) {
      tx.update(ref, path, packed)
      return { paid: 'exempt', wallet }
    }
    const result = settle(wallet, next.charge)
    const key = result.paid === 'free' ? 'day' : 'used'
    const field = name => new FieldPath('wordverseV1', child, coinField, name)
    // Never replace got, including rewards arriving from vocabulary in another tab.
    const log = appendCoin(data.wordverseV1[child][logField], {
      kind: result.paid === 'free' ? 'free' : 'play', ref: baseGame(game),
      delta: result.paid === 'free' ? 0 : -1, left: coins(result.wallet),
    }, serverTimestamp())
    tx.update(ref, path, packed, field(key), result.wallet[key], field('lastPaid'), result.paid,
      new FieldPath('wordverseV1', child, logField), log)
    return result
  })
}

export async function resumeFinishes(uid, child, book = {}) {
  let refresh = false
  for (const game of [...Object.keys(saveFields), ...Object.keys(book).filter(guestGame)]) {
    const key = draftKey(uid, child, game)
    const draft = readDraft(key)
    if (!draft?.rev || !draft.charge) continue
    try {
      draft.progress = cleanProgress(game, draft.progress)
      await persist(await account(uid), uid, child, game, draft)
    } catch (e) {
      if (!['newer save', 'round unavailable'].includes(e.message)) throw e
      showStatus('다른 기기의 최신 기록을 유지했어요. 별은 추가로 쓰지 않았어요.')
    }
    removeDraft(key, draft.rev)
    refresh = true
  }
  return refresh
}

// One short-lived, private checkpoint per signed-in child. It is separate
// from guest imports, completed rounds, the wallet and the local reconnect hint.
function checkpointFor(data, child) {
  const entry = data?.dongnePauseV1?.[child]
  if (!entry?.value || entry.value.until <= Date.now()) return null
  return entry.value
}

function checkpointStore(ref, uid, child, profile, slot) {
  const scope = slot === 'dongne' ? child : child + '_' + slot
  let current = checkpointFor(profile, scope)
  let rev = profile.dongnePauseV1?.[scope]?.rev ?? null
  return {
    get value() { return current },
    async write(value) {
      if (value !== null) {
        if (!value || !['solo','room'].includes(value.mode) || !Number.isSafeInteger(value.until) ||
          value.until < Date.now() || value.until > Date.now() + 3900000 ||
          !/^[a-z]{2,24}$/.test(value.pack) || !Number.isSafeInteger(value.turn) ||
          typeof value.body !== 'string' || new Blob([value.body]).size > 48000) throw Error('invalid checkpoint')
        value = { mode:value.mode, until:value.until, pack:value.pack, turn:value.turn, body:value.body }
      }
      const next = crypto.randomUUID(), expected = rev
      checkAccount(uid)
      await runTransaction(ref.firestore, async tx => {
        const profile = await tx.get(ref)
        checkAccount(uid)
        const data = profile.data()
        childBook(data, child)
        if ((data.dongnePauseV1?.[scope]?.rev ?? null) !== expected) throw Error('newer checkpoint')
        const entry = { rev:next, value }
        const pending = { ...data.dongnePauseV1, [scope]:entry }
        if (value && new Blob([JSON.stringify(pending)]).size > 160000) throw Error('large save')
        tx.update(ref, new FieldPath('dongnePauseV1',scope), entry)
      })
      current = value
      rev = next
    },
  }
}

export async function openSave(game, uid, child, gate) {
  if (!game) return { keys: [], progress: { slots: {} }, change() {}, flush() {} }
  const keys = saveKeys(game)
  let progress = cleanProgress(game)
  let db, ref, base, checkpoint, dirty, writing, retry, timer, lastEnd = 0, conflict = false, wallet, later
  const key = uid ? draftKey(uid, child, game) : ''
  if (uid) {
    db = await getPicbookFirestore()
    checkAccount(uid)
    ref = doc(db, 'users', uid)
    const profile = await getDocFromServer(ref)
    checkAccount(uid)
    if (!profile.exists()) throw Error('missing account')
    wallet = profile.data().wordverseV1?.[child]?.[coinField] ?? {}
    const saved = childBook(profile.data(), child)[game]
    if (baseGame(game) === 'dongne') checkpoint = checkpointStore(ref, uid, child, profile.data(), game)
    progress = await unpack(game, saved)
    base = saved?.rev ?? null
    const draft = readDraft(key)
    if (draft?.rev && (draft.base === base || draft.prior === base)) {
      progress = cleanProgress(game, draft.progress)
      dirty = draft
    } else if (draft?.rev) {
      removeDraft(key, draft.rev)
      if (draft.rev !== base) showStatus('다른 기기에서 저장한 최신 기록을 불러왔어요.')
    }
  } else {
    progress = loadGuest(game) || progress
  }

  const play = baseGame(game)
  const hearts = () => readThemes(play, progress.slots)
  let settling, buying
  function remember() {
    try { localStorage.setItem(key, JSON.stringify(dirty)) } catch { /* online writes still work */ }
  }
  function flush() {
    if (buying) return buying
    if (writing) return settling
    return settling = write()
  }
  async function write() {
    clearTimeout(timer)
    timer = null
    if (!uid || !dirty || writing || conflict) return
    const next = dirty
    writing = next.rev
    try {
      const receipt = await persist(ref, uid, child, game, next)
      base = next.rev
      if (dirty === next) {
        dirty = null
        removeDraft(key, next.rev)
        if (next.charge) {
          gate?.saved(receipt)
          if (gate?.resting && receipt.paid === 'coin')
            showStatus('도전 한 번에 비춤 별 1개를 썼어요 · 남은 별 ' + coins(receipt.wallet) + '개')
          else if (retry) showStatus('계정에 저장했어요' + summary(next.progress))
        } else if (next.completed || retry) showStatus('계정에 저장했어요' + summary(next.progress))
      } else {
        dirty.base = base
        remember()
        timer = setTimeout(flush, 200)
      }
      retry = false
    } catch (error) {
      if (error.message === 'account changed') return
      if (error.message === 'round unavailable' || error.message === 'newer save') {
        conflict = true
        removeDraft(key, next.rev)
        const text = error.message === 'round unavailable'
          ? '다른 기기에서 먼저 한 판을 마쳤어요. 이번 판은 저장하지 않았고 별도 쓰지 않았어요.'
          : '다른 기기의 새 기록을 보호하기 위해 저장을 멈췄어요. 다시 열어 주세요.'
        if (gate) gate.fail(text)
        else showStatus(text, true)
        return
      }
      if (error.message === 'missing child') {
        gate?.fail('이 우주를 찾을 수 없어요. 놀이터에서 다시 선택해 주세요.')
        conflict = true
        showStatus('이 우주를 찾을 수 없어요. 놀이터에서 다시 선택해 주세요.', true)
        return
      }
      if (error.message === 'large save' || error.code === 'invalid-argument') {
        gate?.fail('저장 용량이 부족해요. 별을 차감하지 않았어요.')
        showStatus('저장 용량이 부족해 계정에 반영하지 못했어요.', true)
      } else {
        showStatus('계정 저장 대기 중 · 연결되면 다시 시도해요.', true)
        if (next.charge) gate?.waiting()
        retry = true
        timer = setTimeout(flush, 30000)
      }
    } finally { writing = false }
    if (later && !dirty) {
      const slots = later
      later = null
      change(slots)
    }
  }
  // The receipt and the three lives share one revision. A failed start is
  // never queued for an automatic debit later, unlike a completed offline round.
  function startTheme(theme, day) {
    if (!uid || !validTheme(play, theme) || conflict) throw Error('theme unavailable')
    if (buying) return buying
    buying = (async () => {
      if (writing) await settling
      if (conflict || dirty?.charge || hearts()[theme]) throw Error('refresh theme')
      clearTimeout(timer)
      timer = null
      const slots = { ...progress.slots, [themeSlot]:JSON.stringify({ ...hearts(), [theme]:3 }) }
      const next = { base, rev:crypto.randomUUID(), progress:{ ...progress, slots }, charge:{ day, price:'coin' } }
      const receipt = await persist(ref,uid,child,game,next)
      if (dirty) removeDraft(key,dirty.rev)
      progress = next.progress
      base = next.rev
      dirty = null
      retry = false
      return receipt
    })().finally(() => {
      buying = null
      if (later) {
        const slots = later
        later = null
        change(slots)
      }
      if (dirty) void flush()
    })
    return buying
  }
  function lose(theme, remaining) {
    const map = hearts()
    if (!uid || !validTheme(play,theme) || !map[theme] || buying || !Number.isInteger(remaining) ||
        remaining < 0 || remaining >= map[theme]) return
    if (remaining) map[theme] = remaining
    else delete map[theme]
    change(progress.slots, false, '', false, JSON.stringify(map))
    void flush()
  }
  function change(slots, finish, detail, rest, lives) {
    if (conflict) return
    if (buying) { later = slots; return }
    // Upgrades made on the result screen wait for the priced revision to settle.
    // Joining them to it would carry the same price into a second revision.
    if (gate && !finish && dirty?.charge) {
      later = slots
      return
    }
    if (!gate && finish && Date.now() - lastEnd < 1500) finish = false
    if (finish) lastEnd = Date.now()
    // The collectible belongs to the same child and record as the game.
    // An older frame may still be sending just its stamps and replay history.
    const badgeKey = play === 'lens' || play === 'mansion' ? play + '-perfect-v1' : null
    const updated = { ...(slots ?? progress.slots), [themeSlot]:lives ?? progress.slots[themeSlot] }
    if (badgeKey && updated[badgeKey] == null) updated[badgeKey] = progress.slots[badgeKey]
    const next = cleanProgress(game, {
      slots: updated,
      rounds: progress.rounds + Number(finish),
      score: (finish && detail) || progress.score,
    })
    if (!finish && JSON.stringify(next.slots) === JSON.stringify(progress.slots)) return
    const cityChange = baseGame(game) === 'dongne' && (next.slots['dongne-wallet'] !== progress.slots['dongne-wallet']
      || next.slots['dongne-pack'] !== progress.slots['dongne-pack'])
    const badgeChange = badgeKey && next.slots[badgeKey] !== progress.slots[badgeKey]
    progress = next
    if (!uid) {
      try { saveGuest(game, next) }
      catch { showStatus('임시 저장이 차단돼 가입 후 이어받기가 어려워요.', true) }
      return
    }
    const charge = finish && gate ? gate.finish(rest) : dirty?.charge
    dirty = { rev: crypto.randomUUID(), base, prior: writing || undefined, progress, charge,
      completed: finish || dirty?.completed || false }
    remember()
    if (finish || cityChange || badgeChange) void flush()
    else if (!timer && !writing) timer = setTimeout(flush, baseGame(game) === 'chimera' ? 1200 : 6000)
  }
  if (dirty) void flush()
  return { keys, progress, change, flush, wallet, checkpoint, hearts, startTheme, lose }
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
      const reader = profile.data().wordverseV1[child]
      const log = appendCoin(reader[logField], {
        kind: 'gift', ref: '', delta: gift.amount, left: coins({ ...reader[coinField], got }),
      }, serverTimestamp())
      tx.update(ref, new FieldPath('wordverseV1', child, logField), log,
        new FieldPath('wordverseV1', child, coinField, 'got'), got,
        new FieldPath(coinField, 'used'), used)
    }
  })
}

// Keep only the signed-in lobby subscribed. A game session reads its own
// latest revision on entry and never swaps its player during a round.
export async function watchWallet(uid, child, listener) {
  const ref = await account(uid)
  const stop = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites || !snap.exists()) return
    if (getPicbookAuth()?.currentUser?.uid === uid) listener(snap.data())
  }, () => showStatus('남은 별을 확인하지 못했어요. 다시 열어 확인해 주세요.'))
  const error = () => showStatus('선물한 별을 불러오지 못했어요. 다시 열어 확인해 주세요.', true)
  const gifts = onSnapshot(doc(ref, 'passes', starKey(child)), { includeMetadataChanges: true }, item => {
    if (item.metadata.fromCache || item.metadata.hasPendingWrites || !item.exists()) return
    void collectDaily(uid, child).catch(error)
  }, error)
  window.addEventListener('pagehide', gifts, { once: true })
  window.addEventListener('pagehide', stop, { once: true })
}
