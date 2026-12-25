import { games } from '../lab/apps.ts'
import { labHeader, logo, setupHeader } from '../lab/navigation.js'
import { playgroundAuthQuery } from '../lib/playgroundEntry.ts'
import { openGame } from './round.js'

const params = new URLSearchParams(location.search)
const game = games.find(([id]) => id === params.get('game'))
const query = playgroundAuthQuery(game?.[0], params.get('pack'), params)
const account = import.meta.env.BASE_URL
const welcome = document.querySelector('#welcome')
document.querySelector('#home').insertAdjacentHTML('afterbegin', labHeader(true))
document.querySelector('footer .logo').innerHTML = logo
const login = document.querySelector('a.login')
login.href = account + 'login' + query

let current = 0
let entered = false
function unavailable() {
  welcome.hidden = false
  welcome.innerHTML = '<p role="alert">회원 정보를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.</p><button type="button">다시 확인</button>'
  welcome.querySelector('button').onclick = () => location.reload()
}
setupHeader(async (user, error) => {
  const attempt = ++current
  if (entered) {
    document.querySelector('#game-frame')?.remove()
    location.reload()
    return
  }
  if (error) return unavailable()
  const member = user && !user.isAnonymous
  if (!member) {
    login.href = account + 'login' + query
    login.textContent = '로그인'
    welcome.innerHTML = '<p><b>게임마다 한 판씩 맛보세요</b>한 판을 마치면 회원가입 화면이 열려요. 로그인하면 계속 즐길 수 있어요.</p><a>회원가입</a>'
    welcome.querySelector('a').href = account + 'signup' + query
  }
  try {
    if (member) await user.getIdToken(true)
    if (attempt !== current) return
    entered = true
    if (game) return openGame(game, member, new URLSearchParams(query))
    welcome.hidden = !!member
    await import('./playground.js')
  } catch {
    if (attempt === current) unavailable()
  }
})
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
