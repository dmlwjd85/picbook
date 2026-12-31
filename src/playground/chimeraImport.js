import { doc, FieldPath, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { chooseReader } from '../lib/familyProfile'
import { booksField, playerList, childBook, checkSize, draftKey } from '../lib/playgroundFamily'
import { cleanProgress, pack } from '../lib/gameProgress'
import { checkRecord, chimeraLabels, importSlot, receiptField, saveKey, validSource } from '../lib/chimeraRecords'
import { playgroundPath } from '../lib/playgroundEntry'

const origin = 'https://dmlwjd85.github.io'
const transferUrl = origin + '/chimera-defense/transfer.html'
const messages = {
  'account changed': '비춤넷 계정이 바뀌었어요. 놀이터를 다시 열어 주세요.',
  'missing child': '아이 정보가 바뀌었어요. 다시 선택해 주세요.',
  'large save': '저장 공간이 부족해요. 기존 기록은 그대로 두었어요.',
  'occupied': '이 아이에게 같은 종류의 기록이 이미 있어요. 덮어쓰지 않았어요.',
  'duplicate': '이 키메라 계정은 우리 가족이 이미 가져왔어요. 다시 복사하지 않아요.',
  'changed': '확인하는 동안 원본이 바뀌었어요. 최신 기록을 다시 확인해 주세요.',
  'unavailable': '키메라에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
}
function checkUser(uid) {
  const current = getPicbookAuth()?.currentUser
  if (!uid || current?.uid !== uid || current.isAnonymous) throw Error('account changed')
}
async function account(uid) {
  const db = await getPicbookFirestore()
  checkUser(uid)
  return doc(db, 'users', uid)
}
function occupied(data, uid, child, slot) {
  if (Object.hasOwn(childBook(data, child), slot)) return true
  // Unsent local updates must not be replaced by an import, even if the
  // account document is temporarily missing a slot.
  return localStorage.getItem(draftKey(uid, child, slot)) !== null
}
function verifySource(data, source) {
  if (!validSource(source)) throw Error('invalid source')
  if (Object.hasOwn(data[receiptField] ?? {}, source)) throw Error('duplicate')
}
export async function importRecord(uid, target, preview, value) {
  const { source, method, stats } = preview
  const slot = importSlot(method)
  const raw = checkRecord(value, stats)
  const progress = cleanProgress(slot, { slots: { [saveKey]: raw } })
  const packed = await pack(progress, crypto.randomUUID())
  const ref = await account(uid)
  // A single family document serializes imports, concurrent gameplay and
  // sibling selections. The receipt and the new slot always commit together.
  return runTransaction(ref.firestore, async tx => {
    const snapshot = await tx.get(ref)
    checkUser(uid)
    if (!snapshot.exists()) throw Error('account changed')
    const data = snapshot.data()
    verifySource(data, source)
    const child = playerList(data).find(p => p.id === target.id)
    if (!child || child.name !== target.name || child.createdAt !== target.createdAt) throw Error('missing child')
    if (occupied(data, uid, child.id, slot)) throw Error('occupied')
    checkSize(data, child.id, slot, packed)
    tx.update(ref, new FieldPath(booksField, child.id, slot), packed,
      new FieldPath(receiptField, source), { child:child.id, slot, at:serverTimestamp() })
  })
}

function node(parent, tag, text, cls) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  parent.append(el)
  return el
}
function action(parent, label, click, cls = 'orbit-minor') {
  const b = node(parent, 'button', label, cls)
  b.type = 'button'
  b.onclick = click
  return b
}
function show(uid, selected) {
  const dialog = node(document.body, 'dialog', '', 'orbit-picker chimera-import')
  dialog.setAttribute('aria-labelledby', 'import-title')
  const step = node(dialog, 'span', '키메라 디펜스 · 1 / 3', 'import-step')
  const heading = node(dialog, 'h2', '예전 기록 가져오기')
  heading.id = 'import-title'
  heading.tabIndex = -1
  const info = node(dialog, 'p', '예전에 플레이한 계정으로 로그인해 주세요. 원본은 남겨 두고 한 아이에게 한 번만 복사해요.')
  const frame = node(dialog, 'iframe')
  frame.title = '키메라 계정 확인'
  frame.referrerPolicy = 'origin'
  const body = node(dialog, 'section')
  const cancel = action(dialog, '취소', () => dialog.close())
  let phase = 'loading', channel, timeout, preview, target, choices
  const respond = action => frame.contentWindow?.postMessage({ type:'chimera:transfer', channel, action }, origin)
  function screen(state, title, text, index) {
    phase = state
    clearTimeout(timeout)
    step.textContent = '키메라 디펜스' + (index ? ' · ' + index + ' / 3' : '')
    heading.textContent = title
    info.textContent = text
    frame.hidden = true
    body.replaceChildren()
    cancel.disabled = false
    dialog.scrollTop = 0
    heading.focus({ preventScroll:true })
  }
  function fail(error) {
    if (!dialog.open) return
    const text = messages[error.message] || '저장 여부를 확인하지 못했어요. 놀이터에서 다시 확인해 주세요.'
    screen('failed', '기록을 확인해 주세요', text)
    frame.remove()
    if (!['duplicate','account changed'].includes(error.message))
      action(body, '다시 확인', () => { dialog.close(); show(uid, selected) }, 'orbit-action')
    cancel.textContent = '닫기'
  }
  function countdown() {
    timeout = setTimeout(() => fail(Error('unavailable')), 30000)
  }
  function details() {
    const { stats } = preview
    const box = node(body, 'div', '', 'import-summary')
    node(box, 'strong', chimeraLabels[importSlot(preview.method)])
    node(box, 'div', '깬 스테이지 ' + stats.cleared + ' · 별 ' + stats.stars + ' · 에센스 ' + stats.essence.toLocaleString('ko-KR'))
    if (stats.at > 0) node(box, 'small', '마지막 저장  ' + new Date(stats.at).toLocaleString('ko-KR'))
  }
  function pick() {
    screen('pick', '어느 아이에게 줄까요?', '기존 비춤넷 기록과 따로 보관해요. 가져온 뒤에는 다른 아이에게 다시 줄 수 없어요.', 2)
    details()
    for (const child of choices) {
      const row = action(body, '', () => confirmChild(child), 'orbit-player')
      node(row, 'strong', child.name)
      if (child.id === selected) node(row, 'small', '현재 아이')
      node(row, 'small', child.taken ? '이미 가져온 기록이 있어요' : child.hasGame ? '기존 기록 보존 · 따로 추가' : '가져올 수 있어요')
      row.disabled = child.taken
    }
    if (choices.every(p => p.taken))
      node(body, 'p', '가져올 수 있는 아이가 없어요. 같은 종류의 기록은 아이마다 하나씩만 보관할 수 있어요.')
  }
  function confirmChild(child) {
    target = child
    screen('confirm', child.name + '의 우주에 가져올까요?', '이번 한 번만 복사해요. 원본과 기존 기록은 그대로 남고, 이후 진행은 각각 따로 저장돼요.', 3)
    details()
    action(body, child.name + '에게 한 번만 가져오기', () => {
      if (phase !== 'confirm') return
      screen('copy', '원본을 다시 확인하고 있어요', '기존 기록에는 손대지 않아요.')
      countdown()
      respond('copy')
    }, 'orbit-action')
    action(body, '다른 아이 선택', pick)
  }
  async function receive(event) {
    const d = event.data
    if (!dialog.open || event.origin !== origin || event.source !== frame.contentWindow ||
        !event.source || d?.type !== 'chimera:transfer') return
    try {
      if (phase === 'loading' && d.action === 'ready' && typeof d.channel === 'string' && d.channel) {
        channel = d.channel
        phase = 'login'
        clearTimeout(timeout)
        respond('hello')
        return
      }
      if (!channel || d.channel !== channel) return
      if (d.action === 'preview' && phase === 'login') {
        screen('reading', '가족 기록을 확인하고 있어요', '잠시만 기다려 주세요.')
        countdown()
        preview = d
        const slot = importSlot(d.method)
        const snap = await getDocFromServer(await account(uid))
        if (!dialog.open || phase !== 'reading') return
        checkUser(uid)
        const data = snap.data()
        verifySource(data, d.source)
        choices = playerList(data).map(child => ({ ...child,
          taken: occupied(data, uid, child.id, slot),
          hasGame: Object.keys(chimeraLabels).some(key => Object.hasOwn(childBook(data, child.id), key)),
        }))
        if (!choices.length) throw Error('missing child')
        pick()
      } else if (phase === 'copy' && ['changed','unavailable'].includes(d.action)) throw Error(d.action)
      else if (phase === 'copy' && d.action === 'record' && d.source === preview.source) {
        screen('saving', '아이의 우주에 저장하고 있어요', '창을 닫지 말고 잠시 기다려 주세요.')
        cancel.disabled = true
        frame.remove()
        await importRecord(uid, target, preview, d.raw)
        if (!dialog.open) return
        checkUser(uid)
        screen('done', target.name + '의 우주에 가져왔어요', '키메라를 열면 가져온 기록을 이어 할 수 있어요.')
        details()
        action(body, target.name + '의 키메라 열기', () => {
          checkUser(uid)
          if (chooseReader(uid, target)) location.assign(playgroundPath('chimera'))
          else location.assign(playgroundPath())
        }, 'orbit-action')
        cancel.textContent = '놀이터에 머물기'
      }
    } catch (error) { fail(error) }
  }
  window.addEventListener('message', receive)
  const cleanup = () => {
    clearTimeout(timeout)
    window.removeEventListener('message', receive)
    window.removeEventListener('pagehide', cleanup)
    dialog.remove()
  }
  window.addEventListener('pagehide', cleanup)
  dialog.oncancel = e => { if (phase === 'saving') e.preventDefault() }
  dialog.onclose = cleanup
  dialog.showModal()
  heading.focus()
  countdown()
  frame.src = transferUrl
}

export function enableChimeraImport(uid, selected) {
  const parent = document.querySelector('#chimera .game-actions')
  if (!parent) return
  const open = () => show(uid, selected)
  const launch = action(parent, '예전 기록 가져오기', open, 'import-chimera')
  launch.setAttribute('aria-haspopup','dialog')
  const url = new URL(location.href)
  if (url.searchParams.get('chimera') === 'records') {
    url.searchParams.delete('chimera')
    history.replaceState(history.state, '', url)
    open()
  }
}
