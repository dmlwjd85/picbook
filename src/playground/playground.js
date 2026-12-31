import { shareLink } from '../lab/apps.ts'
import { playgroundCards } from './catalog.ts'
import { mark } from '../lab/navigation.js'
import { playgroundPath } from '../lib/playgroundEntry.ts'

// A direct game link can also return to the lobby after the account check.
document.documentElement.classList.remove('opening-game')
const q = (s) => document.querySelector(s)
const plates = import.meta.glob('./places/*.webp', { eager: true, import: 'default' })
const boards = import.meta.glob('./previews/boards/*.webp', { eager: true, import: 'default' })
// Only registered region identifiers are sent to the game and the classroom QR.
const trips = [
  ['gyeongju', '경주', '첨성대', '동궁과 월지'],
  ['dangjin', '당진', '삽교호', '아미미술관'],
  ['chungnam', '충남', '공산성', '국립생태원'],
  ['pyeongtaek', '평택', '평택항', '소풍정원'],
  ['seosan', '서산', '해미읍성', '간월암'],
  ['suncheon', '순천', '순천만국가정원', '낙안읍성'],
  ['daejeon', '대전', '성심당', '한빛탑'],
  ['seoul', '서울', '경복궁', '남산서울타워'],
  ['cheonan', '천안', '독립기념관', '천안삼거리'],
]
q('#game-index')?.remove()
q('main').append(q('#members').content.cloneNode(true))

const dialog = q('#guide')
const content = q('#guide-content')
const places = q('#places')
let chosen
let qrRoot

const qrIcon = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zM14 21v-7h3m4-1v4h-3v4h4"/></svg>'
for (const game of playgroundCards) {
  const { id, name, category, description, cover, action, href } = game
  const card = document.createElement('article')
  card.id = id
  card.className = game.compact ? 'game-card compact' : 'game-card'
  card.setAttribute('aria-labelledby', id + '-title')
  card.innerHTML = `<img class="game-cover" src="${cover}" alt="">
    <div class="game-art" aria-hidden="true"></div>
    <div class="game-copy"><span>${category}</span>
      <h2 id="${id}-title">${name}</h2>
      <p>${description}</p></div>
    <div class="game-actions">
      <a href="${href}"><span>${action}</span>${mark('arrow')}</a>
      <button type="button" aria-haspopup="dialog" class="show-qr" aria-label="${name} QR 코드">${qrIcon}QR 코드</button>
    </div>`
  if (id === 'lens' && q('#welcome')?.dataset.themeCost === 'coin') {
    card.querySelector('.game-copy p').textContent = '테마 시작에 1코인\n하트가 남으면 계속 도전!'
  }
  if (id === 'dongne') {
    card.querySelector('.game-art').append(q('#board-art').content.cloneNode(true))
  }
  const link = card.querySelector('a')
  link.setAttribute('aria-label', name + ' ' + action)
  card.querySelector('.show-qr').onclick = () => openQR(game, shareLink(id === 'catchhunter' ? playgroundPath(id) : link.getAttribute('href')))
  q('#games').append(card)
}
const start = q('#dongne .game-actions a')

for (const [id, name] of trips) {
  const option = document.createElement('button')
  option.innerHTML = `<img src="${plates['./places/' + id + '.webp']}" alt="" /><b>${name}</b>${mark('check')}`
  option.onclick = () => select(id)
  option.dataset.pack = id
  places.append(option)
}

function select(id) {
  if (chosen === id && params.has('pack')) return
  const [, name, first, second] = trips.find(([key]) => key === id)
  if (chosen) {
    const url = new URL(location.href)
    url.searchParams.set('pack', id)
    history.replaceState(null, '', url)
    params.set('pack', id)
  }
  chosen = id
  for (const btn of places.children) btn.setAttribute('aria-pressed', String(btn.dataset.pack === id))
  q('#sights').innerHTML = `<b>${name}편</b> ${first} · ${second}`
  // A preview on first render must not override the player's saved board.
  const explicit = params.get('pack') === id
  start.href = playgroundPath('dongne', explicit ? id : null)
  const action = explicit ? name + '편으로 가기' : '게임 열기'
  start.querySelector('span').textContent = action
  start.setAttribute('aria-label', '동네방네 ' + action)
  const board = new Image()
  board.alt = ''
  board.onload = () => {
    if (chosen === id) q('.board').replaceChildren(board)
  }
  board.src = boards['./previews/boards/' + id + '.webp']
}
const params = new URL(location.href).searchParams
const requested = params.get('pack')
select(trips.some(([id]) => id === requested) ? requested : trips[0][0])


q('#guide .x').innerHTML = mark('close')
dialog.addEventListener('close', () => {
  qrRoot?.unmount()
  qrRoot = null
  content.replaceChildren()
})
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
    dialog.close()
})
const guides = {
  play: [
    '놀이 방법',
    '시작 지역을 고르면 그곳이나 가까운 지역 한 곳이 무료로 열려요. 로그인하면 지역과 진행 기록이 선택한 프로필에 저장돼요. 다른 지역은 이겨서 모은 포인트로 열 수 있어요.',
    '열린 지역판에서 ‘이 기기로’를 누르고 친구나 AI와 함께할 자리를 정해요.',
    '역사 인물을 고르고 주사위를 굴려요. 빈 땅에 도착하면 땅만 사거나 한옥까지 함께 지을 수 있어요.',
    '내 땅과 명소를 키우고 통행료를 받아요. 처음에는 ‘튜토리얼’이나 ‘시티투어’로 한 바퀴 둘러봐도 좋아요.',
  ],
  class: [
    '교실에서 함께하기',
    '큰 화면에서 동네방네를 열어요. 열린 지역판에서 ‘방 만들기’를 누르고 ‘교실 (큰 화면)’을 선택해요.',
    '방을 만들고 네 자리 방 번호를 알려 주세요. 학생들은 각자 기기에서 동네방네를 열어요. 시작 지역은 나중에 골라도 돼요.',
    '‘참가하기’에 같은 번호를 입력해요. 최대 네 명이 한 판에 참여할 수 있어요.',
  ],
}
for (const button of document.querySelectorAll('[data-guide]')) {
  button.querySelector('strong').insertAdjacentHTML('beforeend', mark('arrow'))
  button.onclick = () => {
    const [heading, ...steps] = guides[button.dataset.guide]
    q('#guide-title').textContent = heading
    content.innerHTML = '<ol>' + steps.map((s) => '<li>' + s + '</li>').join('') + '</ol>'
    dialog.showModal()
  }
}
async function openQR({ id, name, share }, url) {
  const gameName = id === 'dongne' && params.get('pack') === chosen ? name + ' ' + trips.find(([key]) => key === chosen)[1] + '편' : name
  q('#guide-title').textContent = gameName + ' QR 코드'
  content.innerHTML = `<div class="qr-panel">QR 코드 준비 중…</div>
    <p>${id === 'catchhunter' ? '로그인 없이 계속 즐길 수 있어요.' : '한 판을 마치고 로그인하거나 가입하면 기록을 남길 수 있어요.'} ${share}</p>
    <div class="copy-row"><input readonly aria-label="게임 주소"><button type="button">주소 복사</button></div>`
  const panel = q('.qr-panel')
  const field = q('.copy-row input')
  field.value = url
  q('.copy-row button').onclick = async (event) => {
    const button = event.currentTarget
    try {
      await navigator.clipboard.writeText(url)
      button.textContent = '복사 완료'
    } catch {
      field.select()
      button.textContent = '직접 복사'
    }
  }
  dialog.showModal()
  try {
    const { showQR } = await import('./qr.js')
    if (dialog.open && panel.isConnected) qrRoot = showQR(panel, url, gameName)
  } catch {
    panel.textContent = 'QR 코드를 불러오지 못했어요. 아래 주소를 공유해 주세요.'
  }
}
