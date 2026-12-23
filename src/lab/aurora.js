import river from '../assets/together/river.webp'
import friends from '../assets/together/stargazers.webp'
import bomi from '../assets/together/bomi.mp3'
import bandi from '../assets/together/bandi.mp3'
import './lab.js'
import { senses, icons } from './notes.js'
import { roots } from './palette.js'
const q = (s) => document.querySelector(s),
  qa = (s) => [...document.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const icon = (path) =>
  '<svg class="icon" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" viewBox="0 0 24 24" aria-hidden="true">' +
  path +
  '</svg>'
const moon = icon(
  '<path d="M20.6 14.5A9.1 9.1 0 0 1 9.5 3.3 9.1 9.1 0 1 0 20.6 14.5Z"/><path d="M16 2v6m-3-3h6m1 4v3m-1.5-1.5h3"/>',
)
const sun = icon(
  '<circle cx="12" cy="12" r="4.6"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.5 2.5m11 11L20 20M20 4l-2.5 2.5m-11 11L4 20"/>',
)
const hero = q('.hero'),
  inst = q('.instrument'),
  lens = q('.dial'),
  glass = q('.glass'),
  sample = q('.sample')
const bright = '#fdfdff',
  night = '#080f28'
q('#menu').addEventListener('click', (event) => event.stopPropagation())
const data = qa('.sense')
q('.counting').onclick = () => data[0].click()
q('.water').onclick = () => data[1].click()
const sparkle = 'M0 -13 Q1 -1 11 0 Q1 1 0 13 Q-1 1 -11 0 Q-1 -1 0 -13Z'
const sparks = Array.from({ length: 41 }, (_, i) => {
  const x = ((73 * i + 149) % 903) + 15,
    y = ((i * 137 + 23) % 172) + 12
  const radius = (((i * 13) % 7) + 1) * 0.14 + 0.23
  return (
    '<g class="glints" style="animation-delay:-' +
    ((i * 4.3) % 6) +
    's" transform="translate(' +
    x +
    ' ' +
    y +
    ')" fill="' +
    (i % 3 ? '#ffe1b2' : '#c2faff') +
    '">' +
    (i % 7 === 1 ? '<path d="' + sparkle + '" transform="scale(.54)"/>' : '<circle r="' + radius + '"/>') +
    '</g>'
  )
}).join('')
inst.className = 'observatory'
inst.innerHTML = `<div class="art-field">
<img src="${river}" class="backdrop" alt="별에서 출발한 무지갯빛이 밤하늘을 지나 그림책 속 마을로 쏟아져요." fetchpriority="high" width="1860" height="846">
<div class="page-light"></div>
<svg aria-hidden="true" class="trails" viewBox="0 0 930 423" preserveAspectRatio="none">
<defs>
 <linearGradient id="wisp" x1="0" x2="1"><stop stop-color="#995eff" stop-opacity="0"/><stop offset=".62" stop-color="#8d8dfc"/><stop offset="1" stop-color="#99ecff"/></linearGradient>
 <linearGradient id="tintTrail"><stop stop-color="var(--tint)" stop-opacity=".1"/><stop offset=".48" stop-color="var(--tint)" stop-opacity=".85"/><stop offset="1" stop-color="#ffecbe"/></linearGradient>
 <radialGradient id="mote"><stop offset="0" stop-color="#fff"/><stop offset=".19" stop-color="#ffffdf"/><stop offset="1" stop-color="#ffe49f" stop-opacity="0"/></radialGradient>
 <path id="way" d="M218 134 C326 30 362 163 455 167 S610 80 660 258 Q666 292 652 331"/>
 <linearGradient id="feather"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".48" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff"/></linearGradient>
 <mask id="mist" x="-160" y="0" width="380" height="350" maskUnits="userSpaceOnUse"><rect x="-145" width="335" height="340" fill="url(#feather)"/></mask>
 <filter id="blur-orbit"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<g mask="url(#mist)" stroke-width="1.5" fill="none">${['#f67287', '#f2aa54', '#fcdd62', '#7bddc1', '#5db6ff', '#a699fa', '#c48ff0'].map((c, i) => '<path opacity=".65" stroke="' + c + '" d="M-145 ' + (233 + i * 6) + ' Q-41 ' + (231 + i * 5) + ' 26 ' + (180 + i * 6) + ' T190 120"/>').join('')}</g>
<path stroke="url(#wisp)" fill="none" stroke-dasharray="3 7" d="M-130 298 Q26 224 78 115 T343 42" />
<g opacity=".8">${sparks}</g>
<g class="path-glow"><use href="#way" stroke="url(#tintTrail)" fill="none" stroke-width="18" filter="url(#blur-orbit)"/></g>
<g class="startrail">${Array.from({ length: 14 }, (_, i) => '<circle cy="' + Math.sin(i * 16) * 11 + '" r="' + (i % 3 ? 4 : 9) + '" fill="url(#mote)"><animateMotion dur="5s" repeatCount="indefinite" begin="-' + (5 * i) / 14 + 's"><mpath href="#way"/></animateMotion></circle>').join('')}</g>
<g transform="translate(652 328)"><g class="bookstar"><circle fill="url(#mote)" r="44"/><path fill="#fffbe7" d="${sparkle}" transform="scale(2)"/></g></g>
</svg>
<div class="optics"></div>
<button class="friends" aria-label="봄이와 반디의 인사 듣기"><img src="${friends}" alt="밤하늘을 가리키는 봄이와 돋보기를 든 반디"><span>${icon(icons.sound)} 인사 듣기</span></button>
<div class="word-in-sky"></div>
</div>`
glass.querySelector('g[mask]').remove()
glass.setAttribute('viewBox', '128 5 460 460')
glass.querySelector('circle[r="160"]').setAttribute('fill', '#111d4b')
glass.querySelector('circle[r="155"]').setAttribute('fill', 'url(#nightGlass)')
glass.querySelector('defs').insertAdjacentHTML(
  'beforeend',
  `<radialGradient id="nightGlass" cx=".52" cy=".46" r=".57">
<stop offset="0" stop-color="#182957"/><stop offset=".48" stop-color="#0d204a"/><stop offset=".86" stop-color="#263661"/><stop offset="1" stop-color="#8ba8eb"/></radialGradient>`,
)
glass.querySelector('path[fill="url(#reflex)"]').setAttribute('opacity', '.33')
glass.querySelector('circle[r="191"]').parentNode.setAttribute('stroke', '#ccedff')
const mount = q('.optics')
mount.append(glass, lens)
q('.word-in-sky').append(sample)
q('.sample .meaning').setAttribute('aria-hidden', true)
q('.sample .meaning').textContent = ''
q('.first').insertAdjacentHTML('afterbegin', '<div class="skywash"></div>')
q('.sample').insertAdjacentHTML('afterbegin', '<span class="pinpoint">' + icon(icons.spark) + '</span>')
const label = q('.night-toggle')
let inNight = false
function setNight(dark) {
  inNight = dark
  label.setAttribute('aria-pressed', dark)
  label.innerHTML = dark ? sun + '밝은 모드' : moon + '별빛 모드'
  document.body.classList.toggle('night', dark)
  q('meta[name="theme-color"]').setAttribute('content', dark ? night : bright)
}
label.onclick = () => {
  setNight(!inNight)
  if (!reduced.matches) shine(active())
}
setNight(location.hash === '#night')
addEventListener('hashchange', () => {
  if (location.hash === '#night') {
    setNight(true)
    scrollTo(0, 0)
  }
})
const greet = q('.friends')
const audio = new Audio()
let next = 0,
  hello
greet.onclick = () => {
  clearTimeout(hello)
  const name = next ? '반디' : '봄이'
  audio.src = next ? bandi : bomi
  greet.querySelector('span').textContent = next ? '난 반디야!' : '안녕! 난 봄이야!'
  greet.classList.add('hello')
  audio.play().catch(() => {})
  next = 1 - next
  greet.setAttribute('aria-label', name + '의 인사, ' + (next ? '반디' : '봄이') + ' 목소리 듣기')
  hello = setTimeout(() => {
    greet.classList.remove('hello')
    greet.querySelector('span').innerHTML = icon(icons.sound) + ' 인사 듣기'
  }, 2800)
}
document.addEventListener(
  'play',
  (ev) => {
    if (ev.target instanceof HTMLVideoElement) audio.pause()
  },
  true,
)
const active = () => Number(q('.sense[aria-pressed=true]').dataset.i)
function syncWord(i) {
  const [hun, key, word, base] = senses[i]
  q('.example').innerHTML = [...word]
    .map((ch, j) => '<b style="color:' + roots[ch + base[j]].color + '">' + ch + '</b>')
    .join('')
  lens.setAttribute('aria-label', hun + ' 수, 다음 색 비추기')
}
syncWord(active())
const watched = new MutationObserver(() => {
  const i = active()
  syncWord(i)
  if (!reduced.matches && hero.getBoundingClientRect().bottom > 0 && !q('#modal').open) shine(i)
})
watched.observe(q('.colors'), { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] })
const glow = q('.path-glow'),
  book = q('.bookstar'),
  curve = q('#way')
const length = curve.getTotalLength()
const particles = document.createElement('canvas')
particles.setAttribute('aria-hidden', 'true')
particles.className = 'constellations'
particles.hidden = true
document.body.append(particles)
const pen = particles.getContext('2d')
let frame = 0,
  animations = []
function clear() {
  cancelAnimationFrame(frame)
  pen?.clearRect(0, 0, innerWidth, innerHeight)
  for (const a of animations) a.cancel()
  animations = []
  particles.hidden = true
}
function shine(i, fromBand = true) {
  clear()
  if (!pen || reduced.matches) return
  const tint = roots['수' + senses[i][1]].color
  const dpr = Math.min(2, devicePixelRatio || 1),
    width = innerWidth,
    height = innerHeight
  particles.hidden = false
  particles.width = Math.floor(width * dpr)
  particles.height = Math.floor(height * dpr)
  pen.setTransform(dpr, 0, 0, dpr, 0, 0)
  const t0 = performance.now(),
    flight = fromBand ? 455 : 0
  const pop = (node, k, delay, duration) =>
    animations.push(node.animate(k, { duration, delay, easing: 'ease-out' }))
  pop(q('.letter'), [{ scale: '1' }, { scale: '1.12', offset: 0.26 }, { scale: '1' }], flight, 530)
  pop(glow, [{ opacity: 0 }, { opacity: 1, offset: 0.27 }, { opacity: 0 }], flight + 95, 870)
  pop(book, [{ scale: '1' }, { scale: '2.2', offset: 0.25 }, { scale: '1' }], flight + 660, 525)
  pop(
    sample,
    [{ translate: '0 0' }, { translate: '0 -6px', offset: 0.28 }, { translate: '0 0' }],
    flight + 665,
    445,
  )
  const points = Array.from({ length: 56 }, (_, j) => {
    const p = curve.getPointAtLength((j * length) / 55)
    return [p.x / 930, p.y / 423]
  })
  const centre = (el) => {
    const r = el.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  function draw(t) {
    const dt = t - t0,
      after = dt - flight,
      [a, b] = centre(data[i].firstElementChild),
      [x, y] = centre(lens)
    const rect = q('.trails').getBoundingClientRect()
    pen.clearRect(0, 0, width, height)
    const screen = (p) => [rect.left + rect.width * p[0], rect.top + rect.height * p[1]]
    function pos(time) {
      if (time <= flight && flight) {
        const u = Math.sin((Math.min(1, time / flight) * Math.PI) / 2)
        return [
          a + (x - a) * u + Math.sin(u * Math.PI) * Math.min(88, rect.width * 0.11),
          b + (y - b) * u - 70 * Math.sin(u * Math.PI),
        ]
      }
      const step = Math.min(1, Math.max(0, (time - flight) / 730)) * 55,
        k = Math.floor(step),
        f = step - k
      return screen(k >= 55 ? points[55] : points[k].map((v, axis) => v + (points[k + 1][axis] - v) * f))
    }
    function dot(x, y, r, c, alpha) {
      pen.globalAlpha = alpha
      pen.fillStyle = c
      pen.beginPath()
      pen.arc(x, y, r, 0, 2 * Math.PI)
      pen.fill()
    }
    const fade = 1 - Math.min(1, Math.max(0, (after - 704) / 170))
    pen.shadowColor = tint
    pen.shadowBlur = 10
    if (fade > 0)
      for (let j = 18; j >= 0; j--) {
        const time = dt - j * 8
        if (time < 0) continue
        const [u, v] = pos(time),
          s = 1 - j / 19
        dot(u, v, s * 4 + 0.3, tint, fade * s * 0.8)
        if (j % 2 === 0)
          dot(u + Math.sin(j * 2.4) * j * 0.68, v + Math.cos(j * 3.1) * j * 0.66, 1.9, tint, fade * s)
      }
    if (after > 48 && after < 735) {
      const [u, v] = pos(dt)
      const sz = Math.min(34, rect.width * 0.056) * (1 - (0.3 * Math.max(0, after - 500)) / 240)
      pen.globalAlpha = fade * Math.min(1, (after - 48) / 110)
      pen.font = '800 ' + sz + 'px P,sans-serif'
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      pen.lineWidth = 3.8
      pen.strokeStyle = '#172248'
      pen.strokeText('수', u, v)
      pen.fillStyle = tint
      pen.fillText('수', u, v)
    } else if (after < 0) {
      const [u, v] = pos(dt)
      dot(u, v, 5, '#fff', 1)
    }
    if (after >= 680) {
      const f = Math.min(1, (after - 680) / 480),
        p = screen(points[55])
      for (let j = 0; j < 34; j++) {
        const a = j * 2.4,
          d = (0.1 + 0.9 * Math.sqrt(f)) * ((j % 5) + 2) * Math.min(rect.width * 0.021, 14)
        dot(
          p[0] + Math.cos(a) * d,
          p[1] + Math.sin(a) * d * 0.78 - 22 * f,
          1.7 * (1 - f) + 0.4,
          j % 3 ? tint : '#fff5cc',
          1 - f,
        )
      }
    }
    pen.shadowBlur = 0
    pen.globalAlpha = 1
    if (after < 1180) frame = requestAnimationFrame(draw)
    else clear()
  }
  frame = requestAnimationFrame(draw)
}
addEventListener('resize', clear)
addEventListener('pagehide', clear)
reduced.addEventListener('change', clear)
setTimeout(() => {
  if (!frame && scrollY < 25 && !document.hidden && !q('dialog[open]')) shine(active(), false)
}, 750)
if (location.hash === '#catchhunter') location.replace(import.meta.env.BASE_URL + 'together/#catchhunter')
