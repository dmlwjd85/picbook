import { connectDiary } from './sync'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDocFromServer, getFirestore, runTransaction } from 'firebase/firestore'
import { getPicbookAuth, getPicbookFirestore } from '../lib/firebase'
import { initial, themes, pilot, change, activePass, canReopen, valid } from './model'

const root = document.querySelector('#start')
const auth = getPicbookAuth()
const params = new URLSearchParams(location.search)
let leaving = false
const login = '/picbook/login?from=diary'
const signup = '/picbook/signup?from=diary'
const schoolYear = new Date().getFullYear() - Number(new Date().getMonth() < 2)
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
let current,
  draft,
  account,
  ref,
  db,
  editing = false,
  demo = false,
  busy = false,
  cloudAvailable = false,
  offline = false,
  live
let installPrompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
})
const build = document.documentElement.dataset.build || ''
// Asks the worker about the offline copy: 'fill' also downloads what is missing.
async function offlineCopy(ask = 'state') {
  const registration = await navigator.serviceWorker?.getRegistration('/diary/')
  const worker = registration?.active
  if (!worker || !build) return null
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    const timer = setTimeout(() => resolve(null), ask === 'fill' ? 120000 : 4000)
    port1.onmessage = (e) => {
      clearTimeout(timer)
      resolve(e.data)
    }
    worker.postMessage(ask, [port2])
  })
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/diary/sw.js', { scope: '/diary/' }).catch(() => {})
  // A worker that takes over while this page is open is never an older one.
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    const copy = await offlineCopy()
    if (!copy?.version || !window.jamSession) return
    if (copy.version === build) return keepCopy()
    window.jamSession.newer = true
    window.jamSession.onnewer?.()
  })
  // A tablet may keep the diary open for days without loading it again.
  let looked = Date.now()
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !navigator.onLine || Date.now() - looked < 30 * 60000) return
    looked = Date.now()
    const registration = await navigator.serviceWorker.getRegistration('/diary/')
    registration?.update().catch(() => {})
  })
}
// Keep this version for days without a connection.
async function keepCopy() {
  if (demo || !build || !navigator.onLine) return
  const copy = await offlineCopy()
  if (!copy) return
  if (copy.version === build) return offlineCopy('fill')
  // The page came fresh from the network, ahead of its worker.
  const registration = await navigator.serviceWorker.getRegistration('/diary/')
  await registration?.update().catch(() => {})
}

// What this device needs to open the diary while it cannot ask the server: the
// settings and pass confirmed at the last visit. No records and no credentials.
// It counts only for the account that is still signed in here.
const lastVisit = 'jam-teacher-last'
function remember(setup, pass) {
  try {
    localStorage.setItem(
      lastVisit,
      JSON.stringify({
        uid: account.uid,
        setup,
        sync: cloudAvailable,
        pass: pass ? { state: pass.state ?? '', expiresAt: pass.expiresAt ?? '' } : null,
      }),
    )
  } catch {
    /* Without storage the diary simply needs a connection. */
  }
}
function forget() {
  try {
    localStorage.removeItem(lastVisit)
  } catch {
    /* Nothing was kept. */
  }
}
function remembered() {
  try {
    const last = JSON.parse(localStorage.getItem(lastVisit) || 'null')
    return canReopen(last, account.uid) ? last : null
  } catch {
    return null
  }
}
function accountChanged() {
  if (leaving) return
  leaving = true
  window.jamSession?.disconnect?.()
  // Redact private pages before loading the next session, including restores via Back.
  // Keep timer and pending IndexedDB callbacks attached until the document unloads.
  document.body.inert = true
  document.body.hidden = true
  location.replace('/diary/')
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) accountChanged()
})

async function start() {
  if (auth) {
    const ready = auth.authStateReady()
    // With a signal but no answer, checking the account alone can take a minute.
    if ((await Promise.race([ready, pause(3000)])) === 'late') {
      account = await signedInHere()
      const last = account && remembered()
      if (last) {
        watchAccount()
        return reopen(last)
      }
      await ready
    }
  }
  account = auth?.currentUser
  if (account?.isAnonymous) account = null
  if (auth) watchAccount()
  if (!account) {
    forget()
    if (params.get('open') === 'today' && auth && navigator.onLine) return location.replace(login)
    return showOffer()
  }
  db = await getPicbookFirestore()
  ref = doc(db, 'users', account.uid)
  const last = remembered()
  if (last && !navigator.onLine) return reopen(last)
  let answer
  try {
    answer = await (last ? Promise.race([ask(), pause(4000)]) : ask())
  } catch (err) {
    // Only silence counts as being offline. A refusal is an answer.
    if (last && ['unavailable', 'deadline-exceeded'].includes(err.code)) return reopen(last)
    throw err
  }
  if (answer === 'late') return reopen(last)
  const [profile, pass, canSync] = answer
  cloudAvailable = canSync
  if (!profile.exists()) throw Error('profile')
  current = profile.data().jamClassroomV1
  if (current && !valid(current)) throw Error('broken')
  if (!activePass(pass.data()) && current?.pilotId !== pilot) {
    forget()
    return showOffer()
  }
  draft = { ...(current || initial()) }
  if (draft.step === 'ready') {
    remember(draft, pass.data())
    if (params.has('edit')) {
      editing = true
      return wizard('theme')
    }
    return openDiary(false)
  }
  wizard(draft.step)
}
const pause = (ms) => new Promise((resolve) => setTimeout(() => resolve('late'), ms))
function watchAccount() {
  onAuthStateChanged(auth, (user) => {
    if ((user && !user.isAnonymous ? user.uid : null) !== (account?.uid ?? null)) accountChanged()
    // Opened before the account was confirmed: sync may start now.
    else live?.retry()
  })
}
// The account Firebase itself keeps on this device, read before it has finished
// asking the server about it. Any surprise means waiting for the real answer.
function signedInHere() {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('firebaseLocalStorageDb')
      open.onerror = () => resolve(null)
      open.onupgradeneeded = () => open.transaction.abort()
      open.onsuccess = () => {
        const store = open.result
        const done = (value) => {
          store.close()
          resolve(value)
        }
        try {
          const { apiKey } = auth.app.options
          const get = store
            .transaction('firebaseLocalStorage')
            .objectStore('firebaseLocalStorage')
            .get(`firebase:authUser:${apiKey}:${auth.app.name}`)
          get.onerror = () => done(null)
          get.onsuccess = () => {
            const user = get.result?.value
            done(user?.uid && !user.isAnonymous ? { uid: user.uid } : null)
          }
        } catch {
          done(null)
        }
      }
    } catch {
      resolve(null)
    }
  })
}
function ask() {
  return Promise.all([
    getDocFromServer(ref),
    getDocFromServer(doc(ref, 'passes', 'jamDiary')),
    // No content can be written to this reserved ID. A denied rollout must
    // leave previously local pages alone, without failing the whole diary.
    getDocFromServer(doc(ref, 'jamDiaryV1', '_ready')).then(
      () => true,
      () => false,
    ),
  ])
}
// Records are on this device already. Sync starts by itself once the server answers.
function reopen(last) {
  db ??= getFirestore(auth.app)
  cloudAvailable = last.sync
  current = last.setup
  draft = { ...last.setup }
  offline = true
  return openDiary(false)
}

async function commit(next, action = 'save') {
  if (demo) return { ...next }
  if (!account || auth.currentUser?.uid !== account.uid) throw Error('session')
  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref)
    if (!snapshot.exists()) throw Error('profile')
    const before = snapshot.data().jamClassroomV1
    // One free pilot activation per account. No writes to paid orders or passes.
    if (action !== 'activate' && before?.pilotId !== pilot) {
      const paid = await tx.get(doc(ref, 'passes', 'jamDiary'))
      if (!activePass(paid.data())) throw Error('pass')
    }
    const result = change(before, next, action)
    if (result !== before) tx.update(ref, { jamClassroomV1: result })
    return result
  })
}
async function logout() {
  window.jamSession?.disconnect?.()
  forget()
  if (!demo && auth) await signOut(auth)
  accountChanged()
}
function failure(err) {
  const conflict = ['conflict', 'broken'].includes(err?.message)
  const msg = conflict
    ? '저장된 설정을 다시 확인해 주세요.'
    : '인터넷 연결과 비춤 로그인 상태를 확인한 뒤 다시 열어 주세요.'
  root.innerHTML = `<section class="waiting"><img src="art/jam.png" width="60" alt=""><h2>다이어리를 열지 못했어요</h2><p>${msg}</p><button class="primary" data-act="refresh">다시 열기</button>${account ? '<button data-act="logout">비춤넷 로그아웃</button>' : ''}<a href="/">비춤넷 홈</a></section>`
}
function bar(step) {
  const sections = ['테마', '우리 반', '퇴근 시간']
  return `<div class="frontbar"><a class="jamhome" href="/"><img src="art/jam.png" alt="">쨈 교실</a>
   ${step ? `<ol>${sections.map((name, i) => `<li class="${i <= step - 1 ? 'seen' : ''}" ${i === step - 1 ? 'aria-current="step"' : ''}><b>${i < step - 1 ? '✓' : i + 1}</b>${name}</li>`).join('')}</ol>` : '<span>비춤넷 · 선생님을 위한 다이어리</span>'}
   ${editing ? '<a href="/diary/">닫기</a>' : demo ? '<a href="/diary/">체험 끝내기</a>' : account ? '<button data-act="logout">로그아웃</button>' : `<a href="${login}">비춤넷 로그인</a>`}</div>`
}
const place = () =>
  draft.role === 'subject' ? '전담 교실' : draft.grade + '학년 ' + draft.room + '반'
function cover(theme, personal = false) {
  return `<div class="cover-art c${theme}">
  <img src="art/cover${theme}.webp" alt="" draggable="false">
  <small>${schoolYear}</small>
  <span class="inscription${personal ? ' mine' : ''}"><strong>${personal ? escape(draft.name || '우리 반') + ' 선생님의' : theme ? '교실 다이어리' : '쨈 교실'}</strong>
  <em>${personal ? place() : theme ? '' : '선생님의 다이어리'}</em></span></div>`
}
function showOffer() {
  root.innerHTML = `${bar()}<div class="frontspread"><div class="showbook">${cover(0)}</div>
  <section class="details"><div class="topic">교사용 전자 다이어리</div>
  <h1>선생님의 하루를<br>담는 <span>쨈 교실</span></h1>
  <p class="blurb">키보드로 적고, 펜으로 쓰고,<br>하루를 마치면 퇴근 도장을 모아요.</p>
  <div class="terms"><div><b>시범 이용권</b><strong>무료</strong></div>
  <p>${account && cloudAvailable ? '같은 비춤 계정에서 컴퓨터의 글과<br>태블릿의 손글씨가 함께 보여요.' : '비춤 계정으로 시작하면 기록이 자동 저장돼요.<br>저장 위치는 설정에서 확인할 수 있어요.'}</p></div>
  ${account ? '<button class="next" data-act="activate">무료 이용권 등록하기 →</button>' : `<a class="next" href="${login}">비춤 계정으로 시작하기 →</a>`}
  <div class="minor">${!account ? `<a href="${signup}">처음이라면 회원가입</a>` : ''}<button data-act="demo">저장 없이 체험하기</button></div>
  <p class="alert" role="alert"></p></section></div>`
}
function wizard(stage) {
  draft.step = stage
  const t = draft.theme
  document.documentElement.dataset.theme = t
  const idx = ['theme', 'class', 'time'].indexOf(stage) + 1
  const prev = idx === 1 ? '' : `<button type="button" class="back" data-act="back">← 이전</button>`
  if (idx === 1) {
    root.innerHTML = `${bar(idx)}<section class="shelf">
    <h1>어떤 다이어리가 마음에 드세요?</h1>
    <div class="covers">${themes.map((name, i) => `<button class="theme" data-theme="${i}" aria-pressed="${i === t}">${cover(i)}<span>${name}</span></button>`).join('')}</div>
    <div><button class="next" data-act="class">이 테마로 시작 →</button><p class="alert" role="alert"></p></div></section>`
  } else {
    const classroom = `<h1>우리 반을 알려주세요</h1><p>표지에 표시할 별명과 학급을 적어 주세요.</p>
    <label>선생님 별명<input type="text" name="name" maxlength="10" placeholder="예) 한봄" autocomplete="off" required value="${escape(draft.name)}"></label>
    <fieldset class="role"><legend>맡은 일</legend>${[
      ['', '담임'],
      ['subject', '전담'],
    ]
      .map(
        ([v, t]) =>
          `<label><input name="role" type="radio" value="${v}" ${(draft.role || '') === v ? 'checked' : ''}><span>${t}</span></label>`,
      )
      .join('')}</fieldset>
    <p class="rolenote" ${draft.role ? '' : 'hidden'}>과목과 맡은 반은 다이어리를 연 다음에 골라요. 여러 반을 넣을 수 있어요.</p>
    <div class="homeroom" ${draft.role ? 'hidden' : ''}><fieldset><legend>학년</legend>${[1, 2, 3, 4, 5, 6].map((i) => `<label><input name="grade" type="radio" value="${i}" ${draft.grade === i ? 'checked' : ''}><span>${i}</span></label>`).join('')}</fieldset>
    <label>반 <span class="room"><button type="button" data-act="minus" aria-label="반 줄이기">−</button>
    <input name="room" type="number" min="1" max="99" required value="${draft.room}" aria-label="반 번호">반<button type="button" data-act="plus" aria-label="반 늘리기">＋</button></span></label></div>`
    const time = `<h1>몇 시에 퇴근하세요?</h1><p>오른쪽 위 모래시계가 남은 시간을 알려 줘요.</p>
      <div class="timetable"><img src="art/hour.webp" alt=""><div>${['start', 'end'].map((id, i) => `<label>${i ? '퇴근 시간' : '하루 시작'}<input type="time" name="${id}" value="${draft[id]}" required></label>`).join('')}</div></div>
      <p class="saveinfo">${demo ? '체험 중에는 기록이 저장되지 않아요.' : cloudAvailable ? '글과 필기, 수첩과 예산을 비춤 계정과 이 기기에 저장해요. 설정에서 동기화를 끌 수 있어요.' : '지금은 이 기기에만 저장해요. 기기를 바꾸기 전에 설정에서 백업하세요.'}<br>학생 이름과 민감한 내용은 적지 마세요.</p>`
    root.innerHTML = `${bar(idx)}<div class="frontspread settingstep"><div class="showbook">${cover(t, true)}</div>
      <form class="details">${idx === 2 ? classroom : time}
      <div class="move">${prev}<button class="next">${idx === 2 ? '다음 →' : '내 다이어리 펼치기 →'}</button></div>
      <p class="alert" role="alert"></p></form></div>`
    const form = root.querySelector('form')
    form.oninput = () => {
      if (idx === 2) {
        draft.name = form.elements.name.value.trim()
        draft.grade = Number(form.elements.grade.value)
        draft.room = Math.max(1, Math.min(99, parseInt(form.elements.room.value) || 1))
        if (form.elements.role.value) draft.role = 'subject'
        else delete draft.role
        root.querySelector('.homeroom').hidden = !!draft.role
        root.querySelector('.rolenote').hidden = !draft.role
        root.querySelector('.showbook').innerHTML = cover(t, true)
      } else {
        draft.start = form.elements.start.value
        draft.end = form.elements.end.value
      }
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      if (idx === 2 && !draft.name) return warn('별명을 한 글자 이상 입력해 주세요.')
      if (idx === 3 && draft.start >= draft.end)
        return warn('퇴근 시간은 시작 시간보다 늦어야 해요.')
      advance(idx === 2 ? 'time' : 'ready')
    }
  }
  window.scrollTo(0, 0)
}
function warn(msg) {
  const alert = root.querySelector('.alert')
  if (alert) {
    alert.textContent = msg
    alert.scrollIntoView({ block: 'nearest' })
  }
}
async function advance(stage, activation = false) {
  if (busy) return
  busy = true
  root.setAttribute('aria-busy', 'true')
  root.inert = true
  try {
    if (activation) draft = await commit(initial(), 'activate')
    else if (editing && stage !== 'ready') draft.step = stage
    else draft = await commit({ ...draft, step: stage })
    if (draft.step === 'ready') {
      if (!demo) remember(draft, remembered()?.pass)
      return await openDiary(!editing)
    }
    wizard(draft.step)
  } catch (e) {
    if (['conflict', 'broken', 'pass'].includes(e.message)) failure(e)
    else warn('설정을 저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.')
  } finally {
    root.inert = false
    root.removeAttribute('aria-busy')
    busy = false
  }
}
root.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b || busy) return
  if (b.dataset.theme !== undefined) {
    draft.theme = Number(b.dataset.theme)
    document.documentElement.dataset.theme = draft.theme
    root.querySelectorAll('.theme').forEach((item) => item.setAttribute('aria-pressed', item === b))
  }
  const act = b.dataset.act
  if (act === 'activate') advance('theme', true)
  if (act === 'refresh') location.replace('/diary/')
  if (act === 'logout') logout()
  if (act === 'demo') {
    demo = true
    draft = { ...initial(), name: '한봄' }
    wizard('theme')
  }
  if (act === 'back') wizard(draft.step === 'time' ? 'class' : 'theme')
  if (act === 'class') advance('class')
  if (act === 'plus' || act === 'minus') {
    const room = root.querySelector('[name="room"]')
    room.value = Math.max(1, Math.min(99, draft.room + (act === 'plus' ? 1 : -1)))
    room.dispatchEvent(new Event('input', { bubbles: true }))
  }
})
function loadScript(name) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    // One version throughout: the page, its code and its styles.
    script.src = '/diary/' + name + '.js' + (build ? '?v=' + build : '')
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
}
async function openDiary(animate) {
  if (!valid(draft)) throw Error('broken')
  history.replaceState(null, '', '/diary/')
  document.documentElement.dataset.theme = draft.theme
  window.jamSession = {
    demo,
    key: demo ? '' : 'jam-teacher-v1:' + account.uid,
    profile: draft,
    connect:
      demo || !cloudAvailable
        ? null
        : (local) =>
            (live = connectDiary(
              {
                db,
                uid: account.uid,
                authorized: () => !leaving && auth.currentUser?.uid === account.uid,
              },
              local,
            )),
    logout,
    offline,
    offlineCopy,
    get installer() {
      return installPrompt
    },
    updateTime: async (start, end) => {
      draft = await commit({ ...draft, start, end })
      window.jamSession.profile = draft
      const last = remembered()
      if (last) remember(draft, last.pass)
    },
  }
  document.body.classList.add('inside')
  root.hidden = true
  document.body.append(document.querySelector('#desk').content.cloneNode(true))
  document.querySelector('#classLabel').textContent = `${draft.name} 선생님 · ${place()}`
  if (animate) {
    const reveal = document.createElement('div')
    reveal.className = 'reveal'
    reveal.innerHTML = cover(draft.theme, true)
    document.body.append(reveal)
    reveal.onclick = () => reveal.remove()
    setTimeout(
      () => reveal.remove(),
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 10 : 1650,
    )
  }
  try {
    await Promise.all(['sand', 'emoji', 'pen', 'fund', 'subject', 'notebook'].map(loadScript))
    await loadScript('app')
    navigator.serviceWorker?.ready.then(() => setTimeout(keepCopy, 3000))
  } catch {
    document.body.replaceChildren(root)
    document.body.classList.remove('inside')
    root.hidden = false
    failure()
  }
}
start().catch(failure)
