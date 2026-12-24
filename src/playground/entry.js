import { games } from '../lab/apps.ts'
import { labHeader, logo, setupHeader } from '../lab/navigation.js'
import { playgroundAuthQuery } from '../lib/playgroundEntry.ts'
import { startPreview } from './preview.js'

const params = new URLSearchParams(location.search)
const game = games.find(([id]) => id === params.get('game'))
const query = playgroundAuthQuery(game?.[0], params.get('pack'))
const account = import.meta.env.BASE_URL
const welcome = document.querySelector('#welcome')
document.querySelector('#home').insertAdjacentHTML('afterbegin', labHeader(true))
document.querySelector('footer .logo').innerHTML = logo
const login = document.querySelector('a.login')
login.href = account + 'login' + query

let current = 0
let entered = false
let stop = () => {}
function unavailable() {
  welcome.hidden = false
  welcome.innerHTML = '<p role="alert">회원 정보를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.</p><button type="button" class="try-link">다시 확인</button>'
  welcome.querySelector('button').onclick = () => location.reload()
}
setupHeader(async (user, error) => {
  const attempt = ++current
  stop()
  if (entered) {
    document.querySelector('main').hidden = true
    document.querySelector('#guide').close()
    location.reload()
    return
  }
  if (error) return unavailable()
  if (!user || user.isAnonymous) {
    login.href = account + 'login' + query
    login.innerHTML = '로그인'
    stop = startPreview(welcome, game?.[1].name, login.href, account + 'signup' + query)
    return
  }
  welcome.innerHTML = '<p role="status">비춤 회원을 확인하고 있어요.</p>'
  try {
    // Verify with Firebase Auth once per entry. No Firestore profile reads.
    await user.getIdToken(true)
    if (attempt !== current) return
    entered = true
    await import('./playground.js')
  } catch {
    if (attempt === current) unavailable()
  }
})
// Recheck a page restored after sign-out in a different tab.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
