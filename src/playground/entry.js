import { games } from '../lab/apps.ts'
import { labHeader, logo, setupHeader } from '../lab/navigation.js'
import { playgroundAuthQuery, playgroundPath } from '../lib/playgroundEntry.ts'
import { purseText } from '../lib/coins.ts'
import { installedApp, openPurse } from './purse.js'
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
function showPurse(purse) {
  const [title, detail] = purseText(purse.state)
  welcome.hidden = false
  welcome.innerHTML = '<p role="status"><b></b><span></span></p><a href="/wordverse/">비춤 어휘로 코인 받기</a>'
  welcome.querySelector('b').textContent = title
  welcome.querySelector('span').textContent = detail
}
function unavailable() {
  welcome.hidden = false
  welcome.innerHTML = '<p role="alert">회원 정보를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.</p><button type="button">다시 확인</button>'
  welcome.querySelector('button').onclick = () => location.reload()
}
if (game?.[0] === 'catchhunter') location.replace('/catchhunter/')
else setupHeader(async (user, error) => {
  const attempt = ++current
  if (entered) {
    document.querySelector('#game-frame')?.remove()
    location.reload()
    return
  }
  if (error) return unavailable()
  const member = user && !user.isAnonymous ? user.uid : null
  if (!member) {
    login.href = account + 'login' + query
    login.textContent = '로그인'
    welcome.innerHTML = '<p><b>캐치헌터는 자유롭게, 다른 게임은 한 판씩</b>한 판을 마친 뒤 이 창에서 가입하면 기록이 이어져요. 로그인하면 날마다 한 판이 무료이고, 비춤 어휘에서 받은 코인으로 더 할 수 있어요.</p><a>회원가입</a>'
    welcome.querySelector('a').href = account + 'signup' + query
  }
  try {
    if (member) await user.getIdToken(true)
    // Coins apply to visits from a link. Installed apps play as before.
    const purse = member && !installedApp() ? await openPurse(member) : null
    if (attempt !== current) return
    entered = true
    if (game && (!purse || purse.open)) return openGame(game, member, new URLSearchParams(query), purse)
    if (game) history.replaceState(null, '', playgroundPath())
    if (purse) showPurse(purse)
    else welcome.hidden = !!member
    await import('./playground.js')
  } catch {
    if (attempt === current) unavailable()
  }
})
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
