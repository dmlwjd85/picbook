import { baseGame } from '../lib/gameProgress'
import { chooseReader } from '../lib/familyProfile'
import { playerList } from '../lib/playgroundFamily'
import { acceptGuest, guestSlot, offersFor, openPractice } from './guestTransfer'
import { playgroundCards } from './catalog'

const gameInfo = id => playgroundCards.find(card => card.id === id)
const later = 'bichum:guest-later:1:'
const signature = offers => offers.map(item => item.id).sort().join('.')
export function shouldOffer(uid, offers) {
  return offers.length > 0 && sessionStorage.getItem(later + uid) !== signature(offers)
}
function put(parent, tag, label, cls = '') {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.textContent = label
  parent.append(node)
  return node
}
function action(parent, label, fn, cls = 'orbit-minor') {
  const node = put(parent, 'button', label, cls)
  node.type = 'button'
  node.onclick = fn
  return node
}
export function when(at) {
  return new Date(at).toLocaleString('ko-KR', { month:'short',day:'numeric',hour:'numeric',minute:'2-digit' })
}
function info(row) {
  if (row.stars) return '연습 별 ' + row.stars + '개 · 가방에서 한 번 더 확인해요'
  const { rounds, score } = row.progress
  return [rounds ? rounds + '판' : '진행 중', score, when(row.at)].filter(Boolean).join(' · ')
}
const errors = {
  expired:'임시 기록이 바뀌었거나 보관 시간이 끝났어요.',
  account:'로그인 계정이 바뀌었어요. 다시 로그인해 주세요.',
  child:'아이 정보가 바뀌었어요. 다시 선택해 주세요.',
  already:'다른 창에서 이미 가져온 기록이 있어요. 두 번 저장하지 않았어요.',
  changed:'다른 기기에서 기록이 바뀌었어요. 다시 확인해 주세요.',
  'large save':'저장 공간이 부족해요. 게임을 하나씩 선택해 보세요.',
}
export function reviewGames(uid, data, game) {
  const offers = offersFor(uid, data)
  const kids = playerList(data)
  if (!offers.length || !kids.length) return
  const dlg = put(document.body, 'dialog', '', 'orbit-picker guest-picker')
  dlg.setAttribute('aria-labelledby','guest-heading')
  const selections = new Map()
  let saving = false, committed = false, destination
  return new Promise(resolve => {
    function deferRemaining() {
      try {
        sessionStorage.setItem(later + uid, signature(offersFor(uid, data)))
      } catch { /* A later prompt is safe. */ }
    }
    function close(result) {
      if (saving) return
      deferRemaining()
      dlg.close()
      dlg.remove()
      resolve(result)
    }
    dlg.oncancel = event => { event.preventDefault(); if (!saving) close(destination) }
    function header(title, description) {
      dlg.replaceChildren()
      put(dlg, 'span', '비회원 기록', 'guest-tag')
      const h = put(dlg, 'h2', title)
      h.tabIndex = -1
      h.id = 'guest-heading'
      put(dlg, 'p', description)
      dlg.scrollTop = 0
      h.focus({ preventScroll:true })
    }
    function card(offer) {
      const item = gameInfo(offer.game)
      const row = put(dlg, 'section', '', 'guest-game')
      if (item?.cover) {
        const art = put(row, 'img', '')
        art.alt = ''
        art.src = item.cover
      }
      const text = put(row, 'div','')
      put(text, 'strong', item?.name || offer.game)
      put(text, 'small', info(offer))
      return row
    }
    function pick() {
      header('어느 아이에게 남길까요?', '게임마다 받을 아이를 골라 주세요. 이미 하던 게임은 두 기록 중 하나를 골라 이어 할 수 있어요.')
      const rows = []
      for (const offer of offers) {
        const row = card(offer)
        const select = put(row, 'select', '')
        select.setAttribute('aria-label', (gameInfo(offer.game)?.name || offer.game) + ' 받을 아이')
        select.add(new Option('아이 선택', ''))
        for (const kid of kids) select.add(new Option(kid.name, kid.id))
        select.value = selections.get(offer)?.id || ''
        rows.push({offer, select, row})
      }
      put(dlg, 'small', '일반 게임 기록은 이 탭에서 마지막 플레이 후 3시간 동안 보관돼요.', 'guest-time')
      const footer = put(dlg, 'div', '', 'guest-controls')
      const next = action(footer, '다음', confirm, 'orbit-action')
      action(footer, '나중에', () => close())
      const update = () => {
        selections.clear()
        for (const { offer, select, row } of rows) {
          const target = kids.find(kid => kid.id === select.value)
          if (target) selections.set(offer, target)
          row.classList.toggle('is-selected', !!target)
        }
        next.disabled = !selections.size
        next.textContent = selections.size ? selections.size + '개 확인하기' : '아이를 골라 주세요'
      }
      for (const {select} of rows) select.onchange = update
      update()
    }
    function confirm() {
      header('받을 아이를 확인해 주세요', '기존 기록은 그대로 남아요. 가져온 기록은 다른 아이에게 다시 줄 수 없어요.')
      const choices = Array.from(selections, ([offer, target]) => ({ offer, target }))
      const practice = choices.find(c => c.offer.game === 'catchhunter')
      for (const {offer, target} of choices) {
        const row = card(offer)
        let note = '기존 기록과 따로 저장'
        if (offer.stars) note = '등급에 맞는 새 별만 1성으로'
        else try {
          if (guestSlot(uid, data, target.id, offer) === offer.game) note = '내 기록으로 저장'
        } catch { note = '기기 저장 설정을 확인해 주세요' }
        put(row, 'b', target.name + ' · ' + note)
      }
      const footer = put(dlg, 'div', '', 'guest-controls')
      const submit = action(footer, choices.length === 1 && practice ? '캐치헌터에서 확인' : '선택한 기록 가져오기', async () => {
        if (saving || committed) return
        saving = true
        submit.disabled = edit.disabled = true
        submit.textContent = '기록을 확인하고 있어요…'
        try {
          const assigned = await acceptGuest(uid, choices)
          committed = true
          const target = (choices.find(c => c.offer.game === game) || choices[0]).target
          destination = target
          saving = false
          header(assigned.length ? '기록을 가져왔어요' : '연습 별을 확인해 볼까요?', practice
            ? practice.target.name + '의 가방에서 등급에 맞는 새 별만 한 번 더 확인해요. 이미 가진 카드와 헌터 등급은 그대로예요.'
            : '게임을 열면 이어 할 수 있어요.' + (choices.length < offers.length ? ' 남은 기록은 놀이터에서 다시 선택할 수 있어요.' : ''))
          for (const item of assigned)
            put(dlg, 'div', item.child.name + ' · ' + (gameInfo(baseGame(item.slot))?.name || baseGame(item.slot)) +
              (item.separate ? ' · 따로 저장' : ''), 'guest-done')
          if (practice) action(dlg, practice.target.name + '의 가방 열기', () => {
            if (chooseReader(uid, practice.target)) {
              deferRemaining()
              openPractice(uid, practice.target)
            }
          }, 'orbit-action')
          action(dlg, '확인', () => close(target), practice ? 'orbit-minor' : 'orbit-action')
        } catch (error) {
          saving = false
          header('기록을 다시 확인해 주세요', errors[error.message] || '연결을 확인하고 놀이터에서 다시 시도해 주세요. 저장을 확인하기 전까지 임시 기록을 지우지 않아요.')
          action(dlg, '놀이터로 돌아가기', () => location.assign('/playground/'), 'orbit-action')
          action(dlg, '닫기', () => close())
        }
      }, 'orbit-action')
      const edit = action(footer, '다시 고르기', pick)
    }
    pick()
    dlg.showModal()
  })
}
