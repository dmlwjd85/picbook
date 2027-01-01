// A single object keeps its identity from first contact through occlusion.
// Movement, covering and finding are separate gestures, never timed slides.
const firstLight = (() => {
  const prompts = {
    meet: '빛을 톡 짚어 봐.',
    follow: '빛을 잡고 옮겨 봐.',
    cover: '구름 뒤에 숨겨 볼까?',
    hidden: '빛이 어디 갔지?',
    found: '찾았다! 하나.',
    again: '어디로 가도 하나야.',
  }
  // The first number word is heard before it is read, and the numeral comes last.
  const naming = '하나. 일이라고도 읽어.'
  let cleanup
  function mount() {
    const theme = document.querySelector('meta[name="theme-color"]')
    const previousTheme = theme.content
    theme.content = '#000000'
    document.body.classList.add('first-night')
    stage.innerHTML = `
      <section id="first-light" aria-label="어둠 속의 첫 빛">
        <button id="night-sky" type="button" aria-describedby="night-voice">
          <span id="sunbeam" aria-hidden="true"><span class="aura"><span class="pearl"></span></span></span>
          <span id="veil-cloud" aria-hidden="true">
            <svg viewBox="0 0 212 134" fill="none">
              <defs>
                <radialGradient id="cloud-rim" cx=".48" cy="1" r="1">
                  <stop stop-color="#131e36"/><stop offset=".68" stop-color="#263c59"/>
                  <stop offset=".91" stop-color="#496183"/><stop offset="1" stop-color="#a1bbd1"/>
                </radialGradient>
                <radialGradient id="cloud-fold" cx=".52" cy="1.15" r="1.11">
                  <stop stop-color="#101a2c"/><stop offset=".73" stop-color="#223753"/><stop offset="1" stop-color="#53708e"/>
                </radialGradient>
                <radialGradient id="cloud-hint">
                  <stop stop-color="#ffda88" stop-opacity=".83"/><stop offset="1" stop-color="#d99943" stop-opacity="0"/>
                </radialGradient>
              </defs>
              <path fill="url(#cloud-rim)" d="M37 111a29 29 0 0 1-3-58 31 31 0 0 1 34-19c19-41 79-29 85 11 24-2 42 13 42 33q13 33-34 32Z"/>
              <path fill="url(#cloud-fold)" d="M140 69c24-36 67-10 64 16-2 21-15 30-47 28-27 17-54 8-66 2-23 9-50 5-59-5-32-11-21-47 9-47 15 0 21 5 28 11 20-30 61-28 71-5Z"/>
              <ellipse class="cloud-ember" fill="url(#cloud-hint)" cx="106" cy="70" rx="68" ry="56"/>
            </svg>
          </span>
          <span id="light-name" aria-hidden="true">하나<span>일</span><span>1</span></span>
        </button>
        <span id="night-voice" class="sr" role="status"></span>
        <button id="light-menu" type="button" aria-label="수업 메뉴" aria-expanded="false" aria-controls="night-tools"><svg viewBox="0 0 28 24" aria-hidden="true" fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="14" cy="12" r="2"/><circle cx="23" cy="12" r="2"/></svg></button>
        <div id="night-tools" hidden>
          <p></p>
          <button id="light-resume">이어서 놀기</button>
          <button id="light-replay">처음부터</button>
          <button id="light-words">말과 그림으로 보기</button>
          <button id="light-map">수업 지도</button>
          <button id="light-screen" hidden>전체화면</button>
          <span id="light-voice"></span>
        </div>
        <button id="light-next" hidden>다음 ${chev(true)}</button>
      </section>`
    const root = stage.querySelector('#first-light')
    const $ = (selector) => root.querySelector(selector)
    const sky = $('#night-sky'),
      beam = $('#sunbeam'),
      cloud = $('#veil-cloud'),
      word = $('#light-name')
    const menu = $('#light-menu'),
      panel = $('#night-tools'),
      more = $('#light-next')
    $('#light-voice').append(voice.switch())
    const motion = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
    const center = (element) => {
      const box = element.getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    }
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
    const spot = (e) => ({ x: e.clientX, y: e.clientY })
    let phase = 'meet',
      point,
      target,
      finger
    let readyAt = 0,
      lastTouch = -Infinity,
      nextAt = Infinity
    let width,
      height,
      inset,
      bottom,
      radius,
      named = false,
      newName = false
    function enter(value, delay = 0) {
      phase = value
      root.dataset.phase = value
      readyAt = performance.now() + delay
      const text = prompts[value]
      voice.auto(value === 'again' && newName ? naming : text)
      newName = false
      $('#night-voice').textContent = text
      $('#night-tools p').textContent = text
      sky.setAttribute('aria-label', text)
      sky.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowUp ArrowRight ArrowDown Enter Space')
      // Keep the matching spread available in the optional, narrated view.
      const part = { meet: 0, follow: 1, cover: 2, hidden: 3, found: 4, again: 5 }[value]
      if (part > (rec().part ?? -1)) {
        rec().part = part
        persist()
      }
    }
    function place(el, at) {
      el.style.left = at.x + 'px'
      el.style.top = at.y + 'px'
    }
    function move(to, glide = false) {
      point = { x: clamp(to.x, inset, width - inset), y: clamp(to.y, inset, height - bottom) }
      beam.classList.toggle('glide', glide)
      place(beam, point)
      // The name stays with its referent. Keep all three touch targets
      // apart even on a small landscape screen.
      const offset = clamp(Math.min(width, height) * 0.135, 60, 100)
      const below = point.y + offset
      word.classList.toggle('glide', glide)
      place(word, {
        x: clamp(point.x, offset, width - offset),
        y: below > height - 106 ? point.y - offset : below,
      })
      menu.classList.toggle('opposite', point.x > width - 106 && point.y < 116)
    }
    function floatCloud() {
      const gap = Math.min(height * 0.27, Math.max(120, width * 0.43))
      target = {
        x: clamp(point.x < width / 2 ? width * 0.74 : width * 0.26, radius, width - radius),
        y: clamp(point.y < height * 0.48 ? point.y + gap : point.y - gap, radius * 0.7, height - bottom),
      }
      place(cloud, target)
    }
    function resize() {
      const w = sky.clientWidth || innerWidth,
        h = sky.clientHeight || innerHeight
      const here = point ? { x: (point.x * w) / width, y: (point.y * h) / height } : { x: w * 0.5, y: h * 0.47 }
      width = w
      height = h
      inset = clamp(Math.min(w, h) * 0.105, 42, 76)
      bottom = Math.max(inset, Math.min(128, h * 0.24))
      radius = clamp(w * 0.21, 64, 108)
      move(here)
      if (phase === 'hidden') {
        target = point
        place(cloud, target)
      } else if (phase === 'cover' || phase === 'again') floatCloud()
    }
    function awaken() {
      root.classList.add('awake')
      if (motion)
        $('.aura').animate?.([{ scale: '1' }, { scale: '1.25', offset: 0.32 }, { scale: '1' }], {
          duration: 560,
          easing: 'ease-out',
        })
    }
    function hide() {
      move(target, true)
      enter('hidden', 700)
    }
    function uncover() {
      enter('found', 850)
      awaken()
    }
    function showName() {
      if (!named) {
        named = newName = true
        root.classList.add('named')
        nextAt = performance.now() + 850
        more.hidden = false
        more.setAttribute('aria-label', following() ? labelNext() : '수업 지도')
      }
      floatCloud()
      enter('again', 650)
    }
    function nearCloud(at) {
      return Math.hypot((at.x - target.x) / (radius + 10), (at.y - target.y) / (radius * 0.68 + 10)) <= 1
    }
    function finish(p, end) {
      const now = performance.now()
      const calm = now - lastTouch > 415 && p.start >= readyAt
      lastTouch = now
      const onCloud = target && nearCloud(end)
      if (phase === 'hidden') {
        if (calm && (onCloud || p.crossed)) uncover()
        else if (motion && !onCloud)
          cloud.animate?.([{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }], {
            duration: 550,
          })
        return
      }
      const travel = distance(end, p.at)
      const dragged = travel >= Math.min(54, Math.min(width, height) * 0.115)
      const purposeful = dragged || (calm && (p.onLight || distance(p.origin, end) > inset))
      if (phase === 'cover' || phase === 'again') {
        // Never leave a visible light behind an opaque cloud while the
        // input logic still thinks the two are apart.
        if (onCloud || (calm && p.onLight && travel < 10)) return hide()
      }
      if (!p.moved && !p.onLight) move(end, true)
      if (p.moved) move(end)
      if (phase === 'meet' || phase === 'follow') {
        if (dragged || (phase === 'follow' && purposeful)) {
          floatCloud()
          enter('cover', 650)
        } else if (phase === 'meet') enter('follow', 450)
      } else if (phase === 'found' && calm && purposeful) showName()
    }
    function press(e) {
      if (!panel.hidden) {
        tools(false)
        return
      }
      if (e.button !== 0 || finger || e.isPrimary === false) return
      const at = spot(e),
        origin = center(beam)
      finger = {
        id: e.pointerId,
        at,
        origin,
        start: performance.now(),
        onLight: distance(at, origin) < inset + 18 || (phase === 'found' && distance(at, center(word)) < 45),
      }
      sky.setPointerCapture(e.pointerId)
      root.classList.add('held')
      if (phase !== 'hidden') awaken()
    }
    sky.onpointerdown = press
    sky.onpointermove = (e) => {
      if (e.pointerId !== finger?.id) return
      const at = spot(e)
      if (phase === 'hidden') {
        if (nearCloud(at)) finger.crossed = true
      } else if (finger.moved || distance(finger.at, at) > 6) {
        finger.moved = true
        move(at)
      }
    }
    sky.onpointerup =
      sky.onpointercancel =
      sky.onlostpointercapture =
        (e) => {
          if (e.pointerId !== finger?.id) return
          const p = finger
          finger = null
          root.classList.remove('held')
          if (e.type === 'pointerup') finish(p, spot(e))
        }
    sky.oncontextmenu = (e) => e.preventDefault()
    // Native keyboard and assistive clicks have no pointer sequence.
    sky.onclick = (e) => {
      if (e.detail || e.pointerType || !panel.hidden) return
      if (performance.now() < readyAt) return
      awaken()
      if (phase === 'hidden') return uncover()
      if (phase === 'cover' || phase === 'again') return hide()
      move({ x: width * (point.x < width / 2 ? 0.7 : 0.3), y: height * 0.43 }, true)
      if (phase === 'found') showName()
      else if (phase === 'follow') {
        floatCloud()
        enter('cover', 650)
      } else enter('follow', 450)
    }
    sky.onkeydown = (e) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      if (phase === 'hidden') return
      awaken()
      move({
        x: point.x + ({ ArrowLeft: -48, ArrowRight: 48 }[e.key] || 0),
        y: point.y + ({ ArrowUp: -48, ArrowDown: 48 }[e.key] || 0),
      })
      if (phase === 'meet') enter('follow', 350)
      else if (phase === 'follow') {
        floatCloud()
        enter('cover', 650)
      } else if (phase === 'found' && performance.now() >= readyAt) showName()
    }
    function tools(open) {
      panel.hidden = !open
      menu.setAttribute('aria-expanded', String(open))
      root.classList.toggle('paused', open)
      if (open) {
        const button = document.getElementById('bichum-screen')
        $('#light-screen').hidden = !button
        if (button) $('#light-screen').textContent = button.title
        $('#light-resume').focus({ preventScroll: true })
      } else sky.focus({ preventScroll: true })
    }
    menu.onclick = () => tools(panel.hidden)
    $('#light-resume').onclick = () => tools(false)
    $('#light-map').onclick = () => {
      tools(false)
      openMap()
    }
    $('#light-words').onclick = () => show(true, true)
    $('#light-replay').onclick = () => show(true)
    $('#light-screen').onclick = () => {
      tools(false)
      document.getElementById('bichum-screen')?.click()
    }
    more.onclick = (e) => {
      if (!panel.hidden) return
      if (e.detail && (performance.now() < nextAt || performance.now() - lastTouch < 500)) {
        lastTouch = performance.now()
        return
      }
      if (following()) next()
      else openMap()
    }
    const escape = (e) => {
      if (e.key === 'Escape' && !map.open && !e.repeat) {
        e.preventDefault()
        tools(panel.hidden)
      }
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('resize', resize)
    cleanup = () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('resize', resize)
      theme.content = previousTheme
      document.body.classList.remove('first-night')
    }
    resize()
    enter('meet')
  }
  function leave() {
    cleanup?.()
    cleanup = null
    voice.stop()
  }
  return { mount, leave, lines: [...Object.values(prompts), naming] }
})()
