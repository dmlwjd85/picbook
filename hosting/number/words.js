// 처음 열 강의 말. 해 보기 → 말 → 기호 순서로 만난다.
//  - 그림(상태)이 바뀌면 문장과 식이 함께 바뀐다. 문장 따로, 그림 따로인 장면을 만들지 않는다.
//  - 기호는 처음 쓰는 강에서 뜻과 함께 소개한다.  + 2강 · = 3강 · 0 7강 · − 9강
//  - 아이가 볼 수 있는 모든 문장은 lines()로 모을 수 있어야 한다. 그대로 녹음 목록이 된다.
const words = (() => {
  const { native: N, count: C, sino, josa } = voice
  const range = (n, from = 1) => Array.from({ length: Math.max(0, n - from + 1) }, (_, i) => from + i)
  const bits = (v) => v.toString(2).replaceAll('0', '').length
  const has = (n) => n >= 2 && n <= 10
  const art = '/number/art/'
  // 둘과, 셋을, 넷이 …
  const and = (v) => josa(N(v), '과', '와')
  const obj = (v) => josa(N(v), '을', '를')
  const sub = (v) => josa(N(v), '이', '가')
  const be = (v) => josa(N(v), '이야', '야')

  // ── 이름표와 기호 ───────────────────────────────────────
  // 수마다 셀 때 쓰는 이름과 숫자로 읽는 이름이 있다.
  const named = { 11: 11, 20: 20, 22: 30, 30: 100 }
  const signs = {
    2: { sign: '+', when: '더 오거나 모으면', name: '더하기' },
    3: { sign: '=', when: '양쪽이 똑같으면', name: '같아' },
    7: { sign: '0', when: '하나도 없으면', name: '영' },
    9: { sign: '−', when: '가거나 덜면', name: '빼기' },
    24: { sign: '<', when: '왼쪽이 더 작으면', name: '작아' },
    48: { sign: '÷', when: '똑같이 나누면', name: '나누기' },
  }
  const numberFor = (n) => (n <= 10 ? n : named[n])
  const nameOf = (v) => [N(v), sino(v), C(v) + ' 개'].filter((w, i, all) => all.indexOf(w) === i)

  // ── 지금 그림을 문장과 식으로 ─────────────────────────────
  // 식의 조각마다 그림의 어느 무리인지(part) 함께 적는다. 조각을 누르면 그 무리가 빛난다.
  const num = (v, part) => ({ t: String(v), v, part })
  const sign = (t) => ({ t })
  const sum = (groups, total) => [
    ...groups.flatMap((v, i) => (i ? [sign('+'), num(v, i)] : [num(v, i)])),
    ...(total === undefined ? [] : [sign('='), num(total, 'all')]),
  ]
  const gather = (groups, total) =>
    groups.slice(0, -1).map(and).join(' ') + ' ' + obj(groups.at(-1)) + ' 모으면 ' + and(total) + ' 같아.'

  // 이어진 빛끼리 무리를 짓는다. 큰 무리부터 센다.
  function joined(n, edges) {
    const root = range(n - 1, 0)
    const find = (k) => (root[k] === k ? k : find(root[k]))
    for (const [a, b] of edges) root[find(a)] = find(b)
    const groups = new Map()
    root.forEach((_, k) => groups.set(find(k), [...(groups.get(find(k)) || []), k]))
    return [...groups.values()].sort((a, b) => b.length - a.length || a[0] - b[0])
  }

  const partOf = (n, edges) => {
    const groups = joined(n, edges)
    return range(n - 1, 0).map((k) => groups.findIndex((g) => g.includes(k)))
  }

  function read(n, s) {
    switch (n) {
      case 2:
        return s.lights.length === 1
          ? { say: '하나.', eq: [num(1, 0)] }
          : { say: '하나에 하나가 더 와서 둘이야.', eq: sum([1, 1]) }
      case 3:
      case 4: {
        const sizes = joined(n, s.edges).map((g) => g.length)
        if (sizes.length === 1) return { say: `빛 ${sub(n)} 모두 이어졌어.`, eq: [num(n, 'all')] }
        if (sizes[0] === 1)
          return { say: sizes.map(() => '하나').join(', ') + `. 모두 ${be(n)}.`, eq: sum(sizes, n) }
        return { say: gather(sizes, n), eq: sum(sizes, n) }
      }
      case 5: {
        const hidden = bits(s.off),
          seen = 5 - hidden
        if (!hidden || !seen)
          return { say: hidden ? '다섯이 모두 숨었어.' : '다섯이 모두 보여.', eq: [num(5, 'all')] }
        return {
          say: `다섯은 ${and(seen)} ${obj(hidden)} 모은 것과 같아.`,
          eq: [num(5, 'all'), sign('='), num(seen, 0), sign('+'), num(hidden, 1)],
        }
      }
      case 6: {
        const groups = Array(6 / s.size).fill(s.size)
        return { say: gather(groups, 6), eq: sum(groups, 6) }
      }
      case 7:
      case 8:
        return { say: gather([s.left, n - s.left], n), eq: sum([s.left, n - s.left], n) }
      case 9: {
        const now = 9 - bits(s.off)
        return s.move === 'go'
          ? {
              say: story({ a: now + 1, b: 1, go: true }),
              eq: [num(now + 1, 'all'), sign('−'), num(1, 1), sign('='), num(now, 0)],
            }
          : {
              say: story({ a: now - 1, b: 1 }),
              eq: [num(now - 1, 0), sign('+'), num(1, 1), sign('='), num(now, 'all')],
            }
      }
      case 10:
        if (s.sealed) return { say: '열이 한 봉투에 담겼어.', eq: [num(10, 'all')] }
        if (s.a === 10) return { say: '열이 다 찼어.', eq: [num(10, 'all')] }
        if (!s.a) return { say: '아직 하나도 안 왔어.', eq: [num(0, 0)] }
        return { say: story({ a: s.a, b: 10 - s.a }), eq: sum([s.a, 10 - s.a], 10) }
    }
  }
  const written = (eq) => eq.map((x) => x.t).join(' ')

  // 떠올리기에서 겹쳐 볼 그림과, 읽어 보기를 시작할 그림
  const imagined = {
    2: { lights: [[112, 150], [588, 150]] },
    3: { edges: [[0, 1]] },
    4: { edges: [[0, 2], [1, 3]] },
    5: { off: 28 },
    6: { size: 2, done: 7 },
    7: { left: 7 },
    8: { left: 5 },
    9: { off: 1 << 8, move: 'go' },
    10: { a: 10 },
  }
  const opening = {
    2: { lights: [[250, 150], [450, 150]] },
    3: { edges: [[0, 1]] },
    4: { edges: [[0, 1], [2, 3]] },
    5: { off: 24 },
    6: { size: 2, done: 7, free: true },
    7: { left: 7 },
    8: { left: 4 },
    9: { off: 1 << 4, move: 'go' },
    10: { a: 9 },
  }
  // ‘말 바꾸기’를 시작할 그림. 한마디가 바뀌면 그림도 새로 시작한다.
  const second = {
    2: (s) => ({ lights: [s.lights[0]] }),
    6: () => ({ size: 3, done: 0 }),
    9: () => ({ off: 0 }),
    10: () => ({ a: 10 }),
  }

  // ── 아이가 만든 그림에 답하기 ─────────────────────────────
  const upright = [
    [0, 2],
    [1, 3],
  ]
  const level = [
    [0, 1],
    [2, 3],
  ]
  const paired = (edges, pairs) =>
    edges.length === 2 && pairs.every((p) => edges.some((e) => p.every((k) => e.includes(k))))
  function respond(n, s, next, played) {
    switch (n) {
      case 2:
        if (s.hidden) return '구름에 숨었네. 다시 찾아봐.'
        if (s.lights.length === 2) {
          if (!next) return '하나가 더 왔네! 이번엔 하나만 옮겨 봐.'
          const [[x, y], [u, v]] = s.lights
          return Math.hypot(x - u, y - v) < 115 ? '가까이 있어도 둘이야.' : '하나가 더 와서 둘이 됐어!'
        }
        if (next) return '빈 곳을 톡! 하나가 더 올 거야.'
        return played ? '옮겨도 하나야.' : '빛을 잡고 밀어 봐.'
      case 3: {
        if (s.pick !== -1) return '어느 빛과 이을까?'
        const most = joined(3, s.edges)[0].length
        if (most === 1) return '빛에서 빛까지 그어 봐.'
        if (most === 3) return next ? '셋이 다 이어졌어!' : '셋이 이어졌네. 지우고 둘만 이어 봐.'
        return next ? '지금은 둘이야. 하나를 더 이어 봐.' : '둘이 이어졌어. 하나가 혼자 있네.'
      }
      case 4:
        if (s.pick !== -1) return '어느 빛과 짝이 될까?'
        if (!s.edges.length) return '빛 둘을 이으면 짝이야.'
        if (s.edges.length === 1) return '한 짝이 됐어. 남은 둘도 이어 봐.'
        if (paired(s.edges, next ? level : upright)) return '둘씩 두 짝! 모두 넷이야.'
        if (paired(s.edges, next ? upright : level))
          return next ? '위아래로 짝을 지었네. 옆으로도 해 봐.' : '옆으로 짝을 지었네. 위아래로도 해 봐.'
        return '건너편끼리 짝이 됐네! 그래도 모두 넷이야.'
      case 5: {
        const hidden = bits(s.off)
        if (!hidden) return next ? '둘만 남기고 숨겨 봐.' : '빛을 톡 짚으면 숨어.'
        if (hidden === 5) return '모두 숨었어. 다시 짚으면 나와.'
        if (hidden === 2 && !next) return '둘이 숨었어. 셋이 보여!'
        if (hidden === 3 && next) return '둘만 보여! 셋이 숨었어.'
        return `${sub(hidden)} 숨었어. ${sub(5 - hidden)} 보여.`
      }
      case 6: {
        const all = 6 / s.size,
          done = bits(s.done)
        if (!done) return '함께 묶을 빛을 톡 짚어 봐.'
        if (done < all) return `${C(done)} 묶음! 남은 빛도 묶어 봐.`
        return `${N(s.size)}씩 ${C(all)} 묶음! 모두 여섯이야.`
      }
      case 7:
        if (s.left === 7) return next ? '여우 방을 톡 짚으면 토끼에게 가.' : '여우에게 모두 왔어! 토끼 방은 비었어.'
        if (!s.left) return next ? '토끼에게 모두 왔어! 여우 방은 비었어.' : '토끼 방을 톡 짚으면 여우에게 가.'
        return next ? '여우 방을 톡 짚으면 토끼에게 가.' : '토끼 방을 톡 짚으면 여우에게 가.'
      case 8: {
        const [a, b] = [s.left, 8 - s.left]
        if (!played) return next ? '토끼 방을 톡 짚어 봐.' : '여우 방을 톡 짚어 봐.'
        if (a === b) return '넷과 넷! 양쪽이 똑같아.'
        if (!a || !b) return a ? '여우가 다 가졌어. 토끼 방은 비었어.' : '토끼가 다 가졌어. 여우 방은 비었어.'
        return `여우 ${N(a)}, 토끼 ${N(b)}. ` + (a > b ? '여우가 더 많아. 토끼가 더 적어.' : '토끼가 더 많아. 여우가 더 적어.')
      }
      case 9: {
        const now = 9 - bits(s.off)
        if (!next) {
          if (now === 9) return '하나가 더 와서 아홉이 됐어!'
          return now === 8 ? '빈자리를 톡! 하나가 더 와.' : `지금은 ${be(now)}. 하나씩 더 불러 봐.`
        }
        if (now === 9) return '빛 하나를 톡! 하나가 가.'
        if (!now) return '모두 갔어. 다시 불러 볼까?'
        return now === 8 ? '하나가 가고 여덟이 남았어!' : `${sub(now)} 남았어. 다시 불러 볼까?`
      }
      case 10:
        if (s.sealed) return '열이 한 봉투에 쏙! 열어 볼까?'
        if (s.a === 10) return next ? '판을 톡 짚으면 봉투에 담겨.' : '꽉 찼어! 모두 열이야.'
        return `빈칸이 ${be(10 - s.a)}. 하나씩 넣어 봐.`
    }
  }

  // ── 그림 ───────────────────────────────────────────────
  // 친구와 물건 그림은 한 번만 놓고, 빛이 바뀔 때마다 다시 그리지 않는다.
  const picture = (name, x, y, w, h = w, more = '') =>
    `<image href="${art}${name}.webp" x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`
  const group = (part, inside) => `<g data-part="${part}">${inside}</g>`

  // 6 · 7 · 8 · 9강의 놀이판. 나머지 강은 touch.js의 판을 그대로 쓴다.
  function activity(n, kit) {
    const { light, cluster, nearest, snap, limit, circle } = kit
    const s = {}
    if (n === 6) {
      s.size = 2
      s.done = 0
      const at = (k) => [350 + ((k % 3) - 1) * 150, 160 + (Math.floor(k / 3) - 0.5) * 128]
      const box = (k) =>
        s.size === 2
          ? seg(at(k)[0] - 44, 48, 88, 224, cool, '#143349', 34)
          : seg(154, at(k * 3)[1] - 44, 392, 88, warm, '#3a2c17', 34)
      const switchSize = (size) => {
        s.size = size
        s.done = size === 2 ? 7 : 3
      }
      const tap = (x, y, p) => {
        if (s.free) return p.used || ((p.used = true), switchSize(5 - s.size))
        const k = s.size === 2 ? snap(x, 200, 150, 2) : snap(y, 96, 128, 1)
        if (p.add === undefined) p.add = !(s.done & (1 << k))
        if (p.add !== Boolean(s.done & (1 << k))) s.done ^= 1 << k
      }
      return {
        s,
        hint: '함께 묶을 빛을 톡 짚어 봐',
        paint() {
          const all = 6 / s.size
          const lights = range(5, 0).map((k) => {
            const part = s.size === 2 ? k % 3 : Math.floor(k / 3)
            return [part, light(...at(k), s.size === 2 ? mint : warm, 21)]
          })
          const next = range(all - 1, 0).find((k) => !(s.done & (1 << k)))
          return [
            range(all - 1, 0)
              .map((k) =>
                group(
                  k,
                  (s.done & (1 << k) ? box(k) : '') +
                    lights
                      .filter(([part]) => part === k)
                      .map(([, view]) => view)
                      .join(''),
                ),
              )
              .join(''),
            `${N(s.size)}씩 ${bits(s.done) ? C(bits(s.done)) : '영'} 묶음`,
            '함께 묶을 빛을 톡 짚어 봐.',
            s.free
              ? [
                  ['둘씩 묶기', () => switchSize(2), s.size === 2],
                  ['셋씩 묶기', () => switchSize(3), s.size === 3],
                ]
              : [
                  ['한 묶음 묶기', () => (s.done |= 1 << next), undefined, next === undefined],
                  ['모두 풀기', () => (s.done = 0), undefined, !s.done],
                ],
          ]
        },
        tap,
        drag: tap,
        // 손으로 놀기: 위아래로 쓸면 둘씩, 옆으로 쓸면 셋씩 묶인다.
        begin: (p) => ({
          end(x, y) {
            const across = Math.abs(x - p.x) > Math.abs(y - p.y)
            if (Math.hypot(x - p.x, y - p.y) > 45 && s.size !== (across ? 3 : 2)) {
              s.size = across ? 3 : 2
              s.done = 0
            }
            tap(p.x, p.y, {})
          },
        }),
        path() {
          const k = range(6 / s.size - 1, 0).find((i) => !(s.done & (1 << i)))
          if (k === undefined) return s.size === 2 ? [200, 96, 500, 96] : null
          return s.size === 2 ? [...at(k), ...at(k + 3)] : [...at(k * 3), ...at(k * 3 + 2)]
        },
      }
    }
    if (n === 7 || n === 8) {
      s.left = 5
      const send = (d) => (s.left = limit(s.left + d, 0, n))
      const home = (x, c) => seg(x, 14, 316, 292, c, '#0c182cb0', 19)
      return {
        s,
        hint: '빛이 있는 방을 톡 눌러 하나씩 보내 봐',
        paint() {
          const [a, b] = [s.left, n - s.left]
          const room = (x, k, c, part, side) =>
            group(
              part,
              `<g class="${side}-room">${cluster(x, 92, k, c, 4, 62, 19)}</g>` +
                label(side === 'left' ? 262 : 438, 274, k, c, 62),
            )
          return [
            room(172, a, warm, 0, 'left') + room(528, b, cool, 1, 'right'),
            `여우 ${N(a)}, 토끼 ${N(b)}`,
            '',
            n === 7
              ? [
                  ['여우에게 하나', () => send(1), undefined, a === n],
                  ['토끼에게 하나', () => send(-1), undefined, !a],
                ]
              : [
                  ['여우가 줘', () => send(-1), undefined, !a],
                  ['토끼가 줘', () => send(1), undefined, a === n],
                ],
            home(14, warm) + home(370, cool) + picture('fox', 22, 150, 146) + picture('bunny', 532, 150, 146),
          ]
        },
        tap: (x) => send(x < 350 ? -1 : 1),
        // 손으로 놀기: 빛을 잡아 옆방으로 옮긴다.
        begin(p) {
          const left = p.x < 350
          p.ghost = left ? s.left > 0 : s.left < n
          p.color = left ? warm : cool
          return {
            end: (x) => (!p.moved || left !== x < 350) && send(left ? -1 : 1),
          }
        },
        path() {
          const toRight = n === 7 ? s.left === 7 : s.left > 4
          if (n === 8 && s.left === 4) return null
          return toRight ? [172, 92, 528, 92] : [528, 92, 172, 92]
        },
      }
    }
    if (n === 9) {
      s.off = 1 << 4
      s.move = 'come'
      const at = (k) => [350 + ((k % 3) - 1) * 104, 160 + (Math.floor(k / 3) - 1) * 104]
      const points = range(8, 0).map(at)
      const change = (k) => {
        s.move = s.off & (1 << k) ? 'come' : 'go'
        s.last = k
        s.off ^= 1 << k
      }
      const call = () => change(range(8, 0).find((k) => s.off & (1 << k)))
      const leave = () => change([4, ...range(8, 0)].find((k) => !(s.off & (1 << k))))
      return {
        s,
        hint: '빈자리를 짚어 하나를 부르고, 빛을 짚어 하나를 보내 봐',
        paint() {
          const now = 9 - bits(s.off)
          return [
            points
              .map((p, k) => {
                const off = s.off & (1 << k)
                return group(
                  k === s.last ? 1 : 0,
                  off ? circle(...p, 25, '#0c1930', '#5d7391', 2.5) : `<g class="nine-${k}">${light(...p, warm, 25)}</g>`,
                )
              })
              .join(''),
            `지금은 ${N(now)}`,
            '',
            [
              ['하나 부르기', call, undefined, now === 9],
              ['하나 보내기', leave, undefined, !now],
            ],
            picture('fox', 28, 168, 140) + picture('bunny', 532, 168, 140),
          ]
        },
        tap: (x, y) => change(nearest(points, x, y)),
        // 손으로 놀기: 빛을 바깥으로 끌면 가고, 빈자리를 짚으면 하나가 온다.
        begin(p) {
          const k = nearest(points, p.x, p.y)
          const near = Math.hypot(points[k][0] - p.x, points[k][1] - p.y) < 62
          p.ghost = near ? !(s.off & (1 << k)) : s.off > 0
          return {
            end(x, y) {
              if (near) change(k)
              else if (s.off) p.moved && s.off & (1 << nearest(points, x, y)) ? change(nearest(points, x, y)) : call()
            },
          }
        },
        path: () => (s.off ? [600, 130, ...points[range(8, 0).find((k) => s.off & (1 << k))]] : [454, 56, 600, 130]),
      }
    }
  }

  // 손으로 노는 동안 들려주는 말. 단추 이야기는 빼고, 지금 그림만 말한다.
  function tell(n, s) {
    switch (n) {
      case 2:
        if (s.hidden) return '구름에 숨었네.'
        return s.lights.length === 1 ? '옮겨도 하나야.' : read(2, s).say
      case 5: {
        const hidden = bits(s.off)
        return hidden && hidden < 5 ? `${sub(hidden)} 숨었어. ${sub(5 - hidden)} 보여.` : read(5, s).say
      }
      case 6: {
        const done = bits(s.done),
          all = 6 / s.size
        if (!done) return '여섯이야.'
        return `${N(s.size)}씩 ${C(done)} 묶음!` + (done === all ? ' 모두 여섯이야.' : '')
      }
      case 7:
        if (s.left === 7) return '여우에게 모두 왔어! 토끼 방은 비었어.'
        if (!s.left) return '토끼에게 모두 왔어! 여우 방은 비었어.'
        return `여우 ${N(s.left)}, 토끼 ${N(7 - s.left)}.`
      case 8:
        return respond(8, s, false, true)
      case 10:
        if (!s.sealed && s.a > 0 && s.a < 10) return `빈칸이 ${be(10 - s.a)}.`
    }
    return read(n, s).say
  }

  // ── 말 만들기 ───────────────────────────────────────────
  // 말 카드를 바꾸면 그림과 식이 따라 바뀐다. 수 말은 무엇에나 쓸 수 있다.
  const things = [
    ['빛', null],
    ['도토리', 'acorn'],
    ['당근', 'carrot'],
  ]
  const most = (n) => Math.max(3, n)
  const story = ({ a, b, go }) =>
    go
      ? `${N(a)}에서 ${sub(b)} 가면 ` + (a === b ? '하나도 안 남아.' : `${sub(a - b)} 남아.`)
      : `${N(a)}에 ${sub(b)} 더 오면 ${be(a + b)}.`
  const storyEq = (n, { a, b, go }) =>
    go
      ? [num(a, 'all'), sign('−'), num(b, 1), sign('='), num(a - b, 0)]
      : sum([a, b], n >= 3 ? a + b : undefined)

  function teller(n, { ask, say, board, options, strip }) {
    const [a, b] = stories[n][0]
    const t = { thing: 0, a, b, go: false, slot: n === 2 ? 'thing' : 'a' }
    const max = most(n)
    const text = () => things[t.thing][0] + ' ' + story(t)
    const slot = (name, value) =>
      `<button type="button" class="slot" data-slot="${name}" aria-pressed="${t.slot === name}">${value}</button>`
    function limits() {
      t.a = Math.min(t.a, t.go ? max : max - 1)
      t.b = Math.min(t.b, t.go ? t.a : max - t.a)
    }
    // 처음 있던 것은 왼쪽에, 오거나 가는 것은 오른쪽 토끼 곁에 놓는다. 가고 난 자리는 비워 둔다.
    function draw(moved) {
      const [, file] = things[t.thing]
      const { circle, light, gradients } = touchStory.kit
      const piece = (x, y, c, empty) =>
        file
          ? picture(file, x - 25, y - 25, 50, 50, empty ? 'opacity=".25"' : '')
          : empty
            ? circle(x, y, 17, '#0c1930', '#5d7391', 2.5)
            : light(x, y, c, 17)
      const spots = (x, all, c, stay = all) =>
        range(all).map((_, i) => {
          const row = Math.floor(i / 5),
            width = Math.min(5, all - row * 5),
            rows = Math.ceil(all / 5)
          return piece(x + ((i % 5) - (width - 1) / 2) * 50, 104 + (row - (rows - 1) / 2) * 56, c, i >= stay)
        })
      const stay = t.go ? t.a - t.b : t.a
      const first = spots(180, t.a, warm, stay)
      board.innerHTML =
        `<defs>${gradients}</defs>` +
        picture('fox', 6, 178, 138) +
        picture('bunny', 556, 178, 138) +
        group(0, first.slice(0, stay).join('')) +
        group(1, first.slice(stay).join('') + `<g class="mover">${spots(530, t.b, cool).join('')}</g>`) +
        `<path d="${t.go ? 'M326 104h60m-15-14 15 14-15 14' : 'M386 104h-60m15-14-15 14 15 14'}" fill="none" stroke="${mint}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
      board.setAttribute('aria-label', text())
      if (moved) slide(board.querySelector('.mover'), t.go ? -170 : 150)
    }
    function show(moved, speak) {
      limits()
      const [, how, end] = /(더 오면|가면) (.+)$/.exec(story(t))
      say.innerHTML =
        `<small>${ask}</small><span class="slots">${slot('thing', things[t.thing][0])} ` +
        `<span class="stay">${slot('a', N(t.a))}${t.go ? '에서' : '에'}</span> ` +
        `<span class="stay">${slot('b', N(t.b))}${sub(t.b).slice(N(t.b).length)}</span> ` +
        `${n >= 9 ? slot('go', how) : how} <b>${end}</b></span>`
      const cards =
        t.slot === 'thing'
          ? things.map(([name, file], i) => ({
              html: (file ? `<img src="${art}${file}.webp" alt="">` : '<i class="orb"></i>') + name,
              on: t.thing === i,
              pick: () => (t.thing = i),
            }))
          : t.slot === 'go'
            ? [
                { html: '<b>+</b>더 오면', on: !t.go, pick: () => (t.go = false) },
                { html: '<b>−</b>가면', on: t.go, pick: () => (t.go = true) },
              ]
            : range(t.slot === 'a' ? (t.go ? max : max - 1) : t.go ? t.a : max - t.a).map((v) => ({
                html: `<b>${v}</b>${N(v)}`,
                on: t[t.slot] === v,
                pick: () => (t[t.slot] = v),
              }))
      options.replaceChildren(
        ...cards.map((card) => {
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'card'
          button.innerHTML = card.html
          button.setAttribute('aria-pressed', String(card.on))
          button.onclick = () => {
            card.pick()
            show(true, true)
          }
          return button
        }),
      )
      options.dataset.count = cards.length
      strip(storyEq(n, t), board)
      draw(moved)
      if (speak) voice.auto(text())
    }
    say.onclick = (e) => {
      const name = e.target.closest('.slot')?.dataset.slot
      if (!name) return
      t.slot = name
      show(false, false)
      voice.auto({ thing: things[t.thing][0], a: N(t.a), b: N(t.b), go: t.go ? '가면' : '더 오면' }[name] + '.')
    }
    show(true, false)
    return { text, leave: () => (say.onclick = null) }
  }

  function slide(node, dx) {
    if (!node?.animate || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return
    node.animate(
      [
        { transform: `translateX(${dx}px)`, opacity: 0.2 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 520, easing: 'cubic-bezier(.23,.75,.32,1)' },
    )
  }

  // ── 이름표 · 식 · 기호 카드 ───────────────────────────────
  // 식의 조각을 누르면 읽어 주고, 그림에서 그 무리만 밝힌다.
  function strip(host, n, { eq, name, sign: fresh }, board) {
    const chip = (html, say, type = '', part = '') =>
      `<button type="button" class="chip-word ${type}" data-say="${say}" data-part="${part}">${html}</button>`
    const v = numberFor(n),
      introduced = signs[n]
    host.innerHTML =
      (name && v !== undefined
        ? `<div class="name-card" role="group" aria-label="${v}의 이름">${chip(v, nameOf(v).slice(0, 2).join('. '), 'digit')}${nameOf(
            v,
          )
            .map((w) => chip(w, w))
            .join('')}</div>`
        : '') +
      (eq
        ? `<div class="sum" role="group" aria-label="${voice.spoken(written(eq))}">${eq
            .map((x) => {
              const isSign = x.v === undefined
              const kind = isSign ? 'sign' : x.part === 'all' ? 'all' : 'p' + (x.part % 2)
              const isNew = fresh && introduced?.sign === x.t ? ' new' : ''
              return chip(x.t, isSign ? signName(x.t) : N(x.v), kind + isNew, x.part)
            })
            .join('')}</div>`
        : '') +
      (fresh && introduced
        ? `<div class="sign-card">${chip(introduced.sign, introduced.name, 'sign new')}<p>${introduced.when}<br><b>${introduced.sign === '=' ? '‘같아’' : `‘${introduced.name}’`}</b></p></div>`
        : '')
    host.onclick = (e) => {
      const button = e.target.closest('button')
      if (!button) return
      voice.say(button.dataset.say)
      glow(board, button.dataset.part)
    }
  }
  const signName = (t) => Object.values(signs).find((x) => x.sign === t)?.name || t
  let fading
  function glow(board, part) {
    if (!board || !part) return
    const parts = board.querySelectorAll('[data-part]')
    if (![...parts].some((p) => part === 'all' || p.dataset.part === part)) return
    clearTimeout(fading)
    parts.forEach((p) => p.classList.toggle('dim', part !== 'all' && p.dataset.part !== part))
    parts.forEach((p) => p.classList.toggle('lit', part === 'all' || p.dataset.part === part))
    fading = setTimeout(() => parts.forEach((p) => p.classList.remove('dim', 'lit')), 1300)
  }

  // ── 말 수수께끼 ─────────────────────────────────────────
  // 답이 수가 아니라 그림, 말, 식이다. 네 번째마다 수를 묻는 문제가 온다.
  const stories = {
    1: [[1, 0]],
    2: [[1, 1]],
    3: [[2, 1], [1, 2], [1, 1]],
    4: [[2, 2], [3, 1], [1, 3], [1, 2]],
    5: [[3, 2], [2, 3], [4, 1], [1, 4]],
    6: [[3, 3], [4, 2], [2, 4], [5, 1]],
    7: [[5, 2], [4, 3], [6, 1], [3, 4]],
    8: [[5, 3], [4, 4], [6, 2], [7, 1]],
    9: [[8, 1], [9, 1, true], [5, 4], [9, 2, true]],
    10: [[9, 1], [10, 1, true], [8, 2], [7, 3]],
  }
  const kinds = (n) => (n <= 2 ? ['picture', 'words'] : ['picture', 'words', 'equation'])
  const tale = ([a, b, go]) => (go ? `${N(a)}에서 ${sub(b)} 가.` : b ? `${N(a)}에 ${sub(b)} 더 와.` : `빛 ${N(a)}.`)
  const taleEq = ([a, b, go]) => (go ? `${a} − ${b} = ${a - b}` : `${a} + ${b} = ${a + b}`)
  function decoys(n, [a, b, go], hard) {
    if (n === 1) return [[2, 0], [3, 0]]
    if (n === 2) return hard ? [[1, 2], [2, 1]] : [[1, 0], [2, 1]]
    const list = [
      go !== undefined || n >= 9 ? [a, b, go ? undefined : true] : null,
      hard && a !== b && !go ? [b, a] : null,
      [a, b + 1, go],
      b > 1 ? [a, b - 1, go] : null,
      [a - 1, b, go],
      [a + 1, b, go],
    ]
    const fits = (x) => x && x[0] > 0 && x[1] > 0 && (x[2] ? x[0] > x[1] && x[0] <= 10 : x[0] + x[1] <= 10)
    const same = (x, y) => tale(x) === tale(y)
    return list.filter((x, i) => fits(x) && !same(x, [a, b, go]) && list.findIndex((y) => y && same(x, y)) === i).slice(0, 2)
  }
  // 한 문제: { kind, ask, text, picture, options: [{ tale, ok }] }
  function riddle(n, index, hard) {
    if (n > 10) return null
    const list = kinds(n),
      turn = index % (list.length + 1)
    if (turn === list.length) return null
    const kind = list[turn]
    const item = stories[n][Math.floor(index / (list.length + 1)) % stories[n].length]
    const order = [
      [0, 1, 2],
      [1, 0, 2],
      [1, 2, 0],
    ][(n + index) % 3]
    const all = [item, ...decoys(n, item, hard)]
    const options = order.map((k) => ({ tale: all[k], ok: !k }))
    return {
      kind,
      item,
      options,
      text: kind === 'words' ? '' : tale(item),
      ask: { picture: '어느 그림일까?', words: '그림에 맞는 말은 어느 걸까?', equation: '어느 식일까?' }[kind],
      hint: item[2]
        ? '모두 몇 개였는지, 몇 개가 가는지 차례로 짚어 봐.'
        : item[1]
          ? '먼저 있던 빛과 더 오는 빛을 차례로 짚어 봐.'
          : '빛을 하나씩 짚어 봐.',
      why: item[1] ? story({ a: item[0], b: item[1], go: item[2] }) : '빛 하나. 어디에 있어도 하나야.',
    }
  }
  function sketch([a, b, go]) {
    const { light, circle, gradients } = touchStory.kit
    const stay = go ? a - b : a
    const spots = (x, k, c, ghost) =>
      range(k)
        .map((_, i) => {
          const cols = k > 4 ? 3 : Math.min(2, k),
            rows = Math.ceil(k / cols),
            row = Math.floor(i / cols),
            width = Math.min(cols, k - row * cols),
            [gap, r] = k > 4 ? [36, 14] : [42, 16],
            px = x + ((i % cols) - (width - 1) / 2) * gap,
            py = 80 + (row - (rows - 1) / 2) * gap
          return ghost ? circle(px, py, r, '#0c1930', '#7288a6', 2.5) : light(px, py, c, r)
        })
        .join('')
    const arrow = go ? 'M134 80h34m-11-10 11 10-11 10' : 'M168 80h-34m11-10-11 10 11 10'
    return `<svg viewBox="8 18 284 124" role="img" aria-label="${b ? (go ? `${a}에서 ${b}이 가는 그림` : `${a}에 ${b}이 더 오는 그림`) : `빛 ${a}`}"><defs>${gradients}</defs>${
      b
        ? spots(68, stay, warm) +
          spots(234, b, go ? warm : cool) +
          `<path d="${arrow}" fill="none" stroke="${mint}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
        : spots(150, a, warm)
    }</svg>`
  }

  // ── 녹음할 문장 모으기 ───────────────────────────────────
  function lines() {
    const out = new Set()
    const add = (...texts) => texts.forEach((t) => t && out.add(t))
    for (const n of range(100)) if (n <= 10 || Object.values(named).includes(n)) add(...nameOf(n))
    add('영', ...Object.values(signs).map((x) => x.name))
    const states = {
      2: [{ lights: [[0, 0]], hidden: 0 }, { lights: [[0, 0]], hidden: 1 }, { lights: [[0, 0], [9, 9]], hidden: 0 }, { lights: [[0, 0], [400, 0]], hidden: 0 }],
      3: [[], [[0, 1]], [[0, 1], [1, 2]]].flatMap((edges) => [{ edges, pick: -1 }, { edges, pick: 0 }]),
      4: [[], [[0, 1]], level, upright, [[0, 3], [1, 2]]].flatMap((edges) => [{ edges, pick: -1 }, { edges, pick: 0 }]),
      5: [0, 1, 3, 7, 15, 31].map((off) => ({ off })),
      6: [2, 3].flatMap((size) => range(6 / size, 0).map((k) => ({ size, done: (1 << k) - 1 }))),
      7: range(7, 0).map((left) => ({ left })),
      8: range(8, 0).map((left) => ({ left })),
      9: range(9).flatMap((k) => [{ off: (1 << (9 - k)) - 1, move: 'come' }, { off: (1 << k) - 1, move: 'go' }]),
      10: [...range(10, 0).map((a) => ({ a })), { a: 10, sealed: true }],
    }
    for (const n of range(10, 2)) {
      for (const s of states[n]) {
        for (const next of [false, true]) for (const played of [false, true]) add(respond(n, s, next, played))
        add(tell(n, s))
        const r = read(n, s)
        if (r.eq.every((x) => x.v === undefined || (x.v >= 0 && x.v <= 10))) add(r.say, written(r.eq))
      }
      for (const a of range(most(n)))
        for (const b of range(most(n)))
          for (const go of n >= 9 ? [false, true] : [false]) {
            if (go ? b > a : a + b > most(n)) continue
            const line = story({ a, b, go })
            add(line, written(storyEq(3, { a, b, go })), ...things.map(([name]) => name + ' ' + line))
          }
    }
    add(...things.map(([name]) => name), '더 오면', '가면')
    for (const n of range(10))
      for (const index of range(15, 0))
        for (const hard of [false, true]) {
          const r = riddle(n, index, hard)
          if (!r) continue
          add(r.text, r.ask, r.hint, r.why)
          for (const o of r.options) add(tale(o.tale), n > 2 && taleEq(o.tale))
        }
    return [...out]
  }

  return {
    has,
    numberFor,
    signs,
    read,
    written,
    respond,
    tell,
    partOf,
    imagined,
    opening,
    second,
    activity,
    teller,
    strip,
    glow,
    slide,
    picture,
    riddle,
    sketch,
    tale,
    taleEq,
    lines,
  }
})()
