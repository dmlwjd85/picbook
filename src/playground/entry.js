import { games } from '../lab/apps.ts'
import { labHeader, logo, setupHeader } from '../lab/navigation.js'
import { boardShelf, playgroundAuthQuery } from '../lib/playgroundEntry.ts'
import { turnOf } from '../lib/roundCoins.ts'
import { installedApp } from './purse.js'
import { playerSession } from './players.js'
import { openGame } from './round.js'

const params = new URLSearchParams(location.search)
const shelf = params.get('game') === 'boardgame' && boardShelf(params.get('play'), params.get('view'))
const game = shelf ? undefined : games.find(([id]) => id === params.get('game'))
if (game) {
  document.title = game[1].name
  document.querySelector('#game-launch strong').textContent = game[1].name
} else document.documentElement.classList.remove('opening-game')
const query = playgroundAuthQuery(game?.[0], params.get('pack'), params)
const account = import.meta.env.BASE_URL
const welcome = document.querySelector('#welcome')
document.querySelector('#home').insertAdjacentHTML('afterbegin', labHeader('playground'))
document.querySelector('footer .logo').innerHTML = logo
const login = document.querySelector('a.login')
login.href = account + 'login' + query

let current = 0
let entered = false
function unavailable() {
  document.documentElement.classList.remove('opening-game')
  welcome.hidden = false
  welcome.innerHTML = '<p role="alert">회원 정보를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.</p><button type="button">다시 확인</button>'
  welcome.querySelector('button').onclick = () => location.reload()
}
if (game?.[0] === 'catchhunter') location.replace('/catchhunter/')
else setupHeader(async (user, error) => {
  const attempt = ++current
  if (entered) {
    document.querySelectorAll('.orbit-picker').forEach(d => d.remove())
    document.querySelector('#game-frame')?.remove()
    location.reload()
    return
  }
  if (error) return unavailable()
  const member = user && !user.isAnonymous ? user.uid : null
  if (!member) {
    if (game) document.querySelector('#game-launch span').textContent = turnOf(game[0] === 'boardgame' ? params.get('play') : game[0]).unit + ' 맛보기 · 로그인하고 내 기록으로 남겨요'
    login.href = account + 'login' + query
    login.textContent = '로그인'
    welcome.innerHTML = '<p><b>캐치헌터는 자유롭게, 다른 게임은 한 판씩</b>이 창에서 로그인하면 방금 한 게임을 원하는 아이에게 남길 수 있어요.</p><a>회원가입</a>'
    if (installedApp()) {
      if (game) document.querySelector('#game-launch span').textContent = '설치 앱 · 별을 쓰지 않고 놀아요'
      welcome.querySelector('p').textContent = '설치 앱에서는 별을 쓰지 않고 놀 수 있어요. 로그인하면 내 우주에 기록이 저장돼요.'
    }
    welcome.querySelector('a').href = account + 'signup' + query
  }
  try {
    if (member) await user.getIdToken(true)
    if (attempt !== current) return
    entered = true
    const player = member ? await playerSession(member, welcome, !!game) : null
    if (attempt !== current || (member && !player)) return
    if (game) return openGame(game, member, new URLSearchParams(query), player)
    welcome.hidden = false
    if (player && !player.mode.exempt) welcome.dataset.themeCost = 'coin'
    await import('./playground.js')
    if (member && player && attempt === current) {
      const records = await import('./chimeraImport').catch(() => null)
      if (attempt !== current) return
      if (records) records.enableChimeraImport(member, player.id)
      else if (params.get('chimera') === 'records') {
        const note = document.createElement('p')
        note.setAttribute('role', 'alert')
        note.textContent = '키메라 기록 가져오기를 열지 못했어요. 새로고침해서 다시 시도해 주세요.'
        welcome.after(note)
      }
    }
  } catch {
    if (attempt === current) unavailable()
  }
})
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
