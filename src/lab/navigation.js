import { apps, siteLink } from './apps.ts'
import { BICHUM_HOME } from '../lib/cutover.ts'
import markUrl from './mark.svg'
import { icons } from './notes.js'

const pb = import.meta.env.BASE_URL
const q = (s) => document.querySelector(s)
export const mark = (i, cls = '') =>
  '<svg class="icon ' +
  cls +
  '" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[i] +
  '</svg>'
export const logo = '<img src="' + markUrl + '" alt="" width="44" height="34"><span>비춤 연구소</span>'

export function labHeader(page = '') {
  const home = page ? siteLink('/') : ''
  const shortcuts = `
  <a href="${siteLink(apps.wordverse.href)}">${apps.wordverse.name} ${mark('go')}</a>
  <a href="${pb}">${apps.picbook.name} ${mark('go')}</a>
  <a href="${siteLink(apps.number.href)}">${apps.number.name} ${mark('go')}</a>
  <a href="${home}#dictionary">${apps.dictionary.name} ${mark('search')}</a>`
  const places = [['playground', '놀이터'], ['tools', '도구모음']].map(([id, name]) =>
    `<a class="place-link" href="${siteLink('/' + id + '/')}"${page === id ? ' aria-current="page"' : ''}>${name}</a>`).join('')
  return `<header><div class="wrap head">
<a href="${page ? BICHUM_HOME : '#home'}" class="logo" aria-label="비춤 연구소 홈">${logo}</a>
<nav id="topnav" aria-label="연구소">
  <a href="${home}#light">십색 체험</a>
  ${shortcuts}
  <a href="${home}#values">교육철학</a>
  <a href="${home}#apps">비춤 앱</a>
  ${places}
</nav>
<div class="links"><a class="lab-members" hidden href="${pb}members/">회원 관리</a><a class="lab-members lab-stats" hidden href="${pb}stats/">통계</a><a href="${pb}passes/" class="ticket" title="코드 등록">${mark('ticket')}코드 등록</a><a href="${pb}login?from=lab" class="login">${mark('user')}로그인</a>
<button id="menu" aria-label="메뉴" aria-controls="topnav" aria-expanded="false">${mark('menu')}</button></div></div>
<div class="mobile-nav">${shortcuts}${places}</div></header>`
}

export function setupHeader(onSession) {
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
    .then(({ getPicbookAuth, getPicbookFirestore }) => {
      const auth = getPicbookAuth()
      if (!auth) return onSession?.(null, true)
      const master = document.querySelectorAll('.lab-members')
      const showMaster = (visible) => { for (const link of master) link.hidden = !visible }
      let release = () => {}
      let stopVisits = () => {}
      let version = 0
      function clearRole() {
        version++
        release()
        stopVisits()
        showMaster(false)
      }
      auth.onAuthStateChanged((user) => {
        clearRole()
        const token = version
        if (user && !user.isAnonymous) {
          if (!onSession) void import('../lib/attendance').then(({ watchSelected }) => {
            if (token === version) stopVisits = watchSelected(user.uid)
          })
          void Promise.all([getPicbookFirestore(), import('firebase/firestore')]).then(([db, sdk]) => {
            if (!db || token !== version || auth.currentUser?.uid !== user.uid) return
            release = sdk.onSnapshot(sdk.doc(db, 'admins', user.uid), { includeMetadataChanges: true }, snap => {
              if (token === version) showMaster(!snap.metadata.fromCache && snap.exists() &&
                !snap.metadata.hasPendingWrites && auth.currentUser?.uid === user.uid)
            }, () => { if (token === version) showMaster(false) })
          }).catch(() => { if (token === version) showMaster(false) })
        }
        const link = q('.login')
        link.href = pb + (user ? 'together/' : 'login?from=lab')
        link.innerHTML = mark('user') + (user ? '내 계정' : '로그인')
        const signup = q('#signup')
        if (signup) signup.hidden = !!user
        onSession?.(user)
      }, () => { clearRole(); onSession?.(null, true) })
    })
    .catch(() => {
      onSession?.(null, true)
    })
}
