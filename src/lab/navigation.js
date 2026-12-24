import { siteLink } from './apps.ts'
import markUrl from './mark.svg'
import { icons } from './notes.js'

const pb = import.meta.env.BASE_URL
const wv = '/wordverse/'
const q = (s) => document.querySelector(s)
export const mark = (i, cls = '') =>
  '<svg class="icon ' +
  cls +
  '" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[i] +
  '</svg>'
export const logo = '<img src="' + markUrl + '" alt="" width="44" height="34"><span>비춤 연구소</span>'

export function labHeader(inPlayground = false, inStories = false) {
  const away = inPlayground || inStories
  const home = away ? siteLink('/') : ''
  const url = siteLink('/playground/')
  const stories = siteLink('/stories/')
  const play = `<a class="play-link" href="${url}"${inPlayground ? ' aria-current="page"' : ''}>놀이터</a>`
  const story = `<a class="story-link" href="${stories}"${inStories ? ' aria-current="page"' : ''}>이야기</a>`
  return `<header><div class="wrap head">
<a href="${home}#home" class="logo" aria-label="비춤 연구소 홈">${logo}</a>
<nav id="topnav" aria-label="연구소">
  <a href="${home}#light">십색 체험</a>
  <a href="${home}#dictionary">비춤 사전</a>
  <a href="${home}#values">교육철학</a>
  <a href="${home}#apps">비춤 앱</a>
  ${story}
  ${play}
</nav>
<div class="links"><a href="${pb}passes/" class="ticket">${mark('ticket')}코드 등록</a><a href="${pb}login?from=lab" class="login">${mark('user')}로그인</a>
<button id="menu" aria-label="메뉴" aria-controls="topnav" aria-expanded="false">${mark('menu')}</button></div></div>
<div class="mobile-nav"><a href="${wv}">비춤 어휘 ${mark('go')}</a><a href="${pb}">비춤 픽쳐북 ${mark('go')}</a><a href="${home}#dictionary">비춤 사전 ${mark('search')}</a>${story}${play}</div></header>`
}

export function setupHeader() {
  const menu = q('#menu')
  function menuOpen(isOpen) {
    menu.setAttribute('aria-expanded', isOpen)
    menu.innerHTML = mark(isOpen ? 'close' : 'menu')
    q('#topnav').classList.toggle('open', isOpen)
  }
  menu.onclick = (event) => {
    event.stopPropagation()
    menuOpen(menu.getAttribute('aria-expanded') !== 'true')
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu')) menuOpen(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && q('#topnav').classList.contains('open')) {
      menuOpen(false)
      menu.focus()
    }
  })

  // Reuse PicBook's auth session. Names and family information stay inside the account area.
  void import('../lib/firebase')
    .then(({ getPicbookAuth }) => {
      getPicbookAuth()?.onAuthStateChanged((user) => {
        const link = q('.login')
        link.href = pb + (user ? 'together/' : 'login?from=lab')
        link.innerHTML = mark('user') + (user ? '내 계정' : '로그인')
        const signup = q('#signup')
        if (signup) signup.hidden = !!user
      })
    })
    .catch(() => {
      /* The ordinary sign-in link is always available. */
    })
}
