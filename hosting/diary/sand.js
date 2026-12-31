window.makeHourglass = (src) => {
  function createCanvas(w, h) {
    let c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c
  }
  const tau = Math.PI * 2,
    cos = Math.cos,
    sin = Math.sin,
    clamp = (x) => Math.min(1, Math.max(0, x)),
    ease = (x) => {
      x = clamp(x)
      return x * x * (3 - 2 * x)
    }
  let seed = 1836
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    range = (a, b) => a + rng() * (b - a)
  let g,
    asset = new Image()
  const ctx = (canvas, fn) => {
    let h = g
    g = canvas.getContext('2d')
    g.imageSmoothingQuality = 'high'
    fn()
    g = h
  }
  const group = (x, y, scale, rot, fn) => {
    g.save()
    g.translate(x, y)
    g.scale(scale, scale)
    g.rotate(rot)
    fn()
    g.restore()
  }
  function dot(x, y, r, fill, s = null, sw = 1) {
    if (r < 0.01) return
    g.beginPath()
    g.arc(x, y, r, 0, tau)
    paint(fill, s, sw)
  }
  function paint(f, s, w) {
    if (f) {
      g.fillStyle = f
      g.fill()
    }
    if (s) {
      g.strokeStyle = s
      g.lineWidth = w
      g.lineCap = g.lineJoin = 'round'
      g.stroke()
    }
  }
  function box(x, y, w, h, r, col, b, sw = 1) {
    if (w <= 0) return
    g.beginPath()
    g.roundRect(x, y, w, h, Math.min(h / 2, w / 2, r))
    paint(col, b, sw)
  }
  function line(x, y, X, Y, col, w) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(X, Y)
    paint(null, col, w)
  }
  function grad(x, y, X, Y, colors) {
    let a = g.createLinearGradient(x, y, X, Y)
    colors.forEach((c, i) => a.addColorStop(i / (colors.length - 1), c))
    return a
  }
  function glow(x, y, r, c) {
    let h = g.createRadialGradient(x, y, 0, x, y, r)
    h.addColorStop(0, c)
    h.addColorStop(1, '#ffbc4100')
    dot(x, y, r, h)
  }
  function sparkle(x, y, r, b = '#ffb224', a = 0, w = 0) {
    if (r < 0.15) return
    group(x, y, 1, a, () => {
      g.beginPath()
      g.moveTo(0, -1.25 * r)
      g.quadraticCurveTo(0.14 * r, -0.14 * r, r, 0)
      g.quadraticCurveTo(0.14 * r, 0.14 * r, 0, 1.25 * r)
      g.quadraticCurveTo(-0.14 * r, 0.14 * r, -r, 0)
      g.quadraticCurveTo(-0.14 * r, -0.14 * r, 0, -1.25 * r)
      g.closePath()
      paint(b, w ? '#f99c12' : null, w)
    })
  }
  function star(x, y, r, angle, fill, stroke, sw, inner = 0.57) {
    group(x, y, 1, angle, () => {
      let P = []
      for (let j = 0; j < 10; j++) {
        let v = j % 2 ? r * inner : r
        P.push([v * sin((j * tau) / 10), -v * cos((j * tau) / 10)])
      }
      g.beginPath()
      let p = P[0],
        q = P[9]
      g.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
      for (let j = 0; j < 10; j++) {
        let [x1, y1] = P[j],
          [x2, y2] = P[(j + 1) % 10]
        let b = j % 2 ? 0.08 : 0.16
        g.lineTo(x1 + (P[(j + 9) % 10][0] - x1) * b, y1 + (P[(j + 9) % 10][1] - y1) * b)
        g.quadraticCurveTo(x1, y1, x1 + (x2 - x1) * b, y1 + (y2 - y1) * b)
        g.lineTo((x1 + x2) / 2, (y1 + y2) / 2)
      }
      g.closePath()
      paint(fill, stroke, sw)
    })
  }
  function words(str, x, y, size, col, font = 'PrintFace', align = 'center') {
    g.fillStyle = col
    g.textAlign = align
    g.font = size + 'px ' + font
    g.textBaseline = 'alphabetic'
    let m = g.measureText(str)
    g.fillText(str, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * 0.5)
  }
  const upper = new Path2D(
    'M 303 269 Q 442 286 582 269 C 644 404 464 424 456 480 L 452 488 L 435 488 L 430 480 C 425 436 242 409 303 269 Z',
  )
  const lower = new Path2D(
    'M 445 486 L 459 486 C 459 535 619 532 598 667 Q 596 726 484 725 Q 374 732 318 706 C 260 672 304 571 372 541 Q 428 512 430 486 Z',
  )
  const texture = createCanvas(360, 494)
  let tableT = [],
    tableB = []
  function prepSand() {
    ctx(texture, () => {
      box(0, 0, 360, 494, 0, grad(0, 0, 345, 420, ['#ef3462', '#ff8295', '#ff446b', '#f52550']))
      for (let i = 0; i < 20500; i++) {
        let x = rng() * 360,
          y = rng() * 494
        line(
          x,
          y,
          x + rng() * 6,
          y - rng() * 5,
          ['#ffd2b288', '#fffcef99', '#b3002939', '#fa676065', '#c3053926', '#ffffff63'][i % 6],
          range(0.8, 3.2),
        )
      }
      for (let i = 0; i < 950; i++)
        dot(rng() * 360, rng() * 494, range(0.8, 3.1), i % 4 ? '#fff2bbe0' : '#ffffff')
    })
    let local = createCanvas(405, 485).getContext('2d', { willReadFrequently: true })
    for (let b = 0; b < 2; b++) {
      local.clearRect(0, 0, 405, 485)
      local.save()
      local.translate(-257, -252)
      local.fillStyle = 'red'
      local.fill(b ? lower : upper)
      local.restore()
      let pix = local.getImageData(0, 0, 405, 485).data
      for (let y = 0; y < 485; y++)
        for (let x = 0; x < 405; x++)
          if (pix[(y * 405 + x) * 4 + 3] > 128) {
            let dx = x + 0.5 + 257 - 444,
              v = b
                ? y + 0.5 + 252 - 0.54 * Math.hypot(dx, 7)
                : y + 0.5 + 252 - 9 * Math.exp((-dx * dx) / 580)
            ;(b ? tableB : tableT).push(v)
          }
    }
    tableT.sort((a, b) => b - a)
    tableB.sort((a, b) => b - a)
  }
  const specks = Array.from({ length: 64 }, () => [rng(), range(-1, 1), range(1.2, 3.8), rng()])
  function sand(t) {
    let f = clamp(t / 30),
      ft = f,
      fv = f,
      n = Math.min(tableB.length * 0.929, tableT.length * 0.92)
    let a = tableT[Math.round(n * (1 - ft))],
      b = tableB[Math.round(n * fv)]
    for (let v = 0; v < 2; v++) {
      if ((!v && t >= 30) || (v && t <= 0)) continue
      g.save()
      g.clip(v ? lower : upper)
      let lvl = v ? b : a
      function profile(x) {
        let d = x - 444
        return lvl + (v ? 0.54 * Math.hypot(d, 7) : 9 * Math.exp((-d * d) / 580))
      }
      g.beginPath()
      g.moveTo(257, 760)
      for (let x = 257; x <= 635; x += 2) g.lineTo(x, profile(x))
      g.lineTo(635, 760)
      g.closePath()
      g.clip()
      g.drawImage(texture, 257, 252)
      g.beginPath()
      for (let x = 260; x < 626; x += 3) g.lineTo(x, profile(x) + 1)
      paint(null, '#ffb1a0', 5)
      for (let [h, j, r, k] of specks) {
        let x = 444 + j * 154,
          y = profile(x) + 1 + 6 * ((h + t * 0.97) % 1)
        dot(x, y, r * 0.78, k < 0.3 ? '#f42765' : '#ffc2b6')
      }
      for (let [h, j, r, k] of specks.slice(0, 34)) {
        let x = 444 + j * 138,
          y = v ? 715 - h * 171 : 286 + h * 148,
          am = Math.max(0, cos(t * 4.1 + k * 120)) ** 6
        sparkle(x, y, am * r * 2.2, '#fffed0', 0.18)
      }
      g.fillStyle = grad(290, 0, 597, 0, ['#ffffff63', '#ffffff00', '#ffffff00', '#ce17362a'])
      g.fillRect(282, 247, 333, 497)
      g.restore()
    }
    // A narrowing stream, accelerating under gravity; impacts scatter towards the sides of the growing dune.
    let stop = 30,
      drop = Math.max(20, b - 477)
    for (let i = Math.max(0, Math.ceil((t - 0.242) * 118)); i <= Math.floor(t * 118); i++) {
      let tt = i / 118
      if (tt < 0 || tt > stop || t >= 30) continue
      let q = (t - tt) / 0.242,
        y = 477 + (drop + 6) * (0.32 * q + 0.68 * q * q)
      let x = 444 + (1.2 + q * 3) * sin(21 * tt + 54 * i) + 1.5 * cos(t * 16 + i)
      dot(x, y, 2.2 + 1.6 * (1 + sin(i * 11)), ['#ff4062', '#f6305a', '#ff928a', '#ffbd88', '#fa2a51'][i % 5])
    }
    for (let i = 0; i < 21; i++) {
      let q = (t * 2.5 + i * 0.098) % 1
      if (t < 0.24 + q * 0.4 || t - q * 0.4 > 30 || t > 30.025) continue
      let r = (i % 2 ? -1 : 1) * q * (8 + 4 * (i % 9)),
        x = 444 + r,
        y = b + Math.abs(r) * 0.54 - 12 * Math.sin(Math.PI * q)
      if (y < 727) dot(x, y, (1 - q) * 3.25, ['#f83561', '#ffd493', '#f64464'][i % 3])
    }
    // Glass reflections stay fixed on the wood frame.
    g.save()
    g.clip(upper)
    g.beginPath()
    g.moveTo(351, 290)
    g.bezierCurveTo(346, 295, 339, 309, 336, 323)
    paint(null, '#ffffffbd', 15)
    g.restore()
    g.save()
    g.clip(lower)
    g.beginPath()
    g.moveTo(371, 571)
    g.bezierCurveTo(351, 586, 323, 621, 326, 660)
    paint(null, '#fcffff98', 17)
    g.restore()
  }
  function hourglass(t) {
    g.drawImage(asset, 0, 0, 887, 887)
    sand(t)
    let dt = t - 30
    for (let j = 0; j < 5; j++) {
      let [x, y] = [
        [142, 504],
        [111, 557],
        [743, 290],
        [759, 327],
        [748, 643],
      ][j]
      let r = (12 + 8 * cos(t * 3 + j * 2.5)) * (j % 2 ? 0.6 : 1)
      sparkle(x, y, r, '#ffdc54', 0.02, 3)
    }
    if (dt >= 0) {
      let s = 1 - Math.exp(-8 * dt) * cos(dt * 12)
      let y = 602 + 32 * Math.exp(-6 * dt) * cos(dt * 10) - 4 * sin(dt * 4)
      glow(444, y, 121, '#fffdb9f9')
      star(
        444,
        y,
        88 * s,
        0.08 * sin(dt * 4),
        grad(445, 520, 445, 685, ['#fff894', '#ffaa07']),
        '#e68605',
        5.6,
      )
      star(444, y, 66 * s, 0.08 * sin(dt * 4), '#ffda1c', '#ffffd5', 5)
      sparkle(444, y, 28 * s, '#fffad1', 0)
      for (let n = 0; n < 15; n++) {
        let h = (tau * n) / 15,
          tt = dt - n * 0.014,
          d = 120 + 85 * sin(n * 8) ** 2
        if (tt < 0) continue
        let a = clamp(tt * 1.3)
        sparkle(
          444 + sin(h) * d * (2 * a - a * a),
          y + cos(h) * d * (2 * a - a * a) + 114 * a * a,
          20 * sin(a * Math.PI),
          '#ffd549',
          h + t,
          2.1,
        )
      }
    }
  }

  prepSand()
  asset.src = src
  return (can, percent) => {
    if (!can || !asset.naturalWidth) return
    g = can.getContext('2d')
    g.setTransform(can.width / 887, 0, 0, can.height / 887, 0, 0)
    g.clearRect(0, 0, 887, 887)
    hourglass(percent === 0 ? 32 : 30 * (1 - percent))
  }
}
