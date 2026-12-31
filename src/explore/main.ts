import approved from '../data/malbitApproved.json'
import {
  animals,
  art,
  combo,
  fresh,
  ids,
  invite,
  journey,
  places,
  question,
  restore,
  scores,
  shareAddress,
  skills,
  type Animal,
  type Run,
} from './quest'
import { icon, mapSigns, sky } from './sky'
import { postcard } from './postcard'

const game = document.querySelector<HTMLElement>('#game')!
const audio = document.querySelector<HTMLButtonElement>('#audio')!
const wide = document.querySelector<HTMLButtonElement>('#wide')!
const sheet = document.querySelector<HTMLDialogElement>('#sheet')!
const toast = document.querySelector<HTMLElement>('#toast')!
const friend = invite(location.pathname)
const key = 'bichum:explore:v1:' + (friend || 'solo')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const entries: Record<string, { color: string; grade: number; hun: string }> = approved.entries
let run: Run | undefined
let sound = true
let timer = 0
let engine: AudioContext | undefined
let cardUrl = ''
try {
  sound = localStorage.getItem('bichum:explore:quiet') !== 'on'
  run = restore(sessionStorage.getItem(key))
} catch {
  /* In private mode this round still works. */
}
function save() {
  try {
    if (run) sessionStorage.setItem(key, JSON.stringify(run))
    else sessionStorage.removeItem(key)
  } catch {
    /* optional */
  }
}
function notify(message: string) {
  clearTimeout(timer)
  toast.textContent = message
  timer = window.setTimeout(() => (toast.textContent = ''), 2700)
}
function chime(mode: 'click' | 'right' | 'hint' | 'magic' = 'click') {
  if (!sound) return
  try {
    const ctx = (engine ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    const magic = mode === 'magic'
    const pitch = mode === 'right' ? 740 : mode === 'hint' ? 400 : magic ? 640 : 500
    for (const ratio of magic ? [1, 2.01, 3.1, 4.3] : [1, 2.04]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime
      const duration = magic ? 1.3 : mode === 'click' ? 0.13 : 0.5
      o.frequency.setValueAtTime(pitch * ratio * 0.83, t)
      o.frequency.exponentialRampToValueAtTime(pitch * ratio, t + 0.045)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.065 / ratio, t + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(g)
      g.connect(ctx.destination)
      o.start()
      o.stop(t + duration + 0.03)
    }
  } catch {
    /* No audio permission is required. */
  }
}
function muteButton() {
  audio.innerHTML = icon(sound ? 'sound' : 'mute')
  audio.setAttribute('aria-pressed', String(sound))
  audio.title = sound ? '효과음 끄기' : '효과음 켜기'
}
audio.onclick = () => {
  sound = !sound
  try {
    localStorage.setItem('bichum:explore:quiet', sound ? 'off' : 'on')
  } catch {
    /* optional */
  }
  muteButton()
  if (sound) chime()
}
if (document.fullscreenEnabled) {
  wide.hidden = false
  wide.innerHTML = icon('wide')
  wide.onclick = () =>
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => notify('기기에서 전체화면을 열 수 없어요.'))
  document.onfullscreenchange = () => wide.setAttribute('aria-pressed', String(!!document.fullscreenElement))
}
function burst() {
  if (reduce.matches) return
  const spray = document.createElement('div')
  spray.className = 'spray'
  spray.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 34; i++) {
    const f = document.createElement('i')
    f.className = 'glint'
    f.style.background = ['#ffd566', '#fff8d0', '#bbaaff', '#8afaff', '#ff92bc'][i % 5]
    const angle = i * 2.4,
      rad = 70 + Math.random() * 235
    f.style.setProperty(
      '--to',
      `translate(${Math.cos(angle) * rad}px,${Math.sin(angle) * rad}px) rotate(140deg)`,
    )
    f.style.animationDelay = Math.random() * 0.25 + 's'
    spray.append(f)
  }
  document.body.append(spray)
  window.setTimeout(() => spray.remove(), 1400)
}
function card(id: Animal) {
  const a = animals[id]
  return `<div class="art-card" style="--tone:${a.tone}">
   <div class="print"><img src="${art(a.art)}" alt="${a.name}" draggable="false">
   <div class="foil"></div><span class="seal">${icon('spark')}</span>
   <div class="plate"><i>✦</i><b>${a.name}</b><i>✦</i></div></div>
 </div>`
}
function mount(html: string, focus = true) {
  game.innerHTML = html
  if (focus) {
    window.scrollTo({ top: 0, behavior: 'instant' })
    game.focus({ preventScroll: true })
  }
}
const ribbon = (text: string) => `<div class="ribbon"><span></span>${text}<span></span></div>`
function intro() {
  const center = friend || 'fox'
  const [left, right] = ids.filter((s) => s !== center && (friend || s !== 'whale'))
  mount(
    `<section class="cover enter">
   <div class="intro-head">${ribbon('3분 문해력 탐험')}
   <h1>${friend ? '<em>' + animals[friend].name + '</em>의 초대' : '나의 <em>수호동물</em>은?'}</h1>
   <p>${friend ? '친구가 보낸 수호동물이 기다려!<br>탐험을 마치면 둘만의 합체 기술이 열려.' : '봄이, 하루와 문장 속 단서 여섯 개를 모아<br>별빛 문 너머의 친구를 만나 봐!'}</p></div>
   <div class="fan"><div class="halo"></div>${[left, center, right].map((s, i) => `<button class="fan-${i}" data-peek="${s}" aria-label="${animals[s].name}의 한마디 보기" type="button">${card(s)}</button>`).join('')}
   <div class="mini-star">✧</div><div class="mini-star">✧</div><div id="peek" role="status"></div></div>
   <div class="begin"><button class="gold" data-start>${icon('play')}탐험 시작하기${icon('arrow')}</button>
   <div class="meta">${icon('time')}약 3분<i></i>6문제<i></i>무료 · 가입 없이</div></div>
 </section>`,
    false,
  )
  let clear = 0
  game.querySelectorAll<HTMLButtonElement>('[data-peek]').forEach((b) => {
    b.onclick = () => {
      chime('right')
      const pop = document.querySelector<HTMLElement>('#peek')!
      pop.textContent = animals[b.dataset.peek as Animal].motto
      b.classList.remove('bounce')
      void b.offsetWidth
      b.classList.add('bounce')
      clearTimeout(clear)
      clear = window.setTimeout(() => {
        pop.textContent = ''
      }, 2350)
    }
  })
  on('[data-start]', () => {
    run = fresh()
    chime()
    render()
  })
}
function on(selector: string, handler: (b: HTMLButtonElement) => void) {
  const b = game.querySelector<HTMLButtonElement>(selector)
  if (b) b.onclick = () => handler(b)
}
function colorWord(word?: [string, string]) {
  if (!word) return ''
  return `<div class="gloss">${[...word[0]]
    .map((ch, i) => {
      const e = entries[ch + word[1][i]]
      return `<span>${e.hun} <b style="color:${e.color}">${ch}${e.grade === 9 ? '<sup>✦</sup>' : ''}</b></span>`
    })
    .join('<i>+</i>')}</div>`
}
function story(text: string, show: boolean) {
  return show ? text.replace('[', '<mark>').replace(']', '</mark>') : text.replace('[', '').replace(']', '')
}
function progress(r: Run) {
  return `<div class="steps"><span class="stage">${icon('spark')}${places[Math.floor(r.step / 2)]}</span><div class="orbs" aria-hidden="true">${journey.map((_, i) => `<i class="${r.answers.length > i ? 'done' : i === r.step ? 'now' : ''}"></i>`).join('')}</div><b>${r.step + 1} <span>/ 6</span></b></div>`
}
function play(r: Run) {
  const n = r.step,
    q = question(r, n)
  const picked = r.answers[n],
    checked = picked !== undefined,
    right = picked === q.position
  const choice = (v: string) => (q.map ? mapSigns(v) : v)
  const go = n === 5 ? '별빛 문 열기' : n % 2 ? '다음 장소로' : '다음 단서'
  mount(`<section class="playing ${checked ? 'checked' : ''}">
   ${progress(r)}
   <div class="board">
   <div class="scene"><img src="${art(q.art)}" alt=""><div><small>${n % 2 === 0 ? '첫 번째 단서' : '두 번째 단서'}</small>
   <p>${story(q.story, checked)}</p></div></div>
   <h1>${q.ask}</h1>
   ${
     checked
       ? `<div class="feedback enter" aria-live="polite"><div class="hit">${icon(right ? 'star' : 'spark')}${right ? '정답!' : '단서 발견!'} <strong>${q.right}</strong></div>
     ${q.map ? choice(q.right) : colorWord(q.word)}
     <p>${q.explain}</p></div>
     <button data-next class="gold">${go} ${icon('arrow')}</button>`
       : `<div class="answers ${q.map ? 'maps' : ''}">${q.options.map((v, i) => `<button data-choice="${i}" aria-label="${i + 1}번 ${v}"><span>${i + 1}</span>${choice(v)}${icon('arrow')}</button>`).join('')}</div>`
   }
   </div>
   <button class="subtle" data-reset>${icon('again')} 처음부터</button>
 </section>`)
  const choiceTime = performance.now()
  game.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((b, i) => {
    b.onclick = () => {
      if (r.answers.length !== n || r.step !== n) return
      r.answers.push(i)
      chime(i === q.position ? 'right' : 'hint')
      render()
      if (i === q.position) burst()
    }
  })
  on('[data-next]', () => {
    if (r.step !== n || performance.now() - choiceTime < 340) return
    r.step++
    chime(r.step === 6 ? 'magic' : 'click')
    if (r.step === 6) {
      const { choices } = scores(r)
      if (choices.length === 1) r.pick = choices[0]
    }
    render()
    if (r.step === 6) burst()
  })
  on('[data-reset]', reset)
  if (!checked && n + 1 < journey.length) new Image().src = art(question(r, n + 1).art)
}
function popup(title: string, body: string) {
  sheet.innerHTML = `<form method="dialog"><button class="dismiss" aria-label="닫기">${icon('close')}</button></form><h2 id="sheet-title">${title}</h2>${body}`
  sheet.showModal()
}
function reset() {
  popup(
    '처음부터 다시 할까?',
    '<p>이번에 모은 단서는 사라져.</p><form method="dialog" class="buttons"><button class="gold">계속 탐험하기</button><button id="leave" type="button">처음부터</button></form>',
  )
  sheet.querySelector<HTMLButtonElement>('#leave')!.onclick = () => {
    sheet.close()
    run = undefined
    save()
    intro()
    window.scrollTo(0, 0)
  }
}
function door(r: Run) {
  const { choices } = scores(r)
  const doors = {
    fox: '반짝이는 발자국 따라가기',
    lion: '흩어진 낱말 조각 맞추기',
    dolphin: '물결 속 풍경 그려 보기',
    whale: '은하를 건너기',
  }
  mount(`<section class="door enter">${ribbon('여섯 조각 완성')}<h1>어느 빛을 따라갈까?</h1>
 <img src="${art(27)}" alt="봄이와 반디가 별빛 열쇠로 문을 열고 있어요.">
 <p>마지막은 네 마음이 정하는 거야!</p><div class="answers">${choices.map((id) => `<button data-pick="${id}" style="--tone:${animals[id].tone}">${icon('spark')}${doors[id]}${icon('arrow')}</button>`).join('')}</div></section>`)
  game.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b, i) => {
    b.onclick = () => {
      r.pick = choices[i]
      chime('magic')
      render()
      burst()
    }
  })
}
function review(r: Run) {
  const { total, points } = scores(r)
  popup(
    '내가 찾은 단서',
    `<p>처음에 맞힌 문제 <b>${total} / 6</b> · 내 화면에서만 보여.</p>
 <div class="bars">${skills.map((id) => `<div>${animals[id].power}<span>${points[id]} / 2</span></div>`).join('')}</div>
 <p>${animals[r.pick!].tip}</p>
 ${r.answers
   .map((picked, n) => {
     const q = question(r, n)
     return `<details><summary>${n + 1}. ${q.ask} <span>${picked === q.position ? '정답' : '다시 보기'}</span></summary>
  <p>${story(q.story, true)}</p>${picked !== q.position ? '내가 고른 답 · ' + q.options[picked] + '<br>' : ''}<b>정답 · ${q.right}</b>${colorWord(q.word)}<p>${q.explain}</p></details>`
   })
   .join('')}
 <p class="note">이번 여섯 문제로 즐기는 읽기 놀이야. 어떤 단서를 잘 찾았는지에 따라 동물이 정해져. 비슷하게 잘 찾은 단서가 여럿이면 마지막에 길을 골라. 여섯 문제를 다 맞히면 특별한 친구가 나와.</p>`,
  )
}
function result(r: Run, id: Animal) {
  const a = animals[id]
  const pair = friend ? combo(friend, id) : undefined
  const { total } = scores(r)
  const introLine =
    total === 6
      ? '여섯 단서를 모두 맞혀 잠든 은하를 깨웠어!'
      : total === 0
        ? '마지막에 네가 고른 빛을 따라왔어!'
        : a.motto
  mount(`<section class="result ${friend ? 'duo' : ''}" style="--tone:${a.tone}">
 <div class="trophy enter">${ribbon('나의 수호동물 · ' + a.power)}<h1>${a.name}</h1>
 <div class="unseal">${card(id)}</div><p>${introLine}</p>
 <button class="review" data-review>${icon('star')} 내가 찾은 단서 보기 ${icon('arrow')}</button></div>
 <div class="social enter">
 ${
   friend && pair
     ? `<div class="combo"><div class="team"><img src="${art(animals[friend].art)}" alt="${animals[friend].name}">${icon('spark')}<img src="${art(a.art)}" alt="${a.name}"></div><small>${animals[friend].name} × ${a.name}</small><h2>${pair[0]}</h2><p>${pair[1]}</p></div>`
     : `<div class="summon"><div class="team"><img src="${art(a.art)}" alt="">${icon('spark')}<span>?</span></div><h2>친구와 합체하면?</h2><p>친구도 초대장으로 탐험을 끝내면<br>친구 화면에 둘만의 합체 기술이 열려!</p></div>`
 }
 <button class="gold" data-share>${icon('share')} 수호동물 초대장 보내기</button>
 <div class="buttons"><button data-copy>${icon('link')} 링크 복사</button><button data-save>${icon('save')} ${friend ? '합체 카드' : '카드'} 저장</button></div>
 <small class="private">${icon('lock')}이름, 점수, 고른 답은 공유되지 않아.</small>
 <div class="follow"><button data-again>${icon('again')} 다른 문제 풀기</button><a href="/wordverse/?start=1">비춤 어휘로 ${icon('arrow')}</a></div>
 </div></section>`)
  on('[data-review]', () => review(r))
  on('[data-again]', () => {
    run = fresh(1 - r.path)
    chime()
    render()
  })
  const url = shareAddress(id)
  const text = `내 수호동물은 ${a.name}! 너랑 만나면 어떤 합체 기술이 나올까?`
  const manual = () => {
    popup(
      '초대장 보내기',
      `<p>친구가 휴대폰으로 비추거나 아래 주소를 열면 돼.</p><img class="qr" src="/explore/${id}/qr.svg" alt="${a.name} 초대장 QR 코드"><input readonly aria-label="초대 링크" value="${url}"><button class="gold" id="copy-now">링크 복사</button>`,
    )
    const field = sheet.querySelector('input')!
    field.onfocus = () => field.select()
    const b = sheet.querySelector<HTMLButtonElement>('#copy-now')!
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(url)
        b.textContent = '복사했어!'
      } catch {
        field.select()
        b.textContent = '주소를 길게 눌러 복사해 줘'
      }
    }
  }
  on('[data-share]', async () => {
    if (!navigator.share) return manual()
    try {
      await navigator.share({ title: '비춤 · 3분 문해력 탐험', text, url })
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') manual()
    }
  })
  on('[data-copy]', async () => {
    try {
      await navigator.clipboard.writeText(url)
      notify('초대 링크를 복사했어!')
    } catch {
      manual()
    }
  })
  on('[data-save]', async (b) => {
    const label = b.innerHTML
    b.disabled = true
    b.textContent = '그리는 중…'
    try {
      const png = await postcard(id, friend)
      if (!b.isConnected) return
      if (cardUrl) URL.revokeObjectURL(cardUrl)
      cardUrl = URL.createObjectURL(png)
      popup(
        '수호동물 카드',
        `<img class="postcard" src="${cardUrl}" alt="${a.name} 그림 카드"><a class="gold" download="비춤-${a.name}.png" href="${cardUrl}">${icon('save')} 사진 저장하기</a>
    <p class="note">저장 창이 안 뜨면 그림을 길게 눌러 저장해 줘.</p>`,
      )
    } catch {
      notify('카드를 그리지 못했어. 인터넷 연결을 확인해 줘.')
    } finally {
      b.disabled = false
      b.innerHTML = label
    }
  })
}
function render() {
  save()
  if (!run) return intro()
  if (run.step < journey.length) return play(run)
  if (!run.pick) return door(run)
  result(run, run.pick)
}
sky()
muteButton()
render()
