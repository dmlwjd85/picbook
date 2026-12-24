import { labHeader, logo, mark, setupHeader } from '../lab/navigation.js'

const q = (s) => document.querySelector(s)
const plates = import.meta.glob('./places/*.webp', { eager: true, import: 'default' })
const boards = import.meta.glob('./boards/*.webp', { eager: true, import: 'default' })
// The id is the game's pack parameter. Both the QR and the start button
// point to this public game address, never to a lobby or a signed-in session.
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
q('#home').insertAdjacentHTML('afterbegin', labHeader(true))
q('footer .logo').innerHTML = logo
setupHeader()
const start = q('#start')
const dialog = q('#guide')
const content = q('#guide-content')
const places = q('#places')
const qrButton = q('.show-qr')
let chosen
let qrRoot

for (const [id, name] of trips) {
  const option = document.createElement('button')
  option.innerHTML = `<img src="${plates['./places/' + id + '.webp']}" alt="" /><b>${name}</b>${mark('check')}`
  option.onclick = () => select(id)
  option.dataset.pack = id
  places.append(option)
}

function select(id) {
  if (chosen === id) return
  const [, name, first, second] = trips.find(([key]) => key === id)
  if (chosen) {
    const url = new URL(location.href)
    url.searchParams.set('pack', id)
    history.replaceState(null, '', url)
  }
  chosen = id
  for (const btn of places.children) btn.setAttribute('aria-pressed', String(btn.dataset.pack === id))
  q('#sights').innerHTML = `<b>${name}편</b> ${first} · ${second}`
  start.href = 'https://dmlwjd85.github.io/dongne/?pack=' + id
  q('#start span').textContent = name + '편으로 가기'
  const board = new Image()
  board.alt = ''
  board.onload = () => {
    if (chosen === id) q('.board').replaceChildren(board)
  }
  board.src = boards['./boards/' + id + '.webp']
}
const requested = new URL(location.href).searchParams.get('pack')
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
    '게임에서 사는 곳을 고르면 우리 고장이나 가까운 지역 한 곳이 무료로 열려요. 다른 지역은 이겨서 모은 포인트로 열 수 있어요.',
    '열린 지역판에서 ‘이 기기로’를 누르고 친구나 AI와 함께할 자리를 정해요.',
    '역사 인물을 고르고 주사위를 굴려요. 빈 땅에 도착하면 땅만 사거나 한옥까지 함께 지을 수 있어요.',
    '내 땅과 명소를 키우고 통행료를 받아요. 처음에는 ‘튜토리얼’이나 ‘시티투어’로 한 바퀴 둘러봐도 좋아요.',
  ],
  class: [
    '교실에서 함께하기',
    '큰 화면에서 동네방네를 열어요. 열린 지역판에서 ‘방 만들기’를 누르고 ‘교실 (큰 화면)’을 선택해요.',
    '방을 만들고 네 자리 방 번호를 알려 주세요. 학생들은 각자 기기에서 동네방네를 열어요. 사는 곳은 나중에 골라도 돼요.',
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
qrButton.hidden = false
qrButton.onclick = async () => {
  const url = start.href
  q('#guide-title').textContent = trips.find(([id]) => id === chosen)[1] + '편 QR 코드'
  content.innerHTML = `<div class="qr-panel">QR 코드 준비 중…</div>
    <p>카메라로 비추면 동네방네로 이동해요.<br>함께할 때는 ‘참가하기’에 방 번호를 입력해요.</p>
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
    if (dialog.open && panel.isConnected) qrRoot = showQR(panel, url)
  } catch {
    panel.textContent = 'QR 코드를 불러오지 못했어요. 아래 주소를 공유해 주세요.'
  }
}
