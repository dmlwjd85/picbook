// The story owns navigation and saved progress. Each illustration owns a temporary
// experiment. One gesture (including two fingers) is one undoable change.
const touchStory = (() => {
  const hand =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a6 6 0 1 1 11-3M9 15V7a1.6 1.6 0 0 1 3.2 0v5-1a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v3q0 4-3 6h-8l-6-7a1.7 1.7 0 0 1 2.4-2.4Z"/></svg>'
  const undo =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h11a7 7 0 0 1 0 14M3 9l6-6M3 9l6 6"/></svg>'
  const query = (sel) => stage.querySelector(sel)
  const colors = [warm, cool, mint, lav, '#ffad92']
  const coral = colors[4]
  const gradients = colors
    .map(
      (c, j) =>
        `<radialGradient id="light${j}"><stop stop-color="${c}" stop-opacity=".85"/><stop offset=".37" stop-color="${c}" stop-opacity=".32"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`,
    )
    .join('')
  function layout(pic, s, q) {
    return `<div class="touch-story">
      <button type="button" class="paper" aria-describedby="experiment-hint">
        ${pic}
        <svg class="field" viewBox="0 0 700 320" hidden aria-hidden="true">
          <defs>${gradients}</defs><g class="cast"></g><g class="objects"></g><g class="aim"></g>
        </svg>
        <span class="veil" hidden>머릿속에 그려 봐.<br>여기를 누르면 다시 보여.</span>
      </button>
      <div class="reading">
        <button class="touch-hint">${hand}<span></span></button>
        <p class="prompt">${s}</p><h1>${q}</h1>
      </div>
      <div class="experiment" hidden>
        <h1 class="insight"></h1><p class="invitation"></p>
        <div class="row play-tools"></div>
        <div class="row play-history">
          <button class="text rewind">${undo}한 번 뒤로</button>
          <button class="text restore">원래 그림</button>
        </div>
      </div>
      <span class="sr" id="experiment-hint">그림을 눌러 놀아 봐. 방향키로 위치를 고르고 엔터로 누를 수도 있어.</span>
    </div>`
  }
  function cover(hide) {
    const paper = query('.paper')
    paper.classList.toggle('covered', hide)
    query('.veil').hidden = !hide
    query('.mask-toggle').textContent = hide ? '다시 보기' : '그림 가리기'
    paper.setAttribute('aria-label', hide ? '그림 보기' : paper.dataset.hint)
    query('.touch-story').classList.toggle('imagining', hide)
  }

  // A second tap in the same place must not act on a newly rendered navigation
  // button (for example, after answering a riddle or returning from play).
  let lastTap = null
  stage.addEventListener(
    'click',
    (e) => {
      if (!e.detail) return
      const near =
        lastTap &&
        performance.now() - lastTap.time < 510 &&
        Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 42
      lastTap = { x: e.clientX, y: e.clientY, time: performance.now() }
      if (
        near &&
        e.target.closest(
          '.scene-nav button:not(.mask-toggle), .steps button, button[onclick^=next], .intro-links button, .language-nav button, .language-steps button',
        )
      ) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true,
  )

  function mount(n, i, host = stage, onChange) {
    const guided = Boolean(onChange)
    const query = (sel) => host.querySelector(sel)
    const free = host === map
    const weighing = balance.includes(n)
    const masked = () => !free && covered
    const create = () =>
      weighing ? balance.activity(n, i, free) : (guided && words.activity(n, kit)) || activity(n, i, guided)
    const root = query('.touch-story'),
      paper = query('.paper'),
      field = query('.field')
    const art = query('.illu, .diagram'),
      objects = query('.objects'),
      tools = query('.play-tools')
    const rewind = query('.rewind'),
      branches = new Map(),
      fingers = new Map()
    let scenery = ''
    let game = create(),
      playing = guided || free,
      cursor = null,
      keys = []
    const sky = n <= 2
    // Two simple scales have no labels above the pans. Leave just enough
    // headroom for all twelve weights at their highest possible position.
    const top = guided && (n === 41 || n === 47) ? 60 : 0
    if (sky) {
      paper.classList.add('sky')
      field.setAttribute('viewBox', '0 -80 700 480')
      field.setAttribute('preserveAspectRatio', 'none')
    }
    // 친구들이 나오는 판은 땅에 발이 닿도록 그림을 바닥에 맞춘다.
    if (guided && n >= 7 && n <= 10) field.setAttribute('preserveAspectRatio', 'xMidYMax meet')
    if (weighing) {
      paper.classList.add('balance-board')
      field.setAttribute('viewBox', `0 ${top} 700 ${404 - top}`)
      if (free) {
        field.querySelector('defs').remove()
        query('.restore').textContent = '처음 저울로'
        query('.sr').id = 'free-hint'
        paper.setAttribute('aria-describedby', 'free-hint')
      }
      query('.insight').setAttribute('aria-live', 'polite')
    }
    let initial = JSON.stringify(game.s),
      history = [],
      branch = 0
    const opening = initial
    const restore = (snapshot) => {
      game = create()
      Object.assign(game.s, JSON.parse(snapshot))
      fingers.clear()
      cursor = null
      query('.aim').replaceChildren()
    }
    // A comparison can have two different journeys from the same starting point.
    // Both its reset point and its undo stack belong to that journey.
    function selectBranch(id, setup) {
      if (id === branch) return
      branches.set(branch, { initial, history, state: JSON.stringify(game.s) })
      branch = id
      if (!branches.has(id)) {
        const start = JSON.stringify({ ...JSON.parse(opening), ...setup })
        branches.set(id, { initial: start, history: [], state: start })
      }
      const saved = branches.get(id)
      initial = saved.initial
      history = saved.history
      restore(saved.state)
      draw()
    }
    function remember(snapshot = JSON.stringify(game.s)) {
      if (history.length >= 60) history.shift()
      history.push(snapshot)
    }
    // Move the actual light, without adding a second light to the count.
    function animateShift(previous) {
      if (!previous || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return
      const slide = (node, dx, dy) => {
        if (!node?.animate || (!dx && !dy)) return
        node.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], {
          duration: 330,
          easing: 'cubic-bezier(.23,.75,.32,1)',
        })
      }
      const s = game.s
      if (sky)
        s.lights.forEach(([x, y], k) => {
          const last = previous.lights[k]
          if (last && !(previous.hidden & (1 << k)))
            slide(objects.querySelector('.glow-' + k), last[0] - x, last[1] - y)
        })
      // 오는 빛은 밖에서 들어오고, 가는 빛은 밖으로 나간다.
      if (sky && s.lights.length > previous.lights.length)
        slide(objects.querySelector('.glow-' + (s.lights.length - 1)), 700 - s.lights.at(-1)[0], 0)
      if (s.move && s.off !== previous.off) {
        if (s.move === 'come') slide(objects.querySelector('.nine-' + s.last), 330, 0)
        else {
          const gone = document.createElementNS('http://www.w3.org/2000/svg', 'g')
          gone.innerHTML = light(350 + ((s.last % 3) - 1) * 104, 160 + (Math.floor(s.last / 3) - 1) * 104, warm, 25)
          objects.append(gone)
          gone.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(330px,0)', opacity: 0 }], {
            duration: 650,
            easing: 'ease-in',
          }).onfinish = () => gone.remove()
        }
      }
      if (s.left !== undefined && s.left !== previous.left && !s.hide) {
        const dir = Math.sign(s.left - previous.left)
        slide(objects.querySelector(dir > 0 ? '.left-room .arrival' : '.right-room .arrival'), dir * 350, -30)
      }
    }
    function sync() {
      rewind.disabled = !history.length
      onChange?.(game.s, query('.insight').textContent, query('.invitation').textContent, history.length > 0)
    }
    function draw(previous) {
      const [view, insight, ask, actions = [], cast = ''] = game.paint(playing)
      const hint = playing && !guided ? ask : game.hint
      paper.dataset.hint = hint
      paper.setAttribute('aria-label', hint)
      root.classList.toggle('playing', playing)
      field.toggleAttribute('hidden', !playing && n > 2)
      art.hidden = !field.hasAttribute('hidden')
      query('.reading').hidden = playing
      query('.experiment').hidden = !playing
      if (query('.touch-hint span').textContent !== game.hint) query('.touch-hint span').textContent = game.hint
      const angle = weighing ? objects.querySelector('.scale')?.dataset.angle : null
      objects.innerHTML = view
      // Friends keep still while the lights move. Repainting them would flicker.
      if (scenery !== cast) query('.cast').innerHTML = scenery = cast
      if (weighing) balance.animate(objects, angle)
      animateShift(previous)
      if (!playing) return
      if (query('.insight').textContent !== insight) query('.insight').textContent = insight
      if (query('.invitation').textContent !== ask) query('.invitation').textContent = ask
      keys = actions
      // Keep controls in place while dragging or repeatedly pressing a key.
      while (tools.childElementCount > keys.length) tools.lastElementChild.remove()
      keys.forEach(([name, , on, disabled = false], j) => {
        const el = tools.children[j] || tools.appendChild(document.createElement('button'))
        if (el.textContent !== name) el.textContent = name
        el.dataset.key = j
        el.disabled = disabled
        if (on === undefined) el.removeAttribute('aria-pressed')
        else el.setAttribute('aria-pressed', String(on))
      })
      sync()
      if (guided && n > 1) discovery.refresh(paper)
    }
    function ripple(x, y) {
      const el = document.createElement('span')
      el.className = 'splash'
      const m = field.getScreenCTM?.()
      if (!m) return
      const bounds = paper.getBoundingClientRect()
      el.style.left = m.a * x + m.e - bounds.left + 'px'
      el.style.top = m.d * y + m.f - bounds.top + 'px'
      paper.appendChild(el)
      setTimeout(() => el.remove(), 550)
    }
    function press(x, y, p) {
      if (!fingers.size) remember()
      playing = true
      if (weighing) game.gesture(x, y, p)
      else game.tap(x, y, p, fingers)
      ripple(x, y)
      draw(JSON.parse(history.at(-1)))
    }
    function point(e) {
      // A wide play surface can have margins around the SVG. Convert real
      // screen coordinates through the SVG's own aspect-preserving transform.
      const m = field.getScreenCTM?.()
      if (m && m.a && m.d)
        return [
          limit((e.clientX - m.e) / m.a, 0, 700),
          limit((e.clientY - m.f) / m.d, sky ? -80 : top, sky ? 400 : weighing ? 404 : 320),
        ]
      const r = paper.getBoundingClientRect()
      return [
        limit(((e.clientX - r.left) * 700) / r.width, 0, 700),
        limit((e.clientY - r.top) / r.height, 0, 1) * (sky ? 480 : weighing ? 404 - top : 320) +
          (sky ? -80 : top),
      ]
    }
    paper.onpointerdown = (e) => {
      if (e.button !== 0 || masked() || (fingers.size && n !== 2) || fingers.size >= 2) return
      const [x, y] = point(e),
        p = { x, y }
      cursor = null
      query('.aim').replaceChildren()
      paper.setPointerCapture(e.pointerId)
      if (!weighing) press(x, y, p)
      fingers.set(e.pointerId, p)
    }
    paper.onpointermove = (e) => {
      const p = fingers.get(e.pointerId)
      if (!p || !(weighing || game.drag || game.drop) || masked()) return
      const [x, y] = point(e)
      if (!p.moved && Math.hypot(x - p.x, y - p.y) < 10) return
      p.moved = true
      if (weighing) {
        if (!playing) {
          playing = true
          draw()
        }
        // Preview the gesture without changing the counts until the finger lifts.
        if (n === 49 && !free) {
          query('.aim').innerHTML = beam(p.x, p.y, x, y, mint, 4)
        } else {
          if (!p.held) {
            const nodes = Array.from(objects.querySelectorAll('.weight'))
            const distance = (el) => {
              const box = el.getBoundingClientRect()
              const [x, y] = point({ clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 })
              return Math.hypot(x - p.x, y - p.y)
            }
            p.held = nodes.sort((a, b) => distance(a) - distance(b))[0]
            if (p.held) p.held.style.visibility = 'hidden'
          }
          query('.aim').innerHTML = p.held ? circle(x, y, 17, '#fffdf4', mint, 5) : ring(x, y, 22)
        }
        return
      }
      game.drag?.(x, y, p)
      if (game.drop && game.s.pick !== -1) query('.aim').innerHTML = beam(p.x, p.y, x, y, mint, 3)
      else if (!cursor) query('.aim').replaceChildren()
      if (game.drag) draw()
    }
    const release = (e) => {
      const p = fingers.get(e.pointerId)
      if (weighing && p) {
        if (p.held) p.held.style.visibility = ''
        fingers.delete(e.pointerId)
        query('.aim').replaceChildren()
        if (e.type === 'pointerup' && !masked()) press(...point(e), p)
        return
      }
      if (p?.moved && e.type === 'pointerup' && game.drop && !covered) {
        game.drop(...point(e), p)
        draw()
      }
      if (fingers.delete(e.pointerId) && !cursor) query('.aim').replaceChildren()
    }
    paper.onpointerup = paper.onpointercancel = paper.onlostpointercapture = release
    paper.onkeydown = (e) => {
      if (masked() || !e.key.startsWith('Arrow')) return
      e.preventDefault()
      const [x, y] = cursor || [350, 160]
      cursor = [
        limit(x + (e.key === 'ArrowRight' ? 35 : e.key === 'ArrowLeft' ? -35 : 0), 15, 685),
        limit(y + (e.key === 'ArrowDown' ? 32 : e.key === 'ArrowUp' ? -32 : 0), top + 15, weighing ? 389 : 305),
      ]
      query('.aim').innerHTML = circle(...cursor, 20, 'none', '#fff', 3)
    }
    paper.onclick = (e) => {
      if (masked()) {
        maskPic()
        return
      }
      if (!e.detail) {
        const [x, y] = cursor || [350, 160]
        press(x, y, { x, y })
      }
    }
    query('.touch-hint').onclick = () => {
      if (n === 1 && !i) press(350, 160, {})
      else {
        playing = true
        draw()
      }
      paper.focus({ preventScroll: true })
    }
    tools.onclick = (e) => {
      const action = keys[e.target.dataset.key]
      if (!action || fingers.size) return
      remember()
      const before = history.at(-1)
      action[1]()
      if (before === JSON.stringify(game.s)) history.pop()
      draw(JSON.parse(before))
    }
    rewind.onclick = () => {
      if (!history.length) return
      restore(history.pop())
      if (!guided && sky && !game.s.lights.length) playing = false
      draw()
    }
    query('.restore').onclick = () => {
      restore(initial)
      history.length = 0
      playing = guided || free
      draw()
    }
    draw()
    if (guided && n > 1)
      discovery.connect(n, paper, {
        get model() {
          return game
        },
        remember,
        draw,
        restore,
        sync,
      })
    // Keep the same light and its position when the story changes the words.
    return {
      selectBranch,
      // A saved phase contains no work from the child. Supply its starting
      // picture only on an untouched board or on an explicit reset.
      setOpening(setup) {
        initial = JSON.stringify({ ...JSON.parse(opening), ...setup })
        if (!history.length) {
          restore(initial)
          draw()
        }
      },
      revealLight(hidden) {
        if (n !== 1) return
        initial = JSON.stringify({ lights: [[350, 148]], hidden: Number(hidden) })
        if (!game.s.lights.length) game.s.lights.push([350, 148])
        game.s.hidden = Number(hidden)
        draw()
      },
    }
  }

  // Vocabulary shared by the manipulatives, in a 700 × 320 viewBox.
  const limit = (x, a, b) => Math.max(a, Math.min(b, x))
  const snap = (v, origin, step, max) => limit(Math.round((v - origin) / step), 0, max)
  const circle = (x, y, r, fill, edge = 'none', w = 2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="${w}"/>`
  function light(x, y, color = warm, r = 16, off = false) {
    if (off) return circle(x, y, r, '#0f1c31', '#6c819f', 2.5)
    return (
      circle(x, y, r * 3.1, 'url(#light' + colors.indexOf(color) + ')') +
      circle(x, y, r, '#fffdf4', color, Math.max(2, r * 0.24))
    )
  }
  const ring = (x, y, r = 37, c = mint) => circle(x, y, r, 'none', c, 3)
  const beam = (x, y, u, v, color = mint, width = 5) =>
    `<path d="M${x} ${y} L${u} ${v}" stroke="${color}" stroke-width="${width}"/>`
  const pane = (x, y, w, h, c = line) => seg(x, y, w, h, c, '#0c182c', 19)
  function cluster(x, y, num, c, cols = 5, g = 47, r = 13) {
    return times(num, (j) => {
      const row = Math.floor(j / cols),
        width = Math.min(cols, num - row * cols)
      const node = light(
        x + ((j % cols) - (width - 1) / 2) * g,
        y + (row - (Math.ceil(num / cols) - 1) / 2) * g,
        c,
        r,
      )
      return j === num - 1 ? '<g class="arrival">' + node + '</g>' : node
    })
  }
  function frame(x, y, num, c = warm, g = 54, highlight = 0) {
    return (
      pane(x - g * 2.5, y - g, g * 5, g * 2) +
      times(10, (j) =>
        light(
          x + ((j % 5) - 2) * g,
          y + (Math.floor(j / 5) - 0.5) * g,
          j < num - highlight ? c : mint,
          g * 0.24,
          j >= num,
        ),
      )
    )
  }
  function nearest(points, x, y) {
    const d = (j) => Math.hypot(points[j][0] - x, points[j][1] - y)
    return points.reduce((k, _, j) => (d(j) < d(k) ? j : k), 0)
  }
  function bar(x, y, count, size, c, filled = count, height = 54) {
    return times(count, (k) =>
      seg(
        x + k * size,
        y,
        size - 3,
        height,
        k < filled ? c : line,
        k < filled ? (c === warm ? '#604525' : c === mint ? '#17514f' : '#1c4463') : '#0a172a',
        6,
      ),
    )
  }
  const rail = (x, y, start, count, step, active) =>
    beam(x, y, x + count * step, y, line, 3) +
    times(
      count + 1,
      (k) =>
        beam(x + k * step, y - 9, x + k * step, y + 9, line, 3) +
        label(x + k * step, y + 48, start + k, active === k ? warm : cool, 30),
    )
  function activity(n, i, guided) {
    const s = {}
    const play = (hint, paint, tap, drag, drop) => ({ s, hint, paint, tap, drag, drop })
    const cycle = (k, max) => {
      s[k] = (s[k] + 1) % (max + 1)
    }
    const flip = (k) => {
      s[k] = !s[k]
    }
    const toggle = (name, k) => {
      s[name] ^= 1 << k
    }
    const has = (name, k) => Boolean(s[name] & (1 << k))
    const bits = (num) => num.toString(2).replaceAll('0', '').length

    // One light keeps its identity on the journey. Two fingers can hold two lights.
    if (n <= 2) {
      const one = n === 1
      s.lights = one
        ? i
          ? [[i >= 2 && i <= 4 ? 520 : 350, 148]]
          : []
        : [
            [[217, 150]],
            [
              [210, 150],
              [490, 150],
            ],
            [
              [308, 150],
              [392, 150],
            ],
            [
              [103, 150],
              [597, 150],
            ],
            [
              [103, 150],
              [597, 150],
            ],
            [
              [240, 133],
              [460, 133],
            ],
          ][i]
      s.hidden = one && i === 3 ? 1 : !one && i === 4 ? 2 : 0

      const move = (x, y, p) => {
        const k = p.k,
          other = s.lights[1 - k]
        x = limit(x, 44, 656)
        y = limit(y, -31, i === 5 ? 214 : 351)
        if (other && Math.hypot(x - other[0], y - other[1]) < 64) {
          const dx = other[0] > 350 ? -65 : 65
          x = other[0] + dx
          y = other[1]
        }
        s.lights[k] = [x, y]
        s.hidden &= ~(1 << k)
      }
      const summon = () => move(s.lights[0][0] < 350 ? 510 : 190, 150, { k: 1 })
      const tap = (x, y, p, fingers) => {
        if (one && s.hidden) {
          s.hidden = 0
          p.k = 0
          return
        }
        if (
          !one &&
          s.lights.length === 1 &&
          (fingers.size || Math.hypot(x - s.lights[0][0], y - s.lights[0][1]) > 70)
        )
          p.k = 1
        else p.k = fingers.size ? 1 - fingers.values().next().value.k : nearest(s.lights, x, y)
        move(x, y, p)
      }
      const hint = s.hidden
        ? '구름을 톡 눌러 봐'
        : !i && one
          ? '밤하늘을 톡 눌러 봐'
          : one
            ? '빛을 손끝으로 옮겨 봐'
            : !i
              ? '빈 곳을 톡 눌러 친구를 불러 봐'
              : '두 빛을 가까이, 또 멀리 옮겨 봐'
      return play(
        hint,
        () => {
          const count = s.lights.length,
            visible = count - bits(s.hidden)
          const sky = s.lights
            .map(([x, y], k) =>
              has('hidden', k)
                ? `<g transform="translate(${limit(x, 80, 620)} ${limit(y, -20, 340)})" fill="#314765"><g class="sky-piece">
              <rect x="-75" y="-18" width="150" height="62" rx="31"/><circle cx="-13" cy="-12" r="42"/>
              <circle cx="32" cy="-5" r="30"/>${label(0, 21, '?', lav, 49)}</g></g>`
                : `<g class="glow-${k}" data-part="${k}"><g class="sky-piece"><g class="spark">${ring(x, y, 41, colors[k])}</g>${light(x, y, colors[k], 24)}</g></g>`,
            )
            .join('')
          const title = !count
            ? '아직은 깜깜해.'
            : s.hidden
              ? visible
                ? '하나는 보이고 하나는 숨었어.'
                : '구름 뒤에 누가 있을까?'
              : count === 1
                ? '반짝, 어디로 가도 하나야.'
                : '가까워도 멀어져도 둘이야.'
          const actions = count
            ? [
                [
                  has('hidden', 0) ? '노란빛 찾기' : one ? '구름에 숨기기' : '노란빛 숨기기',
                  () => toggle('hidden', 0),
                ],
              ]
            : []
          if (!one)
            actions.push(
              count === 1
                ? ['하나 더 부르기', summon]
                : [has('hidden', 1) ? '파란빛 찾기' : '파란빛 숨기기', () => toggle('hidden', 1)],
            )
          return [
            sky +
              (i === 5 && !s.hidden ? '<g class="sky-piece">' + label(350, 306, count, warm, 50) + '</g>' : ''),
            title,
            s.hidden
              ? '빛이 있던 곳을 다시 짚어 봐.'
              : one
                ? '손가락으로 빛을 데리고 밤하늘을 걸어 봐.'
                : count < 2
                  ? '옆에 손가락 하나를 더 대 볼까?'
                  : '두 손가락으로 하나씩 데리고 놀아 봐.',
            actions,
          ]
        },
        tap,
        move,
      )
    }
    if (n === 3 || n === 4) {
      const points =
        n === 3
          ? i === 5
            ? [
                [350, 160],
                [115, 160],
                [585, 160],
              ]
            : [
                [350, 65],
                [222, 252],
                [478, 252],
              ]
          : [
              [225, 72],
              [475, 72],
              [225, 248],
              [475, 248],
            ]
      const pairs = n === 4 && i >= 2
      s.edges = []
      s.pick = -1
      const join = (k) => {
        const a = s.pick
        if (a === -1) {
          s.pick = k
          return
        }
        s.pick = -1
        if (a === k) return
        const same = s.edges.some((e) => e.includes(k) && e.includes(a))
        s.edges = s.edges.filter((e) =>
          pairs ? !e.includes(k) && !e.includes(a) : !(e.includes(k) && e.includes(a)),
        )
        if (!same) s.edges.push([a, k])
      }
      return play(
        '빛 둘을 차례로 짚거나 이어 봐',
        () => {
          const total = pairs ? 2 : n === 3 ? 3 : 6
          const links = s.edges
            .map(([j, k]) => {
              if (n === 3 && i === 5 && j && k)
                return '<path d="M115 160 Q350 -55 585 160" stroke="' + mint + '" stroke-width="5"/>'
              return beam(...points[j], ...points[k])
            })
            .join('')
          const part = words.partOf(n, s.edges)
          const nodes = points
            .map(
              ([x, y], k) =>
                `<g data-part="${part[k]}">${light(x, y, [warm, mint, coral, lav][k], 19)}</g>` +
                (s.pick === k ? ring(x, y) : ''),
            )
            .join('')
          const message =
            s.pick !== -1
              ? '누구와 손을 잡을까?'
              : s.edges.length === total
                ? pairs
                  ? '빛 넷이 두 쌍이 됐어.'
                  : '다른 길을 모두 찾았어!'
                : s.edges.length
                  ? n === 3 && s.edges.length === 1
                    ? '둘이 손잡고 하나가 쉬고 있어.'
                    : '지금은 길이 ' + s.edges.length + '개야.'
                  : '어느 빛에서 시작할까?'
          return [
            links + nodes,
            message,
            pairs ? '손을 바꿔 잡아 봐. 길이 서로 지나갈 수도 있어.' : '같은 둘을 다시 이으면 길이 사라져.',
            [
              [
                guided ? '지우기' : '길 지우기',
                () => {
                  s.edges = []
                  s.pick = -1
                },
              ],
            ],
          ]
        },
        (x, y, p) => {
          p.from = nearest(points, x, y)
          join(p.from)
        },
        null,
        (x, y, p) => {
          const k = nearest(points, x, y)
          if (s.pick === p.from && k !== p.from && Math.hypot(x - points[k][0], y - points[k][1]) < 72) join(k)
        },
      )
    }
    if (n === 5 || n === 9) {
      const five = n === 5
      const points = Array.from({ length: n }, (_, k) =>
        five ? [110 + k * 120, 160] : [250 + (k % 3) * 100, 60 + Math.floor(k / 3) * 100],
      )
      s.off = five ? [0, 0, 0, 0, 24, 28][i] : !i ? 16 : i >= 4 ? 325 : 0
      const paint = (x, y, p) => {
        const k = nearest(points, x, y)
        if (p.hide === undefined) p.hide = !has('off', k)
        if (p.hide !== has('off', k)) toggle('off', k)
      }
      return play(
        five ? '빛을 쓸어 가리거나 다시 켜 봐' : '켜고 끄며 십자 모양을 만들어 봐',
        () => {
          const num = bits(s.off)
          const view = points
            .map(
              ([x, y], k) =>
                `<g data-part="${has('off', k) ? 1 : 0}">${light(x, y, k === 4 && !five ? mint : warm, 22, has('off', k))}</g>`,
            )
            .join('')
          return [
            view,
            `보이는 빛 ${n - num}개 · 숨은 빛 ${num}개`,
            five
              ? '보이는 쪽과 숨은 쪽을 바꿔도 모두 다섯일까?'
              : s.off === 325
                ? '두 줄이 같이 쓰는 빛은 어디야?'
                : '가운데와 네 팔을 밝히고 모퉁이만 가려 봐.',
            five
              ? [
                  [
                    '서로 바꾸기',
                    () => {
                      s.off ^= 31
                    },
                  ],
                  [
                    guided ? '모두 보이기' : '다 켜기',
                    () => {
                      s.off = 0
                    },
                  ],
                ]
              : [
                  [
                    '가로 셋',
                    () => {
                      s.off = 455
                    },
                  ],
                  [
                    '세로 셋',
                    () => {
                      s.off = 365
                    },
                  ],
                  [
                    '겹치기',
                    () => {
                      s.off = 325
                    },
                  ],
                ],
          ]
        },
        paint,
        paint,
      )
    }
    if (n === 6 || n === 16) {
      const six = n === 6
      const w = six ? 3 : 4,
        h = six ? 2 : 4,
        dx = six ? 145 : 94,
        dy = six ? 122 : 72
      s.rows = i >= 2
      s.off = i === 5 ? (six ? 32 : 65535) : 0
      s.mirror = !six && i === 0
      const pos = (k) => [350 + ((k % w) - (w - 1) / 2) * dx, 160 + (Math.floor(k / w) - (h - 1) / 2) * dy]
      const toggleGroup = (x, y, p) => {
        const col = snap(x, pos(0)[0], dx, w - 1),
          row = snap(y, pos(0)[1], dy, h - 1)
        const mask = s.mirror
          ? (1 << (4 * row + col)) | (1 << (4 * row + 3 - col))
          : s.rows
            ? ((1 << w) - 1) << (row * w)
            : six
              ? 9 << col
              : 4369 << col
        if (p.off === undefined) p.off = !(s.off & mask)
        s.off = p.off ? s.off | mask : s.off & ~mask
      }
      return play(
        six ? '한 묶음씩 껐다 켜 봐' : '거울 양쪽의 빛을 짝지어 봐',
        () => {
          const frameCount = s.rows ? h : w
          const lines = s.mirror
            ? stroke(350, 12, 350, 308, lav, '5 7')
            : times(frameCount, (k) => {
                const [x, y] = pos(s.rows ? w * k : k)
                return seg(
                  x - 38,
                  y - 31,
                  76 + (s.rows ? (w - 1) * dx : 0),
                  62 + (s.rows ? 0 : (h - 1) * dy),
                  s.rows ? warm : cool,
                  'none',
                  26,
                )
              })
          const keys = [
            [
              '가로로 묶기',
              () => {
                s.rows = true
                s.mirror = false
              },
              s.rows && !s.mirror,
            ],
            [
              '세로로 묶기',
              () => {
                s.rows = false
                s.mirror = false
              },
              !s.rows && !s.mirror,
            ],
          ]
          if (!six)
            keys.push([
              '거울',
              () => {
                s.mirror = true
                s.off = 0
              },
              s.mirror,
            ])
          return [
            lines +
              times(n, (k) =>
                light(...pos(k), s.mirror && k % 4 > 1 ? cool : s.rows ? warm : mint, 15, has('off', k)),
              ),
            s.off
              ? `켜진 빛 ${n - bits(s.off)}개 · 빈자리 ${bits(s.off)}개`
              : s.mirror
                ? '여덟과 여덟이 마주 보고 있어.'
                : `${s.rows ? w : h}개씩 ${frameCount}줄, 모두 ${n}개야.`,
            s.mirror ? '하나를 짚으면 건너편 짝은 어떻게 될까?' : '묶는 방향을 바꾸면 빛의 수도 바뀔까?',
            keys,
          ]
        },
        toggleGroup,
        toggleGroup,
      )
    }
    if (n === 7 || n === 8) {
      const total = n
      s.left = n === 7 ? [5, 5, 5, 6, 5, 7][i] : [7, 7, 7, 6, 5, 4][i]
      s.hide = n === 7 && (i === 1 || i === 2)
      function send(amount) {
        s.left = limit(s.left + amount, 0, total)
      }
      return play(
        '빛이 있는 방을 톡 눌러 하나씩 보내 봐',
        () => {
          const a = s.left,
            b = total - a,
            d = Math.abs(a - b)
          const room = (x, k, c) =>
            pane(x - 142, 28, 284, 264, c) +
            (s.hide && x < 350
              ? label(x, 180, '?', lav, 70)
              : `<g class="${x < 350 ? 'left' : 'right'}-room">${cluster(x, 145, k, c, 4, 52, 16)}</g>` +
                label(x, 266, k, c, 36))
          return [
            room(175, a, warm) + room(525, b, cool) + label(350, 174, '↔', mint, 38),
            s.hide
              ? '왼쪽 방에 몇 개가 있을까?'
              : n === 7
                ? `${a} + ${b} = ${total}`
                : d
                  ? `${Math.min(a, b)}쌍이 만나고 ${d}개가 남아.`
                  : '양쪽이 똑같아졌어!',
            n === 7 ? '어느 방으로 옮겨도 모두 일곱일까?' : '하나를 옮길 때마다 차이는 얼마나 바뀔까?',
            [
              ['← 하나', () => send(1)],
              ['하나 →', () => send(-1)],
              [s.hide ? '열어 보기' : '왼쪽 가리기', () => flip('hide')],
            ],
          ]
        },
        (x) => send(x < 350 ? -1 : 1),
      )
    }

    // Ten frames and regrouping. Opening and closing conserve the total.
    if ([10, 11, 12, 13, 17, 18, 19, 20].includes(n)) {
      if (n === 17) {
        const coming = i === 5 ? 2 : 4
        s.in = [0, 4, 4, 4, 0, 2][i]
        s.hide = i < 2
        const step = (d) => {
          s.in = limit(s.in + d, 0, coming)
        }
        return play(
          '새로 온 빛을 들이고 다시 내보내 봐',
          () => {
            const old = 17 - coming
            const room =
              pane(50, 38, 365, 244, lav) +
              (s.hide ? label(233, 147, '?', lav, 68) : cluster(233, 132, old, warm, 5, 47, 13)) +
              cluster(233, 240, s.in, mint, 4, 48, 14)
            return [
              room + cluster(540, 157, coming - s.in, mint, 2, 66, 18),
              s.hide ? `새로 들어온 빛은 ${s.in}개야.` : `${old} + ${s.in} = ${old + s.in}`,
              '초록빛을 모두 돌려보내면 몇 개가 남을까?',
              [
                ['하나 들이기', () => step(1)],
                ['하나 보내기', () => step(-1)],
                [s.hide ? '커튼 열기' : '커튼 닫기', () => flip('hide')],
              ],
            ]
          },
          (x) => step(x < 415 ? -1 : 1),
        )
      }
      if (n === 18 || n === 19 || n === 20) {
        s.total = n === 18 ? 18 : n === 19 && i < 5 ? 19 : n === 20 && i === 5 ? 19 : 20
        s.a = n === 18 ? (i === 3 ? 10 : 9) : n === 19 && i === 2 ? 9 : 10
        s.packed = n === 20 ? [0, 1, 3, 3, 1, 1][i] : 0
        const shift = (d) => {
          s.a = limit(s.a + d, s.total - 10, 10)
        }
        function give() {
          if (s.total === 20) {
            if (s.packed === 3) {
              s.packed = 1
              return
            }
            if (s.packed === 2) s.a--
            s.total--
          } else {
            s.total++
            s.a = 10
          }
        }
        const pick = (k) => {
          if (n === 20) {
            if ((k === 0 ? s.a : s.total - s.a) === 10) toggle('packed', k)
            else give()
          } else if (n === 19 && s.total === 20) give()
          else {
            const d = k === 0 ? -1 : 1,
              v = s.a
            shift(d)
            if (v === s.a) shift(-d)
          }
        }
        return play(
          n === 20 ? '두 판을 톡톡 눌러 봉투로 묶어 봐' : '판을 눌러 빛 하나를 옮겨 봐',
          () => {
            const a = s.a,
              b = s.total - a
            const unit = (x, k, v, c) =>
              (has('packed', k) ? bag(x, 150, 195) : frame(x, 150, v, c, 58)) +
              label(x, 276, has('packed', k) ? '한 봉투' : v, c, 33)
            const keys =
              n === 18
                ? [
                    ['← 하나', () => shift(1)],
                    ['하나 →', () => shift(-1)],
                  ]
                : [
                    [
                      s.total === 19
                        ? n === 19
                          ? '새 빛 부르기'
                          : '돌려받기'
                        : s.packed === 3
                          ? '봉투 열기'
                          : '하나 보내기',
                      give,
                    ],
                  ]
            // The light on its way out stops in the friend's paws.
            const gift = guided && n === 20 && s.total === 19 ? light(350, 268, mint, 14) : ''
            return [
              unit(180, 0, a, warm) + unit(520, 1, b, cool) + gift,
              n === 20
                ? `봉투 ${bits(s.packed)}개와 낱개 ${s.total - 10 * bits(s.packed)}개 · 모두 ${s.total}개`
                : `${a} + ${b} = ${s.total} · 빈칸 ${20 - s.total}개`,
              n === 18
                ? '빈칸을 한쪽으로 모아 봐. 빈칸 수가 바뀌니?'
                : n === 19
                  ? '안에서 옮기는 것과 밖에서 데려오는 건 어떻게 다를까?'
                  : '가득 찬 판과 봉투를 번갈아 눌러 봐.',
              keys,
              guided && n === 20 ? words.picture('bunny', 294, 196, 112) : '',
            ]
          },
          (x) => pick(x < 350 ? 0 : 1),
        )
      }
      s.a = n === 10 && !i ? 9 : n === 12 ? [8, 8, 8, 10, 10, 7][i] : 10
      s.sealed = n === 10 ? i >= 3 : n === 11 ? i !== 1 : n === 13 && i < 3
      s.given = n === 13 ? [0, 0, 3, 3, 5, 0][i] : 0
      if (n === 11 && i < 2) s.outside = 0
      const pointAt = guided && (n === 11 || n === 12)
      const outside = () => (s.outside ?? n - 10) + 10 - s.a - s.given
      const seal = () => {
        if (s.a === 10) flip('sealed')
      }
      const shift = () => {
        if (pointAt) s.focus = null
        if (n === 13) {
          if (s.given === 5) {
            s.given = 0
            s.a = 10
          } else if (outside()) s.given++
          else if (s.sealed) seal()
          else {
            s.a--
            s.given++
          }
        } else if (s.sealed) seal()
        else if (s.a < 10) s.a++
        else s.sealed = true
      }
      const take = () => {
        if (pointAt) s.focus = null
        if (n === 13) {
          if (s.given) {
            s.given--
            s.a = Math.min(10, 13 - s.given)
          }
        } else if (s.a) {
          s.sealed = false
          s.a--
        }
      }
      return play(
        n === 13
          ? '빛을 선물하고 다시 받아 봐'
          : n === 11
            ? '봉투를 톡 눌러 열어 봐'
            : '빈칸을 채워 한 봉투로 묶어 봐',
        () => {
          const b = outside()
          const first = guided && n === 10
          const view =
            `<g data-part="0">${s.sealed ? bag(206, 145, 221) : frame(206, 145, s.a, warm, 61)}</g>` +
            `<g data-part="1">${cluster(535, first ? 96 : 128, b, cool, 5, 44, first ? 16 : 13)}</g>` +
            (pointAt && s.focus
              ? seg(s.focus === 'inside' ? 38 : 406, 29, s.focus === 'inside' ? 336 : 255, 207, mint, 'none', 26)
              : '') +
            label(206, 274, s.sealed ? '한 봉투' : s.a, warm, 34) +
            (n === 13
              ? pane(398, 211, guided ? 190 : 267, 80, mint) +
                cluster(guided ? 493 : 532, 251, s.given, mint, 5, guided ? 34 : 48, guided ? 11 : 14)
              : label(first ? 470 : 535, 274, b, cool, 34))
          const full = s.a === 10
          const keys =
            n === 13
              ? [
                  [s.given === 5 ? '모두 돌려받기' : !b && s.sealed ? '봉투 열기' : '하나 주기', shift],
                  ['하나 받기', take],
                ]
              : [
                  [
                    s.sealed ? '봉투 열기' : first ? (full ? '봉투에 담기' : '하나 넣기') : full ? '열 개 묶기' : '하나 담기',
                    shift,
                  ],
                  ['하나 꺼내기', take],
                ]
          if (s.outside === 0)
            keys.push([
              '친구 부르기',
              () => {
                s.outside = 1
              },
            ])
          return [
            view,
            n === 13 ? `내게 ${13 - s.given}개 · 친구에게 ${s.given}개` : `${s.a} + ${b} = ${s.a + b}`,
            n === 13
              ? '밖의 빛을 다 주면 봉투를 눌러 열어 봐.'
              : s.sealed
                ? '한 봉투를 펼치면 빛이 몇 개 나올까?'
                : full
                  ? '열 칸이 찼어. 판을 누르면 한 봉투가 돼.'
                  : `${10 - s.a}칸이 비었어. 한 개씩 더 담아 봐.`,
            keys,
            // 받는 친구가 보여야 ‘친구에게 줘’라는 말이 그림이 된다.
            guided && (first || n === 13) ? words.picture('bunny', first ? 540 : 586, first ? 172 : 190, first ? 140 : 118) : '',
          ]
        },
        (x) => {
          if (pointAt && (n === 11 || s.a === 10)) s.focus = x < 390 ? 'inside' : 'outside'
          else if (s.outside === 0 && x >= 360) s.outside = 1
          else shift()
        },
      )
    }
    if (n === 24) {
      s.a = [42, 24, 24, 24, 39, 42][i]
      s.b = i === 4 ? 40 : i === 5 ? 45 : 66 - s.a
      s.cover = false
      return play(
        '두 줄을 맞대고 같은 만큼 덮어 봐',
        () => {
          const row = (y, v, c) => {
            const packs = Math.floor(v / 10),
              units = v % 10
            const hideP = s.cover ? Math.floor(Math.min(s.a, s.b) / 10) : 0
            const hideU = s.cover ? Math.min(s.a % 10, s.b % 10) : 0
            return (
              label(65, y + 14, v, c, 43) +
              times(packs, (j) =>
                j < hideP ? seg(121 + j * 71, y - 20, 64, 40, line, '#192639') : bag(153 + j * 71, y, 64),
              ) +
              times(units, (j) => light(458 + (j % 5) * 44, y - 18 + Math.floor(j / 5) * 42, c, 12, j < hideU))
            )
          }
          return [
            row(86, s.a, warm) +
              stroke(45, 160, 655, 160) +
              row(234, s.b, cool) +
              (s.focus ? seg(34, s.focus === 'a' ? 13 : 170, 632, 137, mint, 'none', 20) : ''),
            `${s.a} ${s.a > s.b ? '>' : '<'} ${s.b} · ${Math.abs(s.a - s.b)}개 차이`,
            '두 줄에서 똑같이 가리면 어느 쪽에 더 많이 남니?',
            [
              [s.cover ? '다시 펼치기' : '같은 만큼 덮기', () => flip('cover')],
              [
                '자리 바꾸기',
                () => {
                  s.focus = null
                  ;[s.a, s.b] = [s.b, s.a]
                },
              ],
            ],
          ]
        },
        (x, y) => {
          if (guided) s.focus = y < 160 ? 'a' : 'b'
          else flip('cover')
        },
      )
    }
    if (n === 28 || n === 29) {
      const lift = n === 28
      s.a = lift ? [67, 68, 77, 97, 67, 78][i] : [70, 73, 80, 100, 73, 99][i]
      const add = (d) => {
        const v = s.a + d
        if (v >= (lift ? 61 : 0) && v <= 100) s.a = v
      }
      const set = (x, y) => {
        const col = snap(x, 116, 52, 9)
        if (lift) s.a = 61 + snap(y, 53, 71, 3) * 10 + col
        else s.a = 1 + snap(y, 26, 29, 9) * 10 + col
      }
      return play(
        lift ? '창문을 짚고 다른 층으로 움직여 봐' : '손끝으로 백 칸을 채워 봐',
        () => {
          const view = lift
            ? times(40, (k) => {
                const x = 116 + (k % 10) * 52,
                  y = 53 + Math.floor(k / 10) * 71,
                  v = 61 + k,
                  hot = s.a === v
                return (
                  seg(
                    x - 24,
                    y - 31,
                    48,
                    62,
                    hot ? warm : s.a % 10 === v % 10 ? mint : line,
                    hot ? '#ffdc98' : '#112039',
                    9,
                  ) + label(x, y + 11, v, hot ? '#171f32' : cool, v > 99 ? 25 : 31)
                )
              })
            : times(100, (k) =>
                light(
                  116 + (k % 10) * 52,
                  26 + Math.floor(k / 10) * 29,
                  Math.floor(k / 10) % 2 ? cool : warm,
                  9,
                  k >= s.a,
                ),
              )
          return [
            view,
            lift ? `${s.a} · 봉투 ${Math.floor(s.a / 10)}개와 낱개 ${s.a % 10}개` : `${s.a} + ${100 - s.a} = 100`,
            lift
              ? '세로로 내려갈 때와 옆으로 갈 때, 어느 자리가 바뀌어?'
              : '한 줄씩 채울 때와 한 개씩 채울 때를 비교해 봐.',
            [-10, -1, 1, 10].map((d) => [(d > 0 ? '+' : '−') + Math.abs(d), () => add(d)]),
          ]
        },
        set,
        set,
      )
    }
    if ([21, 22, 25, 26, 27, 30, 60].includes(n)) {
      const start =
        n === 60
          ? 27
          : {
              21: [20, 21, 21, 21, 21, 29],
              22: [29, 30, 30, 30, 30, 29],
              25: [45, 45, 45, 45, 45, 45],
              26: [48, 48, 50, 50, 53, 47],
              27: [60, 60, 60, 56, 60, 56],
              30: [99, 100, 100, 100, 100, 99],
            }[n][i]
      s.p = Math.floor(start / 10)
      s.u = start % 10
      s.box = false
      const total = () => (s.box ? 100 : s.p * 10 + s.u)
      const open = () => {
        if (s.box) {
          s.p = 10
          s.box = false
        } else if (s.p) {
          s.p--
          s.u += 10
        }
      }
      const bundle = () => {
        if (s.u >= 10) {
          s.u -= 10
          s.p++
        } else if (s.p === 10) {
          s.box = true
          s.p = 0
        }
      }
      const add = () => {
        if (total() < 100) s.u++
      }
      const remove = () => {
        if (s.u) s.u--
      }
      if ((n === 22 && i === 1) || (n === 26 && i === 2) || (n === 27 && (i === 1 || i === 2))) open()
      if (n === 30 && (i === 3 || i === 4)) bundle()
      const touch = (x) => {
        if (s.box) open()
        else if (s.p === 10) bundle()
        else if (x < 355 && s.p) open()
        else if (s.u >= 10) bundle()
        else add()
      }
      return play(
        '봉투를 열거나 빈자리에 빛을 불러 봐',
        () => {
          const many = s.u > 20
          const view = s.box
            ? pane(221, 52, 258, 216, warm) + label(350, 188, 100, warm, 78)
            : times(s.p, (j) => bag(81 + (j % 3) * 111, 51 + Math.floor(j / 3) * 72, 90)) +
              (many
                ? times(s.u, (j) =>
                    light(
                      389 + (j % 10) * 29,
                      29 + Math.floor(j / 10) * 29,
                      Math.floor(j / 10) % 2 ? mint : cool,
                      9,
                    ),
                  )
                : frame(520, s.u > 10 ? 94 : 157, Math.min(10, s.u), cool, 56) +
                  (s.u > 10 ? frame(520, 224, s.u - 10, mint, 56) : ''))
          const tip =
            n === 60
              ? '셋이 찾아온 밤과 셋이 떠난 밤을 만들어 봐.'
              : n === 25
                ? '봉투 하나를 열고 다시 묶어 봐. 모두 몇 개야?'
                : n === 26
                  ? '한 봉투를 더 묶으려면 빛이 몇 개 더 필요할까?'
                  : n === 30 && s.box
                    ? '상자를 누르면 열 봉투로 다시 펼쳐져.'
                    : labTasks[n - 21][2]
          const keys = []
          // Keep the same button under a finger during a run of quick taps.
          if (guided) {
            keys.push(
              ['하나 더하기', add, undefined, total() === 100],
              ['하나 보내기', remove, undefined, !s.u],
              [s.box ? '상자 열기' : '봉투 열기', open, undefined, !s.box && !s.p],
              [s.p === 10 ? '상자에 담기' : '열 개 묶기', bundle, undefined, s.u < 10 && s.p !== 10],
            )
          } else if (s.box) keys.push(['상자 열기', open])
          else {
            if (s.u) keys.push(['하나 보내기', remove])
            if (s.p) keys.push(['봉투 열기', open])
            if (s.u >= 10) keys.push(['열 개 묶기', bundle])
            if (s.p === 10) keys.push(['상자에 담기', bundle])
            if (total() < 100) keys.push(['하나 더하기', add])
          }
          const friend = guided && n === 27
          return [
            view + (friend ? cluster(222, 262, Math.min(10, Math.max(0, start - total())), mint, 5, 32, 10) : ''),
            s.box ? '열 봉투가 한 상자에! 모두 100개야.' : `봉투 ${s.p}개와 낱개 ${s.u}개 · 모두 ${total()}개`,
            s.u >= 10 ? '낱개를 눌러 열 개씩 묶어 봐.' : s.p === 10 ? '열 봉투를 상자에 담을 수 있어.' : tip,
            keys,
            friend ? words.picture('bunny', 18, 200, 118) : '',
          ]
        },
        touch,
      )
    }

    // Number lines. A landing is a point, a step is an interval.
    if ([14, 15, 23, 53, 54, 58, 59].includes(n)) {
      const double = n === 14 || n === 23
      const max = n === 23 ? 7 : n === 53 ? 5 : n === 54 ? 4 : n === 58 ? 8 : 10
      const step = 590 / max
      const gap = n === 53 ? 2 : n === 54 ? 4 : 1
      const start = { 14: 0, 15: 10, 23: 30, 53: 3, 54: 6, 58: 5, 59: 7 }[n]
      s.a =
        n === 15
          ? [0, 1, 3, 5, 4, 4][i]
          : n === 14
            ? [0, 4, 4, 4, 2, 4][i]
            : n === 23
              ? [0, 1, 1, 2, 6, 2][i]
              : n === 58
                ? 2
                : n === 59
                  ? 3
                  : 0
      if (n === 58) {
        s.distance = 0
        s.turn = s.a
      }
      if (guided && n === 59) {
        s.a = 2
        s.origin = 2
      }
      const land = (k) => {
        if (n === 58) {
          s.distance += Math.abs(k - s.a)
          s.turn = Math.max(s.turn, k)
        }
        s.a = k
      }
      const set = (x) => land(snap(x, 55, step, max))
      const go = (d) => land(limit(s.a + d, 0, !guided && n === 59 ? 5 : max))
      const touch = (x) => {
        if (guided && n === 15 && s.fromRight) set(700 - x)
        else if (!guided && n === 59) land(limit(Math.round(Math.abs(x - 350) / step), 0, 5))
        else set(x)
      }
      return play(
        '길 위를 짚거나 손끝으로 걸어 봐',
        () => {
          const a = s.a,
            x = 55 + a * step,
            v = start + gap * a
          const path = (y, origin, unit = 1, c = warm) => {
            const scale = step / unit
            return (
              beam(55, y, x, y, c, 6) +
              times(max * unit + 1, (k) => {
                const p = 55 + k * scale
                return (
                  stroke(p, y - 10, p, y + 10, k <= a * unit ? c : line) +
                  (k % unit === 0
                    ? label(
                        p,
                        y + 51,
                        n === 54 && k === 4 && !s.found ? '?' : origin + k,
                        k === a * unit ? c : '#b8cbe5',
                        29,
                      )
                    : '')
                )
              }) +
              light(x, y, c, 16)
            )
          }
          let view, title, ask
          if (double) {
            const other = n === 14 ? 10 + a : 30 + 10 * a
            view = path(66, start) + path(211, n === 14 ? 10 : 30, n === 14 ? 1 : 10, cool)
            title = `${a}걸음 · 윗길 ${v}, 아랫길 ${other}`
            ask =
              n === 14 ? '같이 걸어도 두 수는 왜 열만큼 떨어져 있을까?' : '한 걸음에 낱개 하나, 아래는 한 봉투야.'
          } else if (guided && n === 59) {
            const from = 55 + s.origin * step
            view =
              rail(55, 174, start, 10, step, 5) +
              ring(350, 110, 26) +
              beam(from, 110, x, 110, mint, 6) +
              ring(from, 110, 15, warm) +
              light(x, 110, cool, 17)
            title = `지금은 ${v} · 12까지 ${Math.abs(5 - a)}칸`
            ask = a !== 5 ? '가운데 동그라미에서 얼마나 떨어져 있을까?' : '열둘에서 만났어. 어느 쪽에서 왔니?'
          } else if (n === 15 || n === 59) {
            const l = n === 15 ? a : 5 - a,
              r = n === 15 ? 10 - a : 5 + a
            view =
              rail(55, 174, start, 10, 59, n === 15 ? a : 5) +
              beam(55 + l * 59, 107, n === 15 ? 55 : 350, 107, warm, 7) +
              beam(55 + r * 59, 107, n === 15 ? 645 : 350, 107, cool, 7) +
              light(55 + l * 59, 107, warm, 17) +
              light(55 + r * 59, 107, cool, 17)
            title =
              n === 15
                ? `노랑은 ${10 + a}, 파랑은 ${20 - a} · 양쪽에서 ${a}칸씩`
                : `${12 - a} + ${a} = 12 = ${12 + a} − ${a}`
            ask =
              n === 15
                ? a === 5
                  ? '15에서 만났어. 양쪽 모두 다섯 걸음이야.'
                  : '두 문에서 똑같이 걸어 만날 곳은 어디야?'
                : '같은 열둘에 닿는 다른 길을 찾아 봐.'
          } else {
            view =
              path(170, start, gap) +
              times(
                a,
                (k) =>
                  `<path d="M${55 + k * step} 155 q${step / 2} -113 ${step} 0" stroke="${mint}" stroke-width="4"/>`,
              )
            if (n === 58) {
              const origin = 55 + 2 * step,
                peak = 55 + s.turn * step
              const outAndBack = s.turn > 2 && a < s.turn && s.distance === 2 * s.turn - a - 2
              const arrow = (from, to, y, c) =>
                from === to
                  ? ''
                  : beam(from, y, to, y, c, 6) +
                    beam(to, y, to - 14 * Math.sign(to - from), y - 11, c, 5) +
                    beam(to, y, to - 14 * Math.sign(to - from), y + 11, c, 5)
              view =
                rail(55, 175, start, max, step, a) +
                ring(origin, 150, 14) +
                (outAndBack
                  ? arrow(origin, peak, 62, mint) + arrow(peak, x, 112, cool)
                  : arrow(origin, x, 102, mint)) +
                light(x, 150)
            }
            title =
              n === 58
                ? `7에서 출발 · ${s.distance}칸 걸어 지금은 ${v}`
                : `${start}에서 ${gap}칸씩 ${a}번 · 지금은 ${v}`
            ask =
              n === 58
                ? '7에서 네 칸 앞으로, 그다음 두 칸 뒤로 가 봐.'
                : '점 사이의 작은 눈금을 세어 봐. 한 번에 몇 칸일까?'
          }
          return [
            view,
            title,
            ask,
            [
              [guided && n === 15 ? '한 걸음 뒤로' : '← 한 걸음', () => go(-1)],
              [guided && n === 15 ? '한 걸음 더' : '한 걸음 →', () => go(1)],
              ...(n === 54 ? [[s.found ? '다시 숨기기' : '눈금 찾기', () => flip('found')]] : []),
            ],
          ]
        },
        touch,
        touch,
      )
    }

    // Length, shape and unit. Keep the end points fixed when units change.
    if (n === 31 || n === 34) {
      const size = n === 31 ? 10 : 12,
        choices = n === 31 ? [1, 2, 5, 10] : [1, 2, 3]
      s.unit = n === 31 ? 1 : [1, 1, 2, 2, 2, 3][i]
      s.filled = 0
      const set = (x) => {
        s.filled = snap(x, 50, (600 / size) * s.unit, size / s.unit)
      }
      const change = (u) => {
        s.unit = u
        s.filled = size / u
      }
      return play(
        '길을 쓸어 채우고 단위를 바꿔 봐',
        () => {
          const u = s.unit,
            k = s.filled,
            full = k * u === size
          const view =
            stroke(50, 36, 50, 282, mint, '5 8') +
            stroke(650, 36, 650, 282, mint, '5 8') +
            bar(50, 58, size, 600 / size, warm) +
            bar(50, 203, size / u, (600 * u) / size, cool, k) +
            light(50 + (600 * u * k) / size, 158, mint, 13)
          const word = n === 31 ? '장' : '걸음'
          return [
            view,
            `${voice.count(u)} 칸씩 ${voice.count(k)} ${word} · 모두 ${voice.count(u * k)} 칸`,
            full ? '같은 길을 더 크거나 작은 단위로도 재어 봐.' : '한 번씩 톡톡 놓아도 돼. 어디까지 왔을까?',
            choices.map((v) => [voice.count(v) + ' 칸씩', () => change(v), v === u]),
          ]
        },
        () => cycle('filled', size / s.unit),
        set,
      )
    }
    if (n === 32 || n === 35) {
      const broken = n === 35
      s.a = broken ? [3, 3, 3, 3, 0, 5][i] : [3, 3, 2, 0, 0, 2][i]
      if (guided && broken) s.marked = 0
      const max = broken ? 6 : 3,
        g = broken ? 50 : 95,
        origin = broken ? 50 : 65
      const set = (v) => {
        s.a = limit(v, 0, max)
        if (guided) s.focus = null
      }
      return play(
        broken ? '막대를 잡고 좌우로 밀어 봐' : '파란 리본을 왼쪽으로 밀어 봐',
        () => {
          const a = s.a,
            x = origin + a * g
          const view = broken
            ? rail(50, 210, 0, 12, 50, a) +
              bar(x, 92, 6, g, warm) +
              stroke(x, 50, x, 211, cool, '6 7') +
              stroke(x + 300, 50, x + 300, 211, cool, '6 7') +
              (guided
                ? times(6, (j) => (has('marked', j) ? light(x + 25 + j * 50, 118, mint, 11) : ''))
                : label(x + 150, 62, '6칸', warm, 32))
            : bar(65, 65, 5, g, warm) +
              bar(x, 195, 3, g, cool) +
              stroke(65, 36, 65, 280, mint, '6 7') +
              stroke(540, 36, 540, 280, mint, '6 7') +
              (s.focus ? ring(s.focus === 'top' ? 540 : x + 285, s.focus === 'top' ? 92 : 222, 38) : '')
          return [
            view,
            broken
              ? `${a}에서 ${a + 6}까지 · 길이 6칸`
              : !a
                ? '출발선이 맞았어. 노랑이 두 칸 더 길어.'
                : a === 2
                  ? '오른쪽 끝이 나란해졌어.'
                  : '노랑은 다섯 칸, 파랑은 세 칸이야.',
            broken ? '첫 눈금을 바꿔 봐. 무엇이 그대로 남니?' : '왼쪽 끝과 오른쪽 끝을 번갈아 맞춰 봐.',
            [
              ['← 한 칸', () => set(a - 1)],
              ['한 칸 →', () => set(a + 1)],
            ],
          ]
        },
        (x, y, p) => {
          p.start = s.a
          if (guided && broken && s.counting && x >= origin + s.a * g && x < origin + (s.a + 6) * g) {
            p.counting = true
            const k = Math.floor((x - origin) / g) - s.a
            p.add = !has('marked', k)
            toggle('marked', k)
            return
          }
          if (guided && !broken) {
            s.focus = y < 160 ? 'top' : 'bottom'
            return
          }
          set(s.a + (x < origin + (s.a + max / 2) * g ? -1 : 1))
        },
        (x, y, p) => {
          if (p.counting) {
            const k = limit(Math.floor((x - origin) / g) - s.a, 0, 5)
            if (p.add !== has('marked', k)) toggle('marked', k)
          } else if (!guided || broken || p.y >= 160) set(p.start + Math.round((x - p.x) / g))
        },
      )
    }
    if (n === 33) {
      s.tiles = [0, 0, 1, 7, 0, 7][i]
      const fill = (x, y, p) => {
        const k = snap(x, 186, 164, 2)
        if (p.add === undefined) p.add = !has('tiles', k)
        if (p.add !== has('tiles', k)) toggle('tiles', k)
      }
      return play(
        '틈을 톡 눌러 타일을 끼워 봐',
        () => {
          const k = bits(s.tiles)
          const view = times(7, (j) =>
            bar(63 + 82 * j, 117, 1, 82, j % 2 ? cool : warm, j % 2 && !has('tiles', (j - 1) / 2) ? 0 : 1, 82),
          )
          return [
            view,
            `타일 ${4 + k}장 · 남은 틈 ${3 - k}곳`,
            k === 3 ? '빈틈이 없어졌어. 가운데 한 장을 빼 볼까?' : '타일 네 장 사이에 몇 장을 더 놓을 수 있니?',
          ]
        },
        fill,
        fill,
      )
    }
    if (n === 36) {
      s.angle = [90, 90, 90, 45, 0, 90][i]
      const set = (x, y, p) => {
        if (guided && !p.moved) p.walk = x < 250 && y > 180
        if (p.walk) {
          const rad = (s.angle * Math.PI) / 180
          const forward = (x - 275) * Math.cos(rad) + (250 - y) * Math.sin(rad)
          s.walk = x < 257 && y > 210 ? snap(x, 110, 55, 3) : 3 + snap(forward, 0, 55, 4)
          return
        }
        s.angle = limit(Math.round((Math.atan2(250 - y, x - 275) * 180) / Math.PI), 0, 90)
      }
      return play(
        '파란 길 끝을 잡고 돌려 봐',
        () => {
          const rad = (s.angle * Math.PI) / 180,
            x = 275 + 220 * Math.cos(rad),
            y = 250 - 220 * Math.sin(rad)
          const view =
            bar(110, 230, 3, 55, warm, 3, 40) +
            `<g transform="translate(275 250) rotate(${-s.angle})">${bar(0, -20, 4, 55, cool, 4, 40)}</g>` +
            stroke(110, 250, x, y, mint, '8 8') +
            light(275, 250, lav, 11) +
            light(x, y, mint, 15) +
            ring(x, y, 26) +
            label(571, 64, '3 + 4', warm, 38) +
            (guided ? '' : label(571, 109, '일곱 칸', mint, 32)) +
            (s.walk === undefined
              ? ''
              : s.walk <= 3
                ? light(110 + 55 * s.walk, 250, warm, 17)
                : light(
                    275 + 55 * (s.walk - 3) * Math.cos(rad),
                    250 - 55 * (s.walk - 3) * Math.sin(rad),
                    warm,
                    17,
                  ))
          return [
            view,
            '접어도 펴도 일곱 칸이야.',
            s.angle ? '점선과 색 길이 포개지도록 길을 펴 봐.' : '이제 두 끝이 가장 멀어졌어. 다시 접어 볼까?',
            [
              [
                '접기',
                () => {
                  s.angle = 90
                },
              ],
              [
                '반만 펴기',
                () => {
                  s.angle = 45
                },
              ],
              [
                '쭉 펴기',
                () => {
                  s.angle = 0
                  delete s.walk
                },
              ],
            ],
          ]
        },
        set,
        set,
      )
    }
    if (n === 37 || n === 38) {
      const floor = n === 38,
        h = floor ? 3 : 2,
        perimeter = 8 + 2 * h,
        g = floor ? 72 : 88
      const left = 350 - 2 * g,
        top = 160 - (g * h) / 2
      const pts = Array.from({ length: perimeter }, (_, j) => {
        const [col, row] =
          j < 4 ? [j, h] : j < 4 + h ? [4, h + 4 - j] : j < 8 + h ? [8 + h - j, 0] : [0, j - 8 - h]
        return [left + g * col, top + g * row]
      })
      s.a = 0
      s.tiles = 0
      s.reverse = false
      const pt = (k) => pts[(s.reverse ? perimeter - k : k) % perimeter]
      const touch = (x, y, p) => {
        const col = (x - left) / g,
          row = (y - top) / g
        if (floor && col > 0.16 && col < 3.84 && row > 0.16 && row < 2.84 && p.area !== 'edge') {
          p.area = 'floor'
          const k = Math.floor(row) * 4 + Math.floor(col)
          if (p.add === undefined) p.add = !has('tiles', k)
          if (p.add !== has('tiles', k)) toggle('tiles', k)
        } else if (p.area !== 'floor') {
          p.area = 'edge'
          if (!p.moved) cycle('a', perimeter)
          else {
            const k = nearest(pts, x, y)
            s.a = k ? (s.reverse ? perimeter - k : k) : s.a > perimeter / 2 ? perimeter : 0
          }
        }
      }
      return play(
        floor ? '바닥을 칠하고 테두리를 따라가 봐' : '초록빛을 잡고 네모를 한 바퀴 돌아 봐',
        () => {
          const view =
            (floor
              ? times(12, (j) =>
                  bar(
                    left + g * (j % 4) + 4,
                    top + g * Math.floor(j / 4) + 4,
                    1,
                    g - 5,
                    cool,
                    has('tiles', j) ? 1 : 0,
                    g - 9,
                  ),
                )
              : '') +
            times(perimeter, (j) => beam(...pt(j), ...pt(j + 1), j < s.a ? warm : line, 6)) +
            times(perimeter, (j) => circle(...pt(j), 7, j <= s.a ? warm : cool)) +
            ring(...pt(0), 25, warm) +
            light(...pt(s.a), mint, 16)
          return [
            view,
            floor ? `바닥 ${bits(s.tiles)}장 · 울타리 ${s.a}칸` : `지나온 길 ${s.a}칸`,
            floor
              ? '바닥은 한 장씩, 울타리는 한 칸씩 세어 봐.'
              : s.a === perimeter
                ? '제자리에 왔어. 거꾸로 걸어도 열두 칸일까?'
                : '한 번씩 톡톡 눌러도 한 칸씩 걸어.',
            [
              floor
                ? [
                    s.tiles === 4095 ? '바닥 비우기' : '바닥 다 채우기',
                    () => {
                      s.tiles = s.tiles === 4095 ? 0 : 4095
                    },
                  ]
                : [
                    '방향 바꾸기',
                    () => {
                      flip('reverse')
                      s.a = 0
                    },
                  ],
              [
                '한 칸 뒤로',
                () => {
                  s.a = Math.max(0, s.a - 1)
                },
              ],
              ['한 칸 걷기', () => cycle('a', perimeter)],
            ],
          ]
        },
        touch,
        touch,
      )
    }
    if (n === 39) {
      s.a = [0, 0, 1, 1, 2, 2][i]
      return play(
        '판을 눌러 돌리거나 한 줄로 펼쳐 봐',
        () => {
          const w = [5, 2, 10][s.a],
            h = 10 / w,
            g = 54
          const view =
            times(h, (j) => bar(350 - (w * g) / 2, 160 + (j - h / 2) * g, w, g, cool, w, g - 3)) +
            label(350 + (s.a === 1 ? 0.5 : 0.5 - w / 2) * g, 170 + (0.5 - h / 2) * g, '★', warm, 34)
          return [
            view,
            `${w}장씩 ${h}줄 · 둘레 ${2 * (w + h)}칸`,
            '타일은 열 장 그대로야. 별이 어디로 가는지 봐.',
            ['두 줄', '판 돌리기', '한 줄'].map((t, k) => [
              t,
              () => {
                s.a = k
              },
              s.a === k,
            ]),
          ]
        },
        () => cycle('a', 2),
      )
    }
    if (n === 40) {
      s.a = 5
      s.b = 8
      const drag = (x, y, p) => {
        s[p.k] = limit(Math.round((x - 70) / 70), 1, 8)
      }
      return play(
        '두 길의 끝을 밀어서 나란히 맞춰 봐',
        () => {
          const d = Math.abs(s.a - s.b)
          return [
            bar(70, 63, s.a, 70, warm) +
              bar(70, 201, s.b, 70, cool) +
              stroke(70 + 70 * s.b, 35, 70 + 70 * s.b, 282, mint, '6 5') +
              light(70 + s.a * 70, 90, warm, 12) +
              light(70 + s.b * 70, 228, cool, 12),
            `위 ${s.a}칸 · 아래 ${s.b}칸 · ${d}칸 차이`,
            d ? '짧은 길을 늘리거나 긴 길을 줄여 봐.' : '끝이 만났어! 다른 길이로도 맞춰 볼까?',
            [
              [
                '윗길 +1',
                () => {
                  s.a = Math.min(8, s.a + 1)
                },
              ],
              [
                '아랫길 −1',
                () => {
                  s.b = Math.max(1, s.b - 1)
                },
              ],
            ],
          ]
        },
        (x, y, p) => {
          p.k = y < 160 ? 'a' : 'b'
          drag(x, y, p)
        },
        drag,
      )
    }

    if (n === 51 || n === 52) {
      const rhythm = n === 52
      s.a = 0
      const beat = () => {
        cycle('a', 12)
        if (rhythm && s.a) tapSound(s.a % 3 === 1)
      }
      return play(
        rhythm ? '톡톡 두드려 긴 소리와 짧은 소리를 들어 봐' : '한 번에 하나씩 무늬를 밝혀 봐',
        () => {
          const k = s.a
          const view =
            times(4, (j) => pane(25 + 165 * j, 69, 152, 182, line)) +
            times(12, (j) => {
              const x = 55 + Math.floor(j / 3) * 165 + (j % 3) * 46,
                h = j % 3 ? 45 : 110,
                c = j % 3 ? cool : warm
              return rhythm ? seg(x - 15, 220 - h, 30, h, c, j < k ? c : 'none', 8) : light(x, 160, c, 15, j >= k)
            })
          const word = rhythm ? '번' : '개'
          return [
            view,
            `${k}${word} · 세 개씩 ${Math.floor(k / 3)}묶음과 나머지 ${k % 3}개`,
            rhythm
              ? '길게 한 번, 짧게 두 번. 어느 자리에서 다시 시작할까?'
              : '노랑, 파랑, 파랑. 다음 노란빛은 몇 번째에 올까?',
            [
              [k === 12 ? '처음부터' : rhythm ? '소리 내기' : '하나 더', beat],
              [
                '한 묶음 더',
                () => {
                  s.a = k > 9 ? 0 : k + 3
                },
              ],
            ],
          ]
        },
        beat,
      )
    }
    if (n === 55 || n === 56) {
      const tree = n === 56,
        max = tree ? 4 : 6
      s.a = tree ? 0 : 1
      const grow = () => {
        delete s.added
        s.a = s.a === max ? (tree ? 0 : 1) : s.a + 1
      }
      return play(
        tree ? '빛을 눌러 두 갈래씩 나눠 봐' : '층을 하나씩 더 쌓아 봐',
        () => {
          const a = s.a
          const pos = (level, k) => [350 + 134 * (level - a / 2), 14 + ((k + 0.5) * 292) / 2 ** level]
          const view = tree
            ? times(a + 1, (j) =>
                times(
                  2 ** j,
                  (k) =>
                    (j ? beam(...pos(j - 1, Math.floor(k / 2)), ...pos(j, k), line, 3) : '') +
                    light(...pos(j, k), j === a ? mint : warm, Math.max(5, 16 - 3 * j)),
                ),
              )
            : times(a, (j) =>
                bar(350 - a * 33, 160 - 23 * a + 46 * j, j + 1, 66, j === a - 1 ? warm : cool, j + 1, 43),
              )
          return [
            view + (s.added ? light(612, 123, cool, 12) + light(612, 197, cool, 12) : ''),
            s.added
              ? '끝의 넷에 둘을 더해 여섯이야.'
              : tree
                ? `${a}번 갈라졌어. 끝에 빛이 ${2 ** a}개야.`
                : `${a}층까지 쌓은 칸은 모두 ${(a * (a + 1)) / 2}개야.`,
            tree
              ? '끝에 있는 빛만 세어 봐. 한 번 전에는 몇 개였을까?'
              : '새 층의 칸은 바로 앞줄보다 몇 개 더 많니?',
            [
              [
                tree ? '가지 모으기' : '한 층 빼기',
                () => {
                  if (s.added) delete s.added
                  else s.a = Math.max(tree ? 0 : 1, s.a - 1)
                },
              ],
              [a === max ? '처음부터' : tree ? '가지 나누기' : '한 층 더', grow],
              ...(guided && tree
                ? [
                    [
                      '넷에 둘 더하기',
                      () => {
                        s.a = 2
                        s.added = true
                      },
                      !!s.added,
                    ],
                  ]
                : []),
            ],
          ]
        },
        grow,
      )
    }
    if (n === 57) {
      s.a = 2
      s.hide = true
      return play(
        '왼쪽에 빛을 넣고 오른쪽을 살펴봐',
        () => [
          cluster(139, 154, s.a, warm, 4, 46, 13) +
            pane(271, 78, 158, 151, mint) +
            label(350, 175, s.hide ? '?' : '+3', mint, 46) +
            cluster(564, 154, s.a + 3, cool, 4, 45, 13) +
            label(139, 278, s.a, warm, 36) +
            label(564, 278, s.a + 3, cool, 36),
          `${s.a}개를 넣으면 ${s.a + 3}개가 나와.`,
          '넣는 수를 바꿔 봐. 어떤 약속이 숨어 있을까?',
          [
            [
              '하나 빼기',
              () => {
                s.a = Math.max(0, s.a - 1)
              },
            ],
            [s.hide ? '약속 보기' : '약속 숨기기', () => flip('hide')],
            ['하나 더', () => cycle('a', 8)],
          ],
        ],
        (x) => (x < 270 ? cycle('a', 8) : x > 430 ? (s.a = Math.max(0, s.a - 1)) : flip('hide')),
      )
    }
    throw new Error('Missing activity ' + n)
  }

  // A single unpitched tap, only when the learner plays the duration pattern.
  let audio
  function tapSound(long) {
    if (!window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') audio.resume().catch(() => {})
      const time = long ? 0.4 : 0.095
      const data = audio.createBuffer(1, Math.floor(audio.sampleRate * time), audio.sampleRate)
      const samples = data.getChannelData(0)
      for (let k = 0; k < samples.length; k++)
        samples[k] = (Math.random() - 0.5) * 0.19 * Math.sin((Math.PI * k) / samples.length)
      const tap = audio.createBufferSource()
      tap.buffer = data
      tap.connect(audio.destination)
      tap.start()
    } catch {
      /* The bars also show the durations with audio unavailable. */
    }
  }
  const kit = { light, circle, ring, beam, pane, cluster, frame, nearest, snap, limit, gradients }
  return { layout, mount, cover, kit }
})()
