// In the first encounter, a touch changes an object, never the lesson.
// The picture, undo history and variables are shared with the spoken lesson.
// No text is shown, but the child hears a sentence for the picture they made.
const discovery = (() => {
  const bundles = new Set([21, 22, 25, 26, 27, 30, 60])
  const balances = new Set([41, 44, 45, 47])
  const capacity = { 41: 12, 44: 16, 45: 20, 47: 12 }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
  const circle = (x, y, r, fill, stroke = 'none', w = 2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
  const glow = (x, y, color = mint, r = 14) =>
    circle(x, y, r * 2.15, color + '16') +
    circle(x, y, r * 1.42, color + '40') +
    circle(x, y, r, '#fffef1', color, 4)
  const rim = (x, y, r = 28, c = mint) => circle(x, y, r, 'none', c, 2.5)
  const line = (x, y, u, v, c = mint, w = 3) =>
    `<path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width="${w}"/>`
  const each = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('')
  const side = (x) => (x < 350 ? 'a' : 'b')
  const middle = (k) => (k === 'a' ? 166 : 534)
  const rackX = (j, total) => 350 + (j - (total - 1) / 2) * Math.min(49, 590 / Math.max(1, total - 1))
  const pool = (n, s) => Math.max(0, capacity[n] - s.a - s.b)
  const release = (end) => ({ end })
  const unitSizes = (n) => (n === 31 ? [1, 2, 5, 10] : [1, 2, 3])
  const continuous = new Set([5, 9, 33, 35, 38])
  let connection, active

  // Hit-test the actual moving pans, including the easing after a transfer.
  function weightAt(p) {
    let nearest,
      distance = Math.max(25, Math.min(43, 19 / p.scale))
    for (const node of p.field.querySelectorAll('.objects .weight')) {
      const box = node.getBoundingClientRect()
      const d = Math.hypot(box.x + box.width / 2 - p.clientX, box.y + box.height / 2 - p.clientY) / p.scale
      if (d < distance) {
        distance = d
        nearest = node
      }
    }
    return nearest
  }
  function weigh(n, s, p) {
    const spare = pool(n, s)
    const shelf = p.y < 62
    const weight = !shelf && p.selected == null && weightAt(p)
    const from = weight ? (weight.closest('.tray-a') ? 'a' : 'b') : null
    const transferOnly = n === 47
    if (shelf && (!spare || transferOnly)) return {}
    if (!shelf && !from && (p.y > 328 || Math.abs(p.x - 350) < 36)) return {}
    if (!shelf && !from && transferOnly && !s[side(p.x)]) return {}
    const source = from || (transferOnly ? side(p.x) : null)
    if (source) s[source]--
    else if (!spare) return {}
    p.lifted = true
    p.color = source === 'a' ? warm : source === 'b' ? cool : mint
    p.ghost = true
    return release((x, y) => {
      // A short tap picks a light off a pan. A drop outside either pan
      // returns it to the common supply. In lesson 47 all twelve stay on the scale.
      let to = p.moved && (y < 68 || y > 331 || Math.abs(x - 350) < 27) ? null : side(x)
      if (!p.moved && source) to = transferOnly ? (source === 'a' ? 'b' : 'a') : null
      if (!p.moved && shelf) {
        // A child can tap one spare light, then tap either pan to place it.
        const index = Array.from({ length: spare }, (_, j) => j).reduce((a, b) =>
          Math.abs(p.x - rackX(a, spare)) < Math.abs(p.x - rackX(b, spare)) ? a : b,
        )
        p.select = p.selected === index ? null : index
        to = null
      }
      if (to && s[to] < 12) s[to]++
      else if (source && (transferOnly || to)) s[source]++
      p.lifted = false
    })
  }
  function scales(n, model, p) {
    const s = model.s
    if (balances.has(n)) return weigh(n, s, p)
    if (n === 46 || n === 50) {
      const limit = n === 46 ? 3 : 2
      const bag = p.x < (n === 46 ? 174 : 235) && p.y >= 78
      p.ghost = !bag && (p.y < 78 ? s.loose < limit : s.loose > 0)
      return release((x, y) => {
        if (bag) s.open = !s.open
        else if (p.y < 78 && s.loose < limit) {
          s.loose++
          s.split = 0
        } else if (s.loose) s.loose--
        else if (n === 50 && x > 350) s.split = s.split === s.secret ? 0 : s.split + 1
        else if (y >= 78) s.open = !s.open
      })
    }
    if (n === 49) return release((x, y) => model.gesture(x, y, p))
    if (n === 48) {
      const left = 12 - s.a - s.b
      p.ghost = p.y < 90 ? left > 0 : s[side(p.x)] > 0
      return release((x, y) => {
        if (p.y < 90 && left && p.moved && y > 90) {
          s[side(x)]++
          s.closed = false
        } else if (p.y > 90 && y < 90 && p.moved && s[side(p.x)]) {
          s[side(p.x)]--
          s.closed = false
        } else if (p.y > 90 && !p.moved && !left) {
          if (s.closed) s.closed = false
          else if (s[side(x)]) s[side(x)]--
        } else model.gesture(x, y, p)
      })
    }
    p.ghost = true
    return release((x, y) => model.gesture(x, y, p))
  }
  function regroup(s, p) {
    const unit = s.u > 20 ? 29 : 56
    const y0 = s.u > 20 ? 29 : s.u > 10 ? 66 : 129
    const row = Math.round((p.y - y0) / unit)
    const col = Math.round((p.x - (s.u > 20 ? 389 : 408)) / unit)
    const columns = s.u > 20 ? 10 : 5
    const index = columns * row + col
    const overLight = col >= 0 && col < columns && row >= 0 && index < s.u
    p.ghost = overLight
    return release((x, y) => {
      if (s.box) {
        s.p = 10
        s.box = false
        return
      }
      if (s.p === 10) {
        if (p.x > 350 || (p.moved && x > 350)) {
          s.p = 0
          s.box = true
        } else {
          s.p--
          s.u += 10
        }
      } else if (p.x < 355 && s.p) {
        s.p--
        s.u += 10
      } else if (overLight && p.moved && (y < 20 || y > 290 || x > 662)) s.u--
      else if (s.u >= 10 && (!p.moved || x < 355)) {
        s.u -= 10
        s.p++
      } else if (overLight) s.u--
      else if (s.u + 10 * s.p < 100) s.u++
    })
  }
  function ten(n, s, p) {
    const inside = p.x < 390,
      gift = n === 13 && p.y > 200 && !inside
    const loose = n - s.a - s.given
    p.ghost = gift ? !!s.given : inside ? !s.sealed && s.a > 0 : loose > 0
    return release((x, y) => {
      if (n === 13) {
        if (gift && s.given) {
          s.given--
          s.a = Math.min(10, n - s.given)
        } else if (inside && s.sealed) s.sealed = false
        else if (s.given < 5 && (loose || !s.sealed)) {
          if (!loose) s.a--
          s.given++
        } else if (s.given === 5) {
          s.given = 0
          s.a = 10
        }
        return
      }
      if (s.outside === 0 && !inside) {
        s.outside = 1
        return
      }
      if (inside && s.sealed) {
        s.sealed = false
        s.focus = 'inside'
      } else if (inside && p.moved && x >= 390 && s.a > 0) {
        s.a--
        s.focus = null
      } else if (!inside && s.a === 10) {
        s.focus = 'outside'
      } else if (s.a < 10) {
        s.a++
        s.focus = null
      } else {
        s.sealed = true
        s.focus = null
      }
    })
  }
  function twoFrames(n, model, p) {
    const s = model.s
    p.ghost = p.y < 225 || s.total === 19
    return release((x, y) => {
      if (n === 19 && s.total === 19 && p.y > 224) {
        s.total = 20
        s.a = 10
      } else if (n === 20 && s.total === 19 && p.y > 224) {
        s.a = 10
        s.total = 20
      } else if (n === 20 && s.total === 20 && p.moved && y > 225 && s.packed !== 3) {
        if (s.packed === 2) s.a--
        s.total--
      } else if (n === 18 && p.moved && side(x) !== side(p.x)) {
        s.a = clamp(s.a + (x < 350 ? 1 : -1), 8, 10)
      } else model.tap(p.x, p.y, p)
    })
  }
  function measure(n, s, p) {
    const size = n === 31 ? 10 : 12
    const choices = unitSizes(n)
    const start = clamp(Math.floor(((p.x - 50) * size) / 600), 0, size - 1)
    const choose = (x) => {
      const end = clamp(Math.floor(((x - 50) * size) / 600), 0, size - 1)
      const span = Math.abs(end - start) + 1
      s.unit = choices.reduce((a, b) => (Math.abs(a - span) < Math.abs(b - span) ? a : b))
      s.filled = size / s.unit
    }
    const sweep = (x) => {
      s.filled = clamp(Math.round(((x - 50) * size) / 600 / s.unit), 0, size / s.unit)
    }
    const sizing = p.y < 124
    return {
      move: sizing ? choose : sweep,
      end: (x) => {
        if (p.moved) return
        if (sizing) {
          s.unit = choices[(choices.indexOf(s.unit) + 1) % choices.length]
          s.filled = size / s.unit
        } else if (s.filled === size / s.unit) s.filled = 0
        else s.filled++
      },
    }
  }
  // A lesson owns its geometry. Native sweeps, pair connections and trails
  // use the very same model callbacks as the optional narrated activity.
  function begin(n, model, p) {
    const { s } = model
    // Boards from words.js bring their own hand movements.
    if (model.begin) return model.begin(p)
    if (n >= 41 && n <= 50) return scales(n, model, p)
    if (bundles.has(n)) return regroup(s, p)
    if (n >= 10 && n <= 13) return ten(n, s, p)
    if (n >= 18 && n <= 20) return twoFrames(n, model, p)
    if (n === 31 || n === 34) return measure(n, s, p)
    if (n === 6) {
      return release((x, y) => {
        if (p.moved && Math.hypot(x - p.x, y - p.y) > 45) {
          s.rows = Math.abs(x - p.x) > Math.abs(y - p.y)
          s.off = 0
        } else model.tap(p.x, p.y, p)
      })
    }
    if (n === 7 || n === 8) {
      p.ghost = !s.hide
      return release((x, y) => {
        if (n === 7 && p.x < 332 && (s.hide || p.y > 220 || (p.moved && x < 330 && Math.abs(y - p.y) > 68))) {
          s.hide = !s.hide
        } else if (!s.hide && (!p.moved || side(p.x) !== side(x))) model.tap(p.x, p.y, p)
      })
    }
    if (n === 9) {
      const before = s.off
      const k = (x, y) => 3 * clamp(Math.round((y - 60) / 100), 0, 2) + clamp(Math.round((x - 250) / 100), 0, 2)
      return {
        move: (x, y) => {
          if (before === 0 && !p.started) {
            s.off = 511
            p.started = true
          }
          s.off &= ~((1 << k(p.x, p.y)) | (1 << k(x, y)))
        },
        end: () => {
          if (!p.moved) model.tap(p.x, p.y, p)
        },
      }
    }
    if (n === 15) {
      p.fromRight = Math.abs(p.x - (645 - s.a * 59)) < Math.abs(p.x - (55 + s.a * 59))
      const move = (x) => {
        s.a = clamp(Math.round(((p.fromRight ? 700 - x : x) - 55) / 59), 0, 10)
      }
      return { move, end: move }
    }
    if (n === 17) {
      p.ghost = p.y > 197 || p.x > 415
      return release(() => {
        if (p.x < 415 && p.y < 204) s.hide = !s.hide
        else model.tap(p.x)
      })
    }
    if (n === 24) {
      return release((x, y) => {
        if (p.moved && p.y < 160 !== y < 160) {
          ;[s.a, s.b] = [s.b, s.a]
          s.focus = null
        } else if (s.focus === (y < 160 ? 'a' : 'b') || Math.abs(y - 160) < 22) s.cover = !s.cover
        else model.tap(x, y, p)
      })
    }
    if (n === 35) {
      const a = s.a
      s.counting = p.y < 166
      if (!s.counting)
        return {
          move: (x) => {
            s.a = clamp(a + Math.round((x - p.x) / 50), 0, 6)
          },
        }
    }
    if (n === 37 && s.a === 0 && p.y > 200 && p.x < 225) s.reverse = false
    if (n === 39)
      return release((x, y) => {
        if (!p.moved) model.tap()
        else s.a = Math.abs(y - p.y) > Math.abs(x - p.x) ? 1 : x > p.x ? 2 : 0
      })
    if (n === 51 || n === 52)
      return release((x, y) => {
        if (p.moved && x < p.x - 36) s.a = Math.max(0, s.a - 1)
        else if (n === 51 && p.moved && x > p.x + 45) s.a = s.a > 9 ? 0 : s.a + 3
        else model.tap()
      })
    if (n === 55 || n === 56)
      return release((x, y) => {
        if (p.moved && (n === 55 ? y < p.y - 48 : x < p.x - 48)) {
          if (s.added) delete s.added
          else s.a = Math.max(n === 55 ? 1 : 0, s.a - 1)
        } else if (n === 56 && s.a === 2 && p.x > 550) s.added = !s.added
        else model.tap()
      })
    if (n === 54 && p.y > 192)
      return release(() => {
        s.found = !s.found
      })
    if (n === 59 && p.x > 475 && s.a <= 5) {
      s.origin = 8
      s.a = 8
    } else if (n === 59 && p.x < 225 && s.a >= 5) {
      s.origin = 2
      s.a = 2
    }
    model.tap(p.x, p.y, p)
    return {
      move: (x, y) => {
        if (n === 37 && p.y > 200 && p.x < 225 && !p.direction && (y < 220 || x > 225)) {
          s.reverse = y < 220
          p.direction = true
        }
        model.drag?.(x, y, p)
      },
      end: (x, y) => {
        if (p.moved) model.drop?.(x, y, p)
      },
    }
  }
  // Each path starts on the object to touch. It is a trace, not another
  // counted light. The first change suggests its inverse or a new grouping.
  function pathFor(n, model, turn) {
    const { s } = model
    if (model.path) return model.path(turn)
    if (bundles.has(n)) {
      if (s.box) return [350, 160]
      if (s.p === 10) return [83, 51, 500, 153]
      if (n === 27 && s.p === 5 && s.u > 6 && s.u <= 10) return [408 + 56 * ((s.u - 1) % 5), 185, 478, 306]
      if (s.u >= 10) return [466, s.u > 10 ? 85 : 137, 230, 135]
      if (s.p && ((n === 21 && s.u === 1) || ((n === 25 || n === 27) && !turn))) return [81, 51, 445, 148]
      if (n === 27 && s.u === 6) return null
      if ((n === 25 || n === 27 || (n === 60 && turn >= 3)) && s.u) return [408, 129, 408, 304]
      return [408 + 56 * (s.u % 5), s.u < 5 ? 129 : 185]
    }
    if (balances.has(n)) {
      if (s.a === s.b) {
        if (turn) return null
        if (n === 44) return [rackX(0, pool(n, s)), 9, 166, 205]
        if (n === 45) return [166, 219, 350, 9]
        return null
      }
      const a = s.a > s.b
      if (n === 47) return [middle(a ? 'a' : 'b'), 218, middle(a ? 'b' : 'a'), 190]
      if (n === 45 || !pool(n, s)) {
        const k = Math.max(s.a, s.b)
        const rowWidth = Math.min(k, 5)
        const y = 219 + 184 * Math.sin((Math.min(13, Math.abs(s.a - s.b) * 4.5) * Math.PI) / 180)
        return [middle(a ? 'a' : 'b') + (rowWidth % 2 ? 0 : 23.5), y, 350, 9]
      }
      return [rackX(a ? pool(n, s) - 1 : 0, pool(n, s)), 9, middle(a ? 'b' : 'a'), 175]
    }
    switch (n) {
      case 2:
        return s.lights.length === 1
          ? turn
            ? [s.lights[0][0] < 350 ? 523 : 175, 148]
            : [...s.lights[0], 440, 240]
          : null
      case 3:
        return s.edges.length > 1 ? null : s.edges.length ? [350, 65, 478, 252] : [350, 65, 222, 252]
      case 4:
        // The voice asks for pairs from top to bottom first.
        return !s.edges.length
          ? [225, 72, 225, 248]
          : s.edges.length === 1
            ? [475, 72, 475, 248]
            : [225, 72, 475, 72]
      case 5:
        return s.off ? [350, 160, 590, 160] : [110, 160, 230, 160]
      case 6:
        return s.rows ? [205, 99, 205, 221] : [205, 99, 495, 99]
      case 7:
        return s.hide ? [175, 150] : s.left === 7 ? [175, 75, 175, 258] : [525, 145, 175, 145]
      case 8:
        return s.left === 4 ? null : [s.left > 4 ? 175 : 525, 145, s.left > 4 ? 525 : 175, 145]
      case 9:
        return s.off === 455 ? [350, 60, 350, 260] : s.off === 325 ? null : [250, 160, 450, 160]
      case 10:
      case 11:
      case 12:
        if (s.a < 10) return [535, n === 10 ? 100 : 128, 328, 175]
        if (n === 11 && !s.sealed && s.focus === 'inside') return [535, 128]
        return s.sealed || n !== 11 ? [205, 145] : [206, 145, 531, 132]
      case 13:
        return s.given === 5
          ? [532, 251, 530, 128]
          : s.given < 3
            ? [535, 128, 532, 251]
            : s.sealed
              ? [206, 145]
              : [260, 174, 532, 251]
      case 14:
      case 23: {
        const step = 590 / (n === 14 ? 10 : 7),
          y = turn ? 211 : 66
        return [55 + s.a * step, y, s.a ? 55 : 55 + (n === 14 ? 4 : 1) * step, y]
      }
      case 15:
        return s.a === 5 ? null : [55 + s.a * 59, 107, 350, 107]
      case 16:
        return s.off ? [209, 52] : [303, 52]
      case 17:
        return s.hide ? [233, 126] : s.in ? [233, 240, 540, 157] : [540, 157, 233, 240]
      case 18:
        return s.a === 9 ? [180, 150, 520, 150] : [s.a === 10 ? 180 : 520, 150, s.a === 10 ? 520 : 180, 150]
      case 19:
        return s.total === 20 ? null : turn ? [350, 267, s.a === 10 ? 636 : 296, 179] : [180, 150, 520, 150]
      case 20:
        return s.packed === 3
          ? [520, 150]
          : s.total === 19
            ? [350, 267, 520, 150]
            : [s.packed === 2 ? 180 : 520, 150, 350, 267]
      case 24:
        return s.cover ? [255, 86, 255, 234] : s.focus ? [350, 160] : [458, 68]
      case 28:
        return s.a === 67 ? [480, 53, 532, 53] : [480, 53, 480, 124]
      case 29:
        return turn ? [220, 229, 220, 287] : [220, 229, 584, 229]
      case 32:
        return s.a ? [493, 222, 207, 222] : [206, 222, 490, 222]
      case 33:
        return s.tiles === 7 ? null : [186, 158, 514, 158]
      case 35:
        return s.marked ? [220, 211, 367, 211] : [75 + s.a * 50, 118, 325 + s.a * 50, 118]
      case 36:
        return s.walk !== 7
          ? [
              110,
              250,
              275,
              250,
              275 + 220 * Math.cos((s.angle * Math.PI) / 180),
              250 - 220 * Math.sin((s.angle * Math.PI) / 180),
            ]
          : [275, 30, 495, 250]
      case 37:
        if (s.a === 12) return null
        if (s.reverse)
          return s.a < 2
            ? [174, 248, 174, 72]
            : s.a < 6
              ? [174, 72, 526, 72]
              : s.a < 8
                ? [526, 72, 526, 248]
                : [526, 248, 174, 248]
        return s.a < 4
          ? [174, 248, 526, 248]
          : s.a < 6
            ? [526, 248, 526, 72]
            : s.a < 10
              ? [526, 72, 174, 72]
              : [174, 72, 174, 248]
      case 38:
        return !s.a ? [206, 268, 494, 268] : !s.tiles ? [242, 88, 458, 88] : null
      case 39:
        return s.a === 0 ? [350, 160, 350, 266] : [350, 160, 619, 160]
      case 40:
        return s.a === s.b ? null : [70 + 70 * s.a, 90, 70 + 70 * s.b, 90]
      case 42:
        return s.swap ? [520, 220, 166, 220] : [166, 220, 520, 220]
      case 43:
        return s.r === s.l && turn ? null : s.r > s.l ? [534, 219, 534, 159] : [534, 159, 534, 219]
      case 46:
      case 50:
        return s.loose
          ? [235, 220, 350, 25]
          : n === 50 && s.split < s.secret
            ? [534, 174]
            : s.open
              ? null
              : [97, 187]
      case 48:
        return s.a + s.b < 12 ? [350, 42, s.a <= s.b ? 166 : 534, 210] : null
      case 49:
        return s.pos ? [110 + 240 * s.pos, 168, 110 + 240 * (s.pos - 1), 168] : [110, 168, 350, 168]
      case 51:
      case 52: {
        if (s.a === 12) return null
        const x = 55 + Math.floor(s.a / 3) * 165 + (s.a % 3) * 46
        return n === 51 && s.a === 3 ? [x, 160, x + 92, 160] : [x, n === 51 ? 160 : 193]
      }
      case 53:
      case 54: {
        if (n === 54 && s.a === 1 && turn >= 3 && !s.found) return [350, 221]
        const step = n === 53 ? 118 : 147.5
        return [55 + s.a * step, 170, 55 + (s.a >= 2 ? s.a - 1 : s.a + 1) * step, 170]
      }
      case 55:
        return [350, 160, 350, s.a === 6 ? 42 : 277]
      case 56:
        return s.a === 2 && !s.added ? [612, 123] : [350 + s.a * 67, 160]
      case 57:
        return s.a === 4 ? [350, 152] : [139, 154]
      case 58:
        return [55 + s.a * 73.75, 150, s.a >= 6 ? 350 : 497, 150]
      case 59:
        return s.a === 5 ? [s.origin === 2 ? 527 : 173, 110, 350, 110] : [55 + s.a * 59, 110, 350, 110]
      case 31:
      case 34:
        return s.filled ? [72, 85, n === 31 ? 616 : 173, 85] : [50, 158, 650, 158]
    }
  }
  function cue(path, sky) {
    if (!path) return ''
    const [x, y, ...dest] = path
    const motion = dest.length
      ? `<path d="M${x} ${y}L${dest.join(' ')}" stroke="${mint}" pathLength="100" stroke-width="3.5" stroke-dasharray="1 5" class="finger-trace"/>`
      : ''
    return `<g class="finger-hint">${motion}<g class="finger-origin"><g class="${sky ? 'sky-piece' : ''}">${rim(x, y, 27)}</g></g></g>`
  }
  function decorations(n, s, p) {
    if (balances.has(n)) {
      const k = Math.max(0, pool(n, s) - Number(!!p?.lifted))
      const w = Math.min(655, Math.max(235, (k - 1) * 49 + 66))
      const tray =
        n === 47
          ? ''
          : seg(350 - w / 2, -23, w, 64, '#416078', '#0d1e31', 32) +
            each(k, (j) => glow(rackX(j, k), 9, mint, 14))
      const even = s.a === s.b && !p?.lifted
      return (
        tray +
        (even
          ? `<g class="level-light">${line(28, 254, 672, 254, mint, 3)}${n === 41 ? line(332, 143, 368, 143, mint, 5) + line(332, 156, 368, 156, mint, 5) : ''}</g>`
          : '')
      )
    }
    if (n === 46 || n === 50) {
      const k = (n === 50 ? 2 : 3) - s.loose
      return each(k, (j) => glow(296 - 43 * j, 30, '#ffaf97', 12) + glow(404 + 43 * j, 30, cool, 12))
    }
    if (n === 7 && s.hide === false) return seg(116, 230, 118, 7, '#52627a', '#52627a', 4)
    if (n === 19 || n === 20) return s.total === 19 ? glow(350, 267, mint, 15) : rim(350, 267, 18, '#546885')
    if (n === 11)
      return (
        label(206, 273, s.sealed ? 1 : s.a, warm, 41) + label(535, 273, (s.outside ?? 1) + 10 - s.a, cool, 41)
      )
    if (bundles.has(n) && s.p === 10)
      return seg(432, 85, 174, 140, mint, '#173049', 18) + line(432, 121, 606, 121) + line(519, 85, 519, 225)
    if (n === 56 && s.a === 2 && !s.added) return rim(612, 123, 15, cool) + rim(612, 197, 15, cool)
    if (n === 59) return rim(s.origin === 2 ? 527 : 173, 110, 15, '#547287')
    if (n === 58) return rim(350, 150, 24, '#5ca79a')
    if (n === 8 && s.left === 4) return line(337, 145, 363, 145) + line(337, 158, 363, 158)
    if (n === 31 || n === 34) {
      const size = n === 31 ? 10 : 12
      return each(size / s.unit, (j) =>
        seg(
          50 + (600 * j * s.unit) / size,
          52,
          (600 * s.unit) / size - 3,
          66,
          s.unit === 1 ? 'none' : mint,
          'none',
          8,
        ),
      )
    }
    return ''
  }
  function connect(n, paper, board) {
    connection = { n, paper, board }
  }
  function refresh(paper) {
    if (active?.paper === paper) active.refresh()
  }
  function leave() {
    active?.dispose()
    active = connection = null
  }
  function mount() {
    const { n, paper, board } = connection
    const root = paper.closest('.language')
    const $ = (selector) => root.querySelector(selector)
    const field = $('.field')
    const svgNS = 'http://www.w3.org/2000/svg'
    const layer = document.createElementNS(svgNS, 'g')
    layer.classList.add('encounter-layer')
    const floating = document.createElementNS(svgNS, 'g')
    field.append(layer, floating)
    const original = field.getAttribute('viewBox')
    const options = $('.lesson-options'),
      menu = $('.view-menu')
    const words = document.createElement('button')
    words.className = 'change-view'
    const onward = document.createElement('button')
    onward.className = 'continue-play'
    onward.innerHTML = chev(true)
    // In the first ten lessons the words follow the hands: play, then say, then write.
    const toWords = n <= 10
    onward.setAttribute('aria-label', toWords ? '말과 그림으로 이어 가기' : following() ? labelNext() : '수업 지도')
    const again = document.createElement('button')
    again.className = 'hear-again'
    again.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-5v16l-5-5H3zM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/></svg>'
    again.setAttribute('aria-label', '다시 듣기')
    again.onclick = () => mathLanguage.hear(touched ? mathLanguage.now() : languageData[n - 1].a)
    $('.lesson-extra').prepend(words)
    $('.classroom').append(onward, again)
    let playing = false,
      touched = 0,
      gesture,
      selected = null,
      lastTouch = -Infinity
    const originalMenu = menu.innerHTML
    const menuDots =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="none"><circle cx="4" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="20" cy="12" r="1.9"/></svg>'
    const resize = () => {
      // Use the available height on narrow devices for compact figures.
      const portrait = paper.clientHeight > paper.clientWidth
      let box = balance.includes(n) ? '0 0 700 404' : original
      if (balances.has(n)) box = '0 -38 700 429'
      if (portrait && [3, 4, 6, 16, 37, 38].includes(n)) box = '135 -8 430 336'
      // Friends stand on the grass, with room below them for the round buttons.
      if (n >= 7 && n <= 10) {
        const ground = Math.max(48, (91 * paper.clientHeight) / (paper.clientWidth || 1))
        box = `0 0 700 ${320 + Math.round(ground)}`
      } else if ([13, 20, 27].includes(n) && paper.clientWidth > paper.clientHeight * 1.9) box = '0 0 700 360'
      field.setAttribute('viewBox', playing ? box : original)
    }
    const awake = () => {
      root.classList.add('awake')
      lastTouch = performance.now()
    }
    const render = () => {
      if (!playing) return
      const s = board.model.s
      const path =
        selected == null ? pathFor(n, board.model, touched) : [rackX(selected, pool(n, s)), 9, s.a > s.b ? 534 : 166, 200]
      const focus = selected != null && !gesture ? rim(path[0], 9, 23) : ''
      layer.innerHTML = decorations(n, s, gesture) + focus + (gesture ? '' : cue(path, n === 2))
      for (const node of field.querySelectorAll('.objects text')) {
        const text = node.textContent
        node.classList.toggle(
          'unspoken',
          /[가-힣]/.test(text) ||
            n === 11 ||
            n === 19 ||
            n === 20 ||
            n === 7 ||
            n === 8 ||
            n === 36 ||
            (balance.includes(n) && n !== 49 && (!touched || !!gesture?.lifted)) ||
            (n === 24 && !touched),
        )
      }
      root.classList.toggle('can-continue', touched > 0)
    }
    function end(cancel = false) {
      if (!gesture) return
      const old = gesture
      gesture = null
      floating.replaceChildren()
      root.classList.remove('holding')
      if (cancel) {
        board.restore(old.before)
        board.draw()
      } else {
        selected = old.select ?? null
        if (JSON.stringify(board.model.s) !== old.before) {
          board.remember(old.before)
          touched++
        }
        // The final gesture state may have been painted during motion.
        if (old.painted !== JSON.stringify(board.model.s)) board.draw(JSON.parse(old.painted))
        else {
          board.sync()
          render()
        }
      }
    }
    function mode(play) {
      end(true)
      playing = play
      selected = null
      root.classList.toggle('exploring', play)
      words.textContent = play ? '말과 그림으로 보기' : '손으로 놀기'
      menu.innerHTML = play ? menuDots : originalMenu
      paper.inert = !play && root.classList.contains('drawing')
      resize()
      if (play) {
        render()
        voice.auto(languageData[n - 1].a)
      } else {
        layer.replaceChildren()
        for (const node of field.querySelectorAll('.unspoken')) node.classList.remove('unspoken')
      }
    }
    function point(e) {
      const m = field.getScreenCTM()
      return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]
    }
    function paint(p, x, y) {
      const snapshot = JSON.stringify(board.model.s)
      if (snapshot !== p.painted) {
        const prev = JSON.parse(p.painted)
        p.painted = snapshot
        board.draw(prev)
      }
      if (p.ghost && (p.moved || p.lifted)) {
        floating.innerHTML = glow(x, y, p.color || mint, 18)
        if (balances.has(n) && y > 68 && y < 330 && Math.abs(x - 350) > 27) {
          const u = middle(side(x))
          floating.innerHTML += `<ellipse cx="${u}" cy="246" rx="134" ry="25" stroke="${mint}" fill="#83e2c815" stroke-width="3" stroke-dasharray="7 8"/>`
        }
      } else if (p.moved && (n === 3 || n === 4 || n === 6)) {
        floating.innerHTML = line(p.x, p.y, x, y, mint, 4)
      }
    }
    function down(e) {
      awake()
      if (n === 2) {
        root.classList.add('holding')
        return
      }
      e.stopImmediatePropagation()
      if (e.button !== 0 || gesture) return
      const [x, y] = point(e)
      if (x < 0 || x > 700 || y < (balances.has(n) ? -38 : 0) || y > (balance.includes(n) ? 404 : 320)) return
      paper.setPointerCapture(e.pointerId)
      const before = JSON.stringify(board.model.s)
      const p = {
        x,
        y,
        field,
        before,
        selected,
        painted: before,
        id: e.pointerId,
        scale: field.getScreenCTM().a,
        clientX: e.clientX,
        clientY: e.clientY,
      }
      gesture = p
      root.classList.add('holding')
      p.action = begin(n, board.model, p)
      paint(p, x, y)
      render()
    }
    function move(e) {
      const p = gesture
      if (!p || p.id !== e.pointerId) return
      const [x, y] = point(e)
      if (!p.moved && Math.hypot(x - p.x, y - p.y) < 9) return
      p.moved = true
      // Some touchscreens coalesce multiple moves into a single event.
      // Visit every crossed cell, but only paint once per event.
      if (continuous.has(n)) {
        const u = p.lastX ?? p.x,
          v = p.lastY ?? p.y
        const steps = Math.min(64, Math.ceil(Math.hypot(x - u, y - v) / 20))
        for (let i = 1; i < steps; i++) p.action.move?.(u + ((x - u) * i) / steps, v + ((y - v) * i) / steps)
        p.lastX = x
        p.lastY = y
      }
      p.action.move?.(x, y)
      paint(p, x, y)
    }
    function up(e) {
      if (n === 2) {
        root.classList.remove('holding')
        if (e.type === 'pointerup') {
          touched++
          awake()
          render()
        }
        return
      }
      if (gesture?.id !== e.pointerId) return
      awake()
      if (e.type !== 'pointerup') {
        end(true)
        return
      }
      move(e)
      const [x, y] = point(e)
      gesture.action.end?.(x, y)
      end()
    }
    const dispatch = (e) => {
      if (!playing) return
      if (e.type === 'pointerdown') down(e)
      else if (e.type === 'pointermove') move(e)
      else up(e)
    }
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'lostpointercapture', 'pointercancel'])
      paper.addEventListener(type, dispatch, true)
    // Keyboard activation on the picture still goes through the shared board.
    paper.addEventListener('click', (e) => {
      if (!playing || e.detail || $('.rewind').disabled) return
      touched++
      awake()
      render()
    })
    const rotate = () => {
      end(true)
      resize()
    }
    window.addEventListener('resize', rotate)
    const rewind = $('.rewind'),
      restore = $('.restore')
    for (const button of [rewind, restore])
      button.addEventListener('click', () => {
        if (!playing) return
        selected = null
        if (rewind.disabled) touched = 0
        render()
        awake()
      })
    onward.onclick = (e) => {
      if (!playing || !touched || gesture || (e.detail && performance.now() - lastTouch < 600)) return
      if (toWords) {
        mode(false)
        mathLanguage.resume()
      } else if (following()) next()
      else openMap()
    }
    words.onclick = () => {
      mode(!playing)
      if (!playing) mathLanguage.say()
      options.close()
    }
    options.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('.language-steps, [data-mode="story"]')) mode(false)
      },
      true,
    )
    $('#advance').addEventListener(
      'click',
      () => {
        if (playing) mode(false)
      },
      true,
    )
    const escape = (e) => {
      if (playing && e.key === 'Escape' && !options.open && !map.open) {
        e.preventDefault()
        menu.click()
      }
    }
    window.addEventListener('keydown', escape)
    active = {
      paper,
      refresh: render,
      dispose() {
        end(true)
        window.removeEventListener('resize', rotate)
        window.removeEventListener('keydown', escape)
      },
    }
    mode(true)
  }
  return { connect, refresh, leave, mount }
})()
