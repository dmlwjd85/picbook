window.jamPen = function ({
  $,
  $$,
  ic,
  btn,
  esc,
  image,
  show,
  closeModal,
  msg,
  paper,
  savePaper,
  snap,
  option,
  saveOption,
  update,
  setMode,
}) {
  const types = {
    ball: '볼펜',
    fine: '가는 펜',
    fountain: '만년필',
    brush: '붓펜',
    pencil: '연필',
    chalk: '분필',
    high: '형광펜',
    marker: '사인펜',
    line: '직선',
    arrow: '화살표',
    box: '사각형',
    oval: '타원',
    select: '영역 선택',
  }
  const widths = {
    ball: 2.4,
    fine: 1.1,
    fountain: 3,
    brush: 6,
    pencil: 2.3,
    chalk: 5,
    high: 16,
    marker: 5,
    line: 2,
    arrow: 2,
    box: 2,
    oval: 2,
  }
  // Smoothing distance in screen px for positions given in whole px (Safari)
  // and with a fraction, and how many ms the line is drawn ahead of the pen.
  const COARSE = 11,
    FINE = 8,
    AHEAD = 9
  const colors = [
    '#204b76',
    '#272532',
    '#755244',
    '#d84355',
    '#e57626',
    '#ffc839',
    '#37a873',
    '#167883',
    '#3285dd',
    '#884ac1',
    '#f583ac',
    '#ffffff',
  ]
  const pref = () =>
    (option().nib ??= {
      type: 'ball',
      color: colors[0],
      width: 2.4,
      pressure: true,
      smooth: 30,
      guard: false,
      eraser: 'whole',
      size: 18,
      slots: [],
    })
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))
  const labels = {
    '쨈 상태':
      '옮김 완료|옮길 곳 정함|급해요|나중에|기다리는 중|답장 필요|확인 필요|끝!|오늘 할 일|이번 주 안에|중요해요|보류|다시 보기|물어보기|연락 완료|전달 완료|서명 받기|복사 · 인쇄|공문 회신|영수증 챙김|가정통신문|준비물|출석부 대조|정산 끝|진행 중|제출 완료|결재 대기|결재 완료|마감 임박|다음 주로|함께 의논|잊지 말기',
    '칭찬 · 응원':
      '최고예요|참 잘했어요|멋져요|고마워요|힘내요|오늘도 수고했어요|반짝반짝|한 뼘 컸어요|잘했어요|생일 축하해요|방학이다|시험 기간|휴업일|입학|현장 체험',
    '업무 라벨':
      '공문|제출|결재|회의|연수|출장|예산|품의|NEIS|학부모|안전|행사|방과후|돌봄|생기부|평가|마감|완료|상담|중요|확인 필요|전화하기|보고|체험학습|학부모 안내',
    '일정 · 행사':
      '현장체험학습|학부모 상담|상담주간|평가|공개수업|운동회|학예회|방학|개학|생일|재량휴업|졸업식|진단평가|수업장학|전입|전출|학급운영비|건강검진|안전교육|수련회|학부모 총회|사진 촬영|교육과정 설명회|학년 협의|시업식|종업식|교내 대회|독서 행사|교직원 연수|방과후 개강|예방접종|학교 축제',
    '수업 · 교시':
      '1교시|2교시|3교시|4교시|5교시|6교시|7교시|국어|수학|사회|과학|영어|음악|미술|체육|도덕|실과|창체|전담',
    '숫자 · 요일': Array.from({ length: 31 }, (_, i) => i + 1).join('|') + '|월|화|수|목|금|토|일',
    '빈 라벨 · 테이프': ' | | | | | ',
    '쨈 병 · 표정': '☺ 좋아|☉ 헉|◡ 쉬는 중|◡ 졸려|☹ 속상해|★ 파이팅|♡ 고마워|✓ 완료',
    '마음 날씨': '☀|☁|☂|☃|☾|♡|★|☻',
    메모지: '메모|꼭!|다음에|확인|아이디어|중요',
    'D-day': 'D-day|D-1|D-2|D-3|D-4|D-5|D-6|D-7|D-10|D-14|D-30|D-100',
  }
  const all = Object.values(labels).flatMap((x) => x.split('|'))
  function tag(i, a = 0) {
    const text = all[i] || ' '
    return `<span class="jtag ${text === ' ' ? 'tape' : ''}" style="--h:${[350, 26, 44, 156, 204, 265][i % 6]};transform:rotate(${a}deg);--fs:${Math.min(36, 86 / text.length)}cqw">${esc(text)}</span>`
  }
  // System emoji as stickers. The id is 'u' and the code points, so a placed
  // sticker does not depend on the order of the drawer's list.
  const emojiId = (ch) => 'u' + Array.from(ch, (c) => c.codePointAt(0).toString(16)).join('_')
  const emojiOk = (id) =>
    /^u[0-9a-f]{2,6}(_[0-9a-f]{2,6}){0,7}$/.test(id) &&
    id
      .slice(1)
      .split('_')
      .every((v) => {
        const n = parseInt(v, 16)
        return n >= 0xa9 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff)
      })
  const emojiOf = (id) =>
    String.fromCodePoint(
      ...id
        .slice(1)
        .split('_')
        .map((v) => parseInt(v, 16)),
    )
  const emoji = (id) => typeof id === 'string' && id[0] === 'u'
  const validSticker = (id) =>
    (Number.isInteger(id) && id >= 0 && id <= 12) ||
    (typeof id === 'string' &&
      ((/^label\d+$/.test(id) && +id.slice(5) < all.length) || emojiOk(id)))
  const decal = (s) =>
    typeof s.id !== 'string'
      ? `<img src="art/t${s.id}.webp" style="transform:rotate(${s.a}deg)" alt="">`
      : emoji(s.id)
        ? `<span class="emo" style="transform:rotate(${s.a}deg)">${esc(emojiOf(s.id))}</span>`
        : tag(+s.id.slice(5), s.a)
  // Width of a new sticker in percent of the page. Notebook pages are wide.
  const size = (id, wide) => (emoji(id) ? (wide ? 5 : 10) : wide ? 11 : 20)
  const thumb = (id) =>
    typeof id !== 'string'
      ? image('t' + id)
      : emoji(id)
        ? `<span class="emo">${esc(emojiOf(id))}</span>`
        : tag(+id.slice(5))
  function used(id) {
    const p = pref()
    p.recent = [id, ...(p.recent || []).filter((v) => v !== id)].slice(0, 16)
    saveOption()
  }
  const stickersOpen = () => !!$('#stickerbox') && !$('#stickerbox').hidden
  // The drawer stays beside the page instead of covering it, so stickers can
  // be taken one after another from any page.
  function stickers(open = !stickersOpen()) {
    let box = $('#stickerbox')
    if (!open) {
      if (box) box.hidden = true
      return
    }
    if (!box) {
      box = document.createElement('aside')
      box.id = 'stickerbox'
      box.setAttribute('aria-label', '스티커 서랍')
      document.body.append(box)
      box.addEventListener('input', (e) => {
        if (e.target.id !== 'findSticker') return
        const q = e.target.value.trim().toLowerCase()
        let any = false
        for (const part of $$('section', box)) {
          let n = 0
          for (const b of $$('button', part)) {
            b.hidden = !!q && !b.title.toLowerCase().includes(q)
            if (!b.hidden) n++
          }
          part.hidden = !n
          any ||= !!n
        }
        $('.nothing', box).hidden = any
      })
      box.addEventListener('click', (e) => {
        const tab = e.target.closest('nav [data-pack]')
        if (!tab) return
        const part = $(`section[data-pack="${tab.dataset.pack}"]`, box)
        if (part) part.parentElement.scrollTop = part.offsetTop
      })
    }
    const packs = [],
      recent = (pref().recent || []).filter(validSticker)
    if (recent.length)
      packs.push([
        'recent',
        '최근',
        'stickgrid',
        recent.map((id) => btn('dec-' + id, thumb(id), '', '최근에 쓴 스티커')).join(''),
      ])
    packs.push([
      'jam',
      '쨈 그림',
      'stickgrid art',
      [5, 6, 7, 8, 9, 10, 11, 12, 0, 1, 2, 3, 4]
        .map((n) => btn('dec-' + n, image('t' + n), '', '쨈 그림 ' + (n + 1)))
        .join(''),
    ])
    ;(window.jamEmoji || []).forEach(([name, list], j) =>
      packs.push([
        'e' + j,
        name,
        'stickgrid',
        list
          .split('|')
          .map((t) => {
            const cut = t.indexOf(' '),
              ch = t.slice(0, cut)
            return btn('dec-' + emojiId(ch), `<span class="emo">${ch}</span>`, '', t.slice(cut + 1))
          })
          .join(''),
      ]),
    )
    let i = 0
    Object.entries(labels).forEach(([name, list], j) =>
      packs.push([
        'l' + j,
        name,
        'labelgrid',
        list
          .split('|')
          .map((t) => btn('dec-label' + i, tag(i++), '', t.trim() || '테이프'))
          .join(''),
      ]),
    )
    box.innerHTML = `<div class="between"><h2>스티커</h2><input type="search" id="findSticker" placeholder="이름으로 찾기" aria-label="스티커 찾기" autocomplete="off">${btn('pen:shut', ic('close'), 'icon', '스티커 서랍 닫기')}</div>
 <nav class="packs" aria-label="스티커 묶음">${packs.map(([k, name]) => `<button type="button" data-pack="${k}">${name}</button>`).join('')}</nav>
 <div class="packbody">${packs.map(([k, name, cls, html]) => `<section data-pack="${k}"><h3>${name}</h3><div class="${cls}">${html}</div></section>`).join('')}<p class="nothing" hidden>찾는 스티커가 없어요.</p></div>
 <p class="stickhelp">고른 다음 붙일 자리를 눌러요. 붙인 스티커는 글쓰기(T)에서 끌어 옮겨요.</p>`
    box.hidden = false
  }
  let active,
    ctx,
    cn,
    w,
    h,
    raf = 0,
    guard = 0,
    marquee,
    clips,
    clipOrigin
  const kinds = new Set([...Object.keys(types), 'rub'])
  const shape = (t) => ['line', 'arrow', 'box', 'oval', 'select'].includes(t)
  const valid = (s) =>
    (s.base == null || (Number.isFinite(s.base) && s.base >= 1 && s.base <= 10000)) &&
    (!s.anchor ||
      (Array.isArray(s.anchor) &&
        s.anchor.length === 5 &&
        ['words', 'photo'].includes(s.anchor[0]) &&
        s.anchor.slice(1).every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
        s.anchor[3] > 0.001 &&
        s.anchor[4] > 0.001)) &&
    /^#[a-f0-9]{6}$/i.test(s.c) &&
    (!s.k || kinds.has(s.k))
  const button = (id, t, on, title = '') => btn('pen:' + id, t, on ? 'selected' : '', title)
  function controls(mode) {
    const p = pref(),
      eraser = mode === 'eraser'
    show(
      eraser ? '지우개' : '나의 필통',
      eraser
        ? `<div class="nibs">${button('whole', '획 전체', p.eraser === 'whole')}${button('rub', '닿는 부분만', p.eraser === 'rub')}</div>`
        : `<div class="nibs">${Object.entries(types)
            .map(([k, n]) => button('kind:' + k, n, p.type === k))
            .join('')}</div>
 <canvas id="sampleInk" width="780" height="96" aria-label="펜 미리보기"></canvas>
 <div class="inks">${colors.map((c, i) => button('color:' + i, `<i style="background:${c}"></i>`, p.color === c, ['남색', '먹색', '갈색', '빨강', '주황', '노랑', '연두', '청록', '파랑', '보라', '분홍', '하양'][i])).join('')}<input type="color" id="customInk" value="${p.color}" aria-label="직접 고른 색"></div>`,
      'pens',
    )
    const body = $('#popup')
    const range = (k, title, a, b, d) =>
      `<label class="inkrange">${title}<input type="range" min="${a}" max="${b}" step="${d}" value="${p[k]}" data-val="${k}"><output>${p[k]}</output></label>`
    body.insertAdjacentHTML(
      'beforeend',
      (eraser
        ? range('size', '크기', 4, 65, 1)
        : range('width', '굵기', 0.5, 32, 0.1) + range('smooth', '떨림 보정', 0, 85, 1)) +
        `<div class="flags"><label><input type="checkbox" data-val="pressure" ${p.pressure ? 'checked' : ''}> 필압 반영</label><label><input type="checkbox" data-val="guard" ${p.guard ? 'checked' : ''}> 펜만 필기 · 손가락은 이동</label></div>
 <div class="nibs">${eraser ? button('wipe', '필기만 모두 지우기') : p.slots.map((s, i) => button('slot:' + i, `<b style="color:${s.color}">●</b> ${types[s.type]} ${s.width}`)).join('') + button('pin', '＋ 자주 쓰는 펜') + (clips ? button('paste', '복사한 획 붙이기') : '')}</div>
 <details class="howto"><summary>펜 쓰는 법</summary><ul><li>글쓰기(T)에서 펜을 <b>톡</b> 대면 그 칸을 누른 것이고, <b>끌면</b> 바로 손글씨가 돼요.</li><li>손글씨를 쓰는 중에 찍는 짧은 점은 글씨로 남아요.</li><li>펜 단추를 고르면 닿는 대로 모두 글씨예요. 펜이나 지우개 단추를 한 번 더 누르면 이 창이 열려요.</li><li>펜을 한 번 쓰면 손바닥과 손가락은 글씨를 쓰지 않고 쪽만 옮겨요. 위의 ‘펜만 필기’를 끄면 손가락으로도 쓸 수 있어요.</li><li>두 손가락으로 쪽을 옮기고, 벌리면 커져요. 도구 막대의 −, ＋ 단추도 같아요.</li></ul></details>
 <div class="bottomActions">${btn('pen:ok', eraser ? '지우기 시작' : p.type === 'select' ? '둘러서 선택하기' : '필기 시작', 'primary')}</div>`,
    )
    body.querySelectorAll('[data-val],#customInk').forEach((el) => {
      el.oninput = () => {
        p[el.dataset.val || 'color'] =
          el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : +el.value
        if (el.type === 'range') el.nextElementSibling.value = el.value
        preview()
        indicate(mode)
      }
      el.onchange = saveOption
    })
    preview()
  }
  function preview() {
    const c = $('#sampleInk')
    if (!c) return
    const g = c.getContext('2d'),
      p = pref()
    g.clearRect(0, 0, c.width, c.height)
    const pts = Array.from({ length: 100 }, (_, i) => [
      0.06 + i * 0.0088,
      0.5 + 0.27 * Math.sin(i * 0.145),
      0.2 + 0.8 * Math.sin(i * 0.032),
    ])
    paint(g, { v: 2, k: p.type, c: p.color, w: p.width, p: pts }, 780, 96)
  }
  function indicate(mode) {
    const p = pref(),
      b = $('[data-go="tool-ink"]')
    if (b) {
      b.style.color = p.color === '#ffffff' ? '#999' : p.color
      b.title = types[p.type] + ' ' + p.width + ' · 한 번 더 누르면 필통'
    }
    $('#page')?.classList.toggle('fingerPan', p.guard && mode !== 'smile')
  }
  // Desktop test browsers cannot show what a real tablet does. Keep a few
  // numbers from this visit so they can be read from 설정 › 필기 점검.
  const stat = {
    strokes: 0,
    cut: 0,
    lost: 0,
    back: 0,
    paint: 0,
    slow: 0,
    draws: 0,
    raw: 0,
    kept: 0,
    by: {},
  }
  function report() {
    const yes = (v) => (v ? '예' : '아니요')
    const rows = [
      ['기기', navigator.userAgent],
      ['화면 배율', String(devicePixelRatio || 1)],
    ]
    if (cn?.width && ctx) {
      const a = ctx.getContextAttributes?.() || {}
      let clear = false
      try {
        clear = [
          [0, 0],
          [cn.width - 1, 0],
          [0, cn.height - 1],
          [cn.width - 1, cn.height - 1],
        ].some(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] < 255)
      } catch {
        /* Reading can fail after the graphics context is lost. */
      }
      rows.push(
        [
          '필기판',
          `${cn.width}×${cn.height} (쪽 크기 ${w}×${h} · 확대 ${Math.round(box().z * 100)}%${seen ? ' · 보이는 부분만 그림' : ''})`,
        ],
        ['빈 곳이 투명한가', clear ? '예' : '아니요 · 검은 화면 가능성'],
        [
          '투명 · 지연 줄이기 · 읽기 우선',
          [a.alpha, a.desynchronized, a.willReadFrequently].map(yes).join(' · '),
        ],
      )
    } else rows.push(['필기판', '아직 열지 않았어요. 필기할 쪽을 연 다음 다시 눌러 주세요.'])
    // How much this page's handwriting weighs, to judge storage on a real pen.
    const ink = paper()?.pen || [],
      dots = ink.reduce((n, v) => n + v.p.length, 0)
    if (ink.length)
      rows.push([
        '이 쪽의 필기',
        `${ink.length}획 · 점 ${dots}개 · 획마다 평균 ${Math.round(dots / ink.length)}점 · 약 ${Math.round(JSON.stringify(ink).length / 1024)}KB`,
      ])
    const names = { pen: '펜', touch: '손가락', mouse: '마우스' }
    for (const [type, v] of Object.entries(stat.by))
      rows.push([
        names[type] || type,
        `${v.strokes}획 · 1초에 ${v.ms > 0 ? Math.round((v.samples * 1000) / v.ms) : 0}번 입력 · 가장 긴 끊김 ${Math.round(v.gap)}ms · 필압 ${yes(v.force)} · 기울기 ${yes(v.tilt)}`,
      ])
    rows.push(
      ['쓴 획', `${stat.strokes}획 중 도중에 끊긴 획 ${stat.cut}`],
      [
        '그리는 시간',
        stat.draws
          ? `평균 ${(stat.paint / stat.draws).toFixed(2)}ms · 가장 길 때 ${stat.slow.toFixed(1)}ms`
          : '아직 쓴 획이 없어요',
      ],
      [
        '펜 위치',
        Object.entries(coarse)
          .map(
            ([k, v]) => (names[k] || k) + ' ' + (v ? '1픽셀 단위 → 곡선으로 다듬음' : '소수점까지'),
          )
          .join(' · ') || '아직 몰라요',
      ],
      ['저장한 점', stat.raw ? `${stat.raw}개 중 ${stat.kept}개` : '아직 쓴 획이 없어요'],
      ['필기판 꺼짐 · 되살아남', `${stat.lost} · ${stat.back}`],
      [
        '묶음 입력 · 예측 입력',
        ['getCoalescedEvents', 'getPredictedEvents']
          .map((k) => yes(typeof PointerEvent !== 'undefined' && k in PointerEvent.prototype))
          .join(' · '),
      ],
    )
    return rows.map(([k, v]) => k + ': ' + v).join('\n')
  }
  function action(cmd) {
    const [, id, val] = cmd.split(':'),
      p = pref()
    if (id === 'check') {
      show(
        '필기 점검',
        `<p>펜으로 몇 글자 쓴 다음 이 창을 열면 이 기기의 필기 상태가 보여요. 문제가 있을 때 아래 내용을 복사해 알려 주세요. 쓴 내용은 들어가지 않아요.</p><pre id="penReport" style="white-space:pre-wrap;word-break:break-all;user-select:text;font-size:13px;line-height:1.6;text-align:left">${esc(report())}</pre><div class="bottomActions">${btn('pen:copy', '복사', 'primary')}</div>`,
      )
      return
    }
    if (id === 'copy') {
      const text = $('#penReport')?.textContent || report()
      Promise.resolve(navigator.clipboard?.writeText(text)).then(
        () => msg(navigator.clipboard ? '복사했어요.' : '길게 눌러 직접 복사해 주세요.'),
        () => msg('길게 눌러 직접 복사해 주세요.'),
      )
      return
    }
    if (id === 'ok') {
      saveOption()
      closeModal()
      update()
      return
    }
    if (id === 'shut') {
      stickers(false)
      update()
      return
    }
    if (id === 'wipe') {
      show(
        '이 쪽의 필기를 지울까요?',
        `<p>타이핑과 스티커는 남아요. 되돌릴 수 있어요.</p>${btn('pen:clear', '필기 지우기', 'danger')}`,
      )
      return
    }
    if (id === 'clear') {
      snap()
      paper().pen = []
      closeModal()
      redraw()
      update()
      savePaper()
      return
    }
    if (id === 'rub' || id === 'whole') {
      p.eraser = id
      saveOption()
      controls('eraser')
      return
    }
    if (id === 'kind') {
      if (p.type === 'high' && val !== 'high') p.color = p.previous || colors[0]
      if (val === 'high' && p.type !== 'high') {
        p.previous = p.color
        p.color = '#ffcf28'
      }
      p.type = val
      p.width = widths[val] || 2
    }
    if (id === 'color') p.color = colors[+val]
    if (id === 'pin') {
      p.slots.unshift({ type: p.type, width: p.width, color: p.color })
      p.slots = p.slots.slice(0, 4)
    }
    if (id === 'slot') Object.assign(p, p.slots[+val])
    if (id === 'paste' && clips) {
      closeModal()
      place(0.5, 0.5)
      return
    }
    if (id === 'copy' || id === 'cut' || id === 'remove') {
      if (!marquee) return
      const { set, mx, my } = marquee
      if (id !== 'remove') {
        clips = [...set].map((s) => ({ ...project(s), anchor: undefined }))
        clipOrigin = [mx, my]
        msg('옮길 곳을 톡 누르세요. 다른 쪽에서는 필통의 붙이기를 누르세요.')
        waiting = true
      }
      if (id !== 'copy') {
        snap()
        paper().pen = paper().pen.filter((s) => !set.has(s))
        redraw()
        savePaper()
        update()
      }
      unselect(false)
      return
    }
    if (id === 'cancel') {
      unselect()
      return
    }
    saveOption()
    indicate('ink')
    controls('ink')
  }
  // Stored pages use fractions of sheet width and height. Never rewrite legacy strokes on resize.
  const straight = (k) => k === 'rub'
  // How wide the nib is at one point, as a share of the chosen width.
  function nib(k, f, lean, dx, dy) {
    if (k === 'ball') return 0.72 + f * 0.56
    if (k === 'brush') return 0.14 + 1.6 * f
    if (k === 'fountain') return (0.6 + f) * (0.45 + Math.abs(dx + dy) * 0.56)
    if (k === 'pencil' || k === 'chalk') return 0.65 + f * 0.6 + lean * 1.6
    return 1
  }
  // Graphite and chalk are a grain in the paper, so that writing slowly or
  // on a tablet with a faster sensor does not make the same line darker.
  const grains = new Map()
  function grain(g, k, c, level) {
    const name = k + c + level
    let tile = grains.get(name)
    if (!tile) {
      const n = 96,
        size = k === 'chalk' ? 4 : 3
      const at = (x, y, r) => {
        const v = Math.sin((x % (n / r)) * 127.1 + (y % (n / r)) * 311.7 + r * 17) * 43758.5453
        return v - Math.floor(v)
      }
      // Soft spots of the paper, a few px wide, with a fine speckle on top.
      const spot = (x, y, r) => {
        const X = (x / r) | 0,
          Y = (y / r) | 0,
          a = (x % r) / r,
          b = (y % r) / r
        return (
          (at(X, Y, r) * (1 - a) + at(X + 1, Y, r) * a) * (1 - b) +
          (at(X, Y + 1, r) * (1 - a) + at(X + 1, Y + 1, r) * a) * b
        )
      }
      tile = document.createElement('canvas')
      tile.width = tile.height = n
      const t = tile.getContext('2d'),
        data = t.createImageData(n, n),
        rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
      for (let i = 0; i < n * n; i++) {
        const x = i % n,
          y = (i / n) | 0,
          v = spot(x, y, size) * 0.62 + at(x, y, 1) * 0.38
        data.data.set(rgb, i * 4)
        data.data[i * 4 + 3] =
          k === 'chalk'
            ? 70 + 185 * clamp((v - 0.2 + level * 0.06) * 2.2)
            : 104 + 122 * clamp((v - 0.2 + level * 0.12) * 1.7)
      }
      t.putImageData(data, 0, 0)
      if (grains.size > 40) grains.clear()
      grains.set(name, tile)
    }
    const fill = g.createPattern(tile, 'repeat')
    fill?.setTransform?.(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]))
    return fill || c
  }
  // Draws points `from`..`to` of a stroke as one smooth line. x and y are page
  // px, n is how many points there are. The curve passes through every point
  // and its bends reach no further than the nearer neighbour allows, so a
  // sharp Korean corner stays sharp instead of swinging past its end.
  function trail(g, k, c, width, x, y, f, lean, n, from, to, dense) {
    // Lines were once drawn piece over piece, which thickened their soft edge a
    // little. Add that much, so that pages from before look the same.
    const bleed = k === 'ball' || k === 'fountain' || k === 'brush' ? 0.18 / dense : 0,
      slack = Math.max(0.1, width * 0.045),
      rough = k === 'pencil' || k === 'chalk',
      flat = straight(k)
    let X = x[from],
      Y = y[from],
      lw = 0,
      shade = -1,
      open = false
    const line = (u, v, W, tone) => {
      if (!open || Math.abs(W - lw) > slack || tone !== shade) {
        if (open) g.stroke()
        if (tone !== shade) g.strokeStyle = grain(g, k, c, (shade = tone))
        g.beginPath()
        g.moveTo(X, Y)
        g.lineWidth = lw = W
        open = true
      }
      g.lineTo(u, v)
      X = u
      Y = v
    }
    // Direction of the line at point j, and the length to each neighbour.
    const heading = (j) => {
      const la = j ? Math.hypot(x[j] - x[j - 1], y[j] - y[j - 1]) : 0,
        lb = j < n - 1 ? Math.hypot(x[j + 1] - x[j], y[j + 1] - y[j]) : 0
      const ax = la ? (x[j] - x[j - 1]) / la : 0,
        ay = la ? (y[j] - y[j - 1]) / la : 0,
        bx = lb ? (x[j + 1] - x[j]) / lb : ax,
        by = lb ? (y[j + 1] - y[j]) / lb : ay
      if (!la) return { la: lb, lb, tx: bx, ty: by, corner: false }
      let tx = ax * lb + bx * la,
        ty = ay * lb + by * la
      const l = Math.hypot(tx, ty)
      if (!lb || !l) return { la, lb: lb || la, tx: ax, ty: ay, corner: !!lb }
      return { la, lb, tx: tx / l, ty: ty / l, corner: ax * bx + ay * by < 0.3 }
    }
    const tone = (j) => (rough ? Math.round(clamp(f[j] * 3.2 - 0.3, 0, 2)) : -1)
    let was = heading(from),
      W = width * nib(k, f[from], lean[from], was.tx, was.ty) + bleed
    for (let j = from + 1; j <= to; j++) {
      const now = heading(j),
        U = x[j - 1],
        V = y[j - 1],
        L = now.la,
        next = width * nib(k, f[j], lean[j], now.tx, now.ty) + bleed
      if (!L) continue
      const dx = (x[j] - U) / L,
        dy = (y[j] - V) / L
      const [p, q] = was.corner || j === 1 ? [dx, dy] : [was.tx, was.ty],
        [r, s] = now.corner || j === n - 1 ? [dx, dy] : [now.tx, now.ty]
      const bend = Math.abs(p * dy - q * dx) + Math.abs(r * dy - s * dx)
      const steps = clamp(
        Math.ceil(
          Math.max(
            flat || bend < 0.04 || L * dense < 2.5 ? 1 : (L * dense) / 3,
            Math.abs(next - W) / slack,
          ),
        ),
        1,
        24,
      )
      if (steps === 1) line(x[j], y[j], next, tone(j))
      else {
        const h = Math.min(L, 2 * was.la) / 3,
          i = Math.min(L, 2 * now.lb) / 3,
          a = U + p * h,
          b = V + q * h,
          e = x[j] - r * i,
          d = y[j] - s * i
        for (let m = 1; m <= steps; m++) {
          const t = m / steps,
            z = 1 - t,
            k0 = z * z * z,
            k1 = 3 * z * z * t,
            k2 = 3 * z * t * t,
            k3 = t * t * t
          line(
            flat ? U + (x[j] - U) * t : k0 * U + k1 * a + k2 * e + k3 * x[j],
            flat ? V + (y[j] - V) * t : k0 * V + k1 * b + k2 * d + k3 * y[j],
            W + (next - W) * t,
            tone(j),
          )
        }
      }
      was = now
      W = next
    }
    if (open) g.stroke()
  }
  function dot(g, k, c, width, x, y, f, lean) {
    if (k === 'pencil' || k === 'chalk') g.fillStyle = grain(g, k, c, 1)
    g.beginPath()
    g.arc(x, y, (width * nib(k, f, lean, 0.7, 0.7)) / 2, 0, Math.PI * 2)
    g.fill()
  }
  function dip(g, k, c) {
    g.lineCap = k === 'high' || k === 'marker' ? 'square' : 'round'
    g.lineJoin = 'round'
    g.strokeStyle = g.fillStyle = c
  }
  let room = 0,
    PX,
    PY,
    PF,
    PL
  function paint(g, s, W, H, begin = 0, dense = 2) {
    const { p, c, k = 'ball' } = s
    if (!p.length) return
    const width = Math.max(0.4, (s.w * W) / (s.base || 500))
    g.save()
    dip(g, k, c)
    g.lineWidth = width
    if (k === 'rub') g.globalCompositeOperation = 'destination-out'
    if (shape(k)) figure(g, k, width, p, W, H)
    else if (!s.v && p.length > 1 && (k === 'pencil' || k === 'chalk'))
      oldGrain(g, k, width, p, W, H, begin)
    else {
      if (k === 'high') g.globalAlpha = 0.36
      const n = p.length
      if (n > room) {
        room = Math.max(n, 2 * room, 512)
        ;[PX, PY, PF, PL] = Array.from({ length: 4 }, () => new Float64Array(room))
      }
      for (let i = 0; i < n; i++) {
        PX[i] = p[i][0] * W
        PY[i] = p[i][1] * H
        PF[i] = p[i][2] ?? 0.5
        PL[i] = p[i][3] || 0
      }
      if (n === 1) dot(g, k, c, width, PX[0], PY[0], PF[0], PL[0])
      else trail(g, k, c, width, PX, PY, PF, PL, n, Math.max(0, begin - 1), n - 1, dense)
    }
    g.restore()
  }
  function figure(g, k, width, p, W, H) {
    const [x, y] = [p[0][0] * W, p[0][1] * H],
      a = p.at(-1)[0] * W,
      b = p.at(-1)[1] * H
    g.beginPath()
    if (k === 'select') {
      g.setLineDash([6, 5])
      g.strokeStyle = '#3986bc'
      g.lineWidth = 2
    }
    if (k === 'box' || k === 'select') g.rect(x, y, a - x, b - y)
    else if (k === 'oval')
      g.ellipse(
        (x + a) / 2,
        (y + b) / 2,
        Math.abs(x - a) / 2,
        Math.abs(y - b) / 2,
        0,
        0,
        Math.PI * 2,
      )
    else {
      g.moveTo(x, y)
      g.lineTo(a, b)
      if (k === 'arrow') {
        let r = Math.atan2(y - b, x - a)
        for (let sign of [-1, 1]) {
          g.moveTo(a, b)
          g.lineTo(
            a + Math.cos(r + sign * 0.5) * (10 + width * 2),
            b + Math.sin(r + sign * 0.5) * (10 + width * 2),
          )
        }
      }
    }
    g.stroke()
  }
  // Pencil and chalk strokes from before keep the texture they were written with.
  function oldGrain(g, k, width, p, W, H, begin) {
    for (let i = Math.max(1, begin); i < p.length; i++) {
      const v = p[i],
        u = p[i - 1],
        X = v[0] * W,
        Y = v[1] * H,
        U = u[0] * W,
        V = u[1] * H
      g.lineWidth = width * nib(k, v[2] ?? 0.5, v[3] || 0)
      g.beginPath()
      g.moveTo(U, V)
      const n = k === 'chalk' ? 7 : 4
      g.globalAlpha = 0.15 + (v[2] || 0.5) * 0.26
      g.lineTo(X, Y)
      g.stroke()
      g.globalAlpha = 0.39
      g.lineWidth = Math.max(0.45, (width / n) * 0.52)
      for (let j = 0; j < n; j++) {
        const offset = (j / n - 0.42) * width,
          noise = Math.sin(i * 37 + j * 11) * width * 0.17
        g.beginPath()
        g.moveTo(U + offset, V - offset)
        g.lineTo(X + offset + noise, Y - offset + noise)
        g.stroke()
      }
    }
  }

  // ── From pen positions to a line ─────────────────────────────────────────
  // Safari reports the pen in whole px, so a small round letter arrives as a
  // staircase. Each point is moved onto the curve that fits its surroundings
  // best. A point can only be judged once the pen has gone a little past it:
  // until then it is provisional, and the end of the line is drawn anew.
  //
  // raw: { x, y, f, lean, a } with a = distance travelled, in page px.
  function steady(raw, i, reach, loose) {
    const at = raw[i].a,
      end = raw.at(-1).a
    let r = reach
    for (let turn = 0; ; turn++) {
      const m = clamp(Math.min(at, end - at) / r),
        R = r * (0.5 + 0.5 * m)
      let s0 = 0,
        s1 = 0,
        s2 = 0,
        s3 = 0,
        s4 = 0,
        x0 = 0,
        x1 = 0,
        x2 = 0,
        y0 = 0,
        y1 = 0,
        y2 = 0,
        f = 0,
        lean = 0,
        n = 0
      const add = (q) => {
        const d = (q.a - at) / R
        if (d <= -1 || d >= 1) return false
        const e = 1 - d * d,
          g = e * e,
          X = q.x - raw[i].x,
          Y = q.y - raw[i].y
        s0 += g
        s1 += g * d
        s2 += g * d * d
        s3 += g * d * d * d
        s4 += g * d * d * d * d
        x0 += g * X
        x1 += g * d * X
        x2 += g * d * d * X
        y0 += g * Y
        y1 += g * d * Y
        y2 += g * d * d * Y
        f += g * q.f
        lean += g * q.lean
        n++
        return true
      }
      let lo = i,
        hi = i
      while (lo >= 0 && add(raw[lo])) lo--
      while (++hi < raw.length && add(raw[hi]));
      if (n < 3) return { x: raw[i].x, y: raw[i].y, f: f / s0, lean: lean / s0 }
      // Weighted fit of x and y to c0 + c1·d + c2·d². Near an end of the
      // stroke there is no far side to hold the bend, so it is held back.
      const S4 = s4 * (1.02 + 3 * (1 - m) * (1 - m)) + 1e-6,
        S2 = s2 + 1e-6
      const D = s0 * (S2 * S4 - s3 * s3) - s1 * (s1 * S4 - s3 * s2) + s2 * (s1 * s3 - S2 * s2)
      const solve = (b0, b1, b2) => [
        (b0 * (S2 * S4 - s3 * s3) - s1 * (b1 * S4 - s3 * b2) + s2 * (b1 * s3 - S2 * b2)) / D,
        (s0 * (b1 * S4 - s3 * b2) - b0 * (s1 * S4 - s3 * s2) + s2 * (s1 * b2 - b1 * s2)) / D,
        (s0 * (S2 * b2 - b1 * s3) - s1 * (s1 * b2 - b1 * s2) + b0 * (s1 * s3 - S2 * s2)) / D,
      ]
      const [a0, a1, a2] = solve(x0, x1, x2),
        [b0, b1, b2] = solve(y0, y1, y2)
      // A fit that misses its own points has run across a corner. Look closer.
      if (turn < 3) {
        let miss = 0
        for (let j = lo + 1; j < hi; j++) {
          const d = (raw[j].a - at) / R,
            e = (1 - d * d) ** 2
          miss +=
            e *
            ((raw[j].x - raw[i].x - a0 - a1 * d - a2 * d * d) ** 2 +
              (raw[j].y - raw[i].y - b0 - b1 * d - b2 * d * d) ** 2)
        }
        if (Math.sqrt(miss / s0) > loose) {
          r *= 0.62
          continue
        }
      }
      return { x: raw[i].x + a0, y: raw[i].y + b0, f: f / s0, lean: lean / s0 }
    }
  }
  // Which points a finished stroke needs to be drawn the same again.
  function thin(q, near, press) {
    const n = q.x.length,
      keep = new Uint8Array(n),
      todo = [[0, n - 1]]
    keep[0] = keep[n - 1] = 1
    while (todo.length) {
      const [a, b] = todo.pop()
      if (b - a < 2) continue
      const dx = q.x[b] - q.x[a],
        dy = q.y[b] - q.y[a],
        l2 = dx * dx + dy * dy
      let worst = Math.sqrt(l2) > 9 ? 1 : 0,
        at = (a + b) >> 1
      for (let i = a + 1; i < b; i++) {
        const t = l2 ? clamp(((q.x[i] - q.x[a]) * dx + (q.y[i] - q.y[a]) * dy) / l2) : 0
        const off = Math.max(
          Math.hypot(q.x[i] - q.x[a] - t * dx, q.y[i] - q.y[a] - t * dy) / near,
          Math.abs(q.f[i] - q.f[a] - t * (q.f[b] - q.f[a])) / press,
        )
        if (off > worst) {
          worst = off
          at = i
        }
      }
      if (worst < 1) continue
      keep[at] = 1
      todo.push([a, at], [at, b])
    }
    const out = []
    for (let i = 0; i < n; i++) if (keep[i]) out.push(i)
    return out
  }
  // Keep the ink transparent in the normal compositor. Desynchronized front
  // buffers can turn the whole layer black on mobile GPUs and embedded browsers.
  const contextOptions = { alpha: true, desynchronized: false, willReadFrequently: true }
  const release = (canvas) => {
    if (canvas) canvas.width = canvas.height = 0
  }
  // The daily page has a different photo/notes split in portrait. Store its
  // source frame so annotations on the note stay on the note on a wider PC.
  let frames = {},
    reach = {},
    projected = new WeakMap()
  // Where the writing area of the page is on screen, and how much the page is
  // magnified. The canvas is laid over this box, or over the part of it on screen.
  function box() {
    const host = (cn?.isConnected ? cn : $('#draw'))?.parentElement
    if (!host) return { left: 0, top: 0, width: 1, height: 1, z: 1 }
    const r = host.getBoundingClientRect(),
      z = host.offsetWidth ? r.width / host.offsetWidth : 1
    return {
      left: r.left + host.clientLeft * z,
      top: r.top + host.clientTop * z,
      width: host.clientWidth * z,
      height: host.clientHeight * z,
      z,
    }
  }
  function measure(page) {
    frames = {}
    reach = {}
    projected = new WeakMap()
    if (!page.width || !page.height || !$('#words')) return
    // The note once ended above a stamp box. Strokes stay tied to that
    // shorter frame, so handwriting from before keeps its place and its
    // proportions now that the note runs to the foot of the page.
    const was = ($('#page .was')?.offsetHeight || 0) * page.z
    for (const [name, selector, cut] of [
      ['words', '#words', was],
      ['photo', '#page .photo', 0],
    ]) {
      const box = $(selector)?.getBoundingClientRect()
      if (!box?.width || !box.height) continue
      const area = (tall) => [
        clamp((box.left - page.left) / page.width),
        clamp((box.top - page.top) / page.height),
        clamp(box.width / page.width),
        clamp(tall / page.height),
      ]
      reach[name] = area(box.height)
      frames[name] = area(Math.max(box.height - cut, box.height * 0.2))
    }
  }
  function anchorFor(x, y) {
    for (const [name, [a, b, u, v]] of Object.entries(reach))
      if (x >= a && x <= a + u && y >= b && y <= b + v) return [name, ...frames[name]]
  }
  function project(s) {
    if (!s.anchor || !frames[s.anchor[0]]) return s
    if (projected.has(s)) return projected.get(s)
    const [name, x, y, u, v] = s.anchor
    const [a, b, c, d] = frames[name]
    if (x === a && y === b && c === u && d === v) return s
    const value = {
      ...s,
      p: s.p.map(([px, py, ...rest]) => [
        clamp(a + ((px - x) * c) / u),
        clamp(b + ((py - y) * d) / v),
        ...rest,
      ]),
    }
    projected.set(s, value)
    return value
  }
  const observed = new WeakSet()
  function recover(canvas) {
    if (observed.has(canvas)) return
    observed.add(canvas)
    canvas.addEventListener('contextlost', () => {
      stat.lost++
      canvas.style.visibility = 'hidden'
    })
    canvas.addEventListener('contextrestored', () => {
      stat.back++
      if (canvas !== cn || !canvas.isConnected) return
      redraw()
      if (active?.q) {
        active.drawn = 0
        flush()
      } else if (active && !active.ghost && active.s.k !== 'whole') {
        paint(ctx, active.s, w, h)
        active.drawn = active.s.p.length
      }
      canvas.style.visibility = ''
    })
  }
  const bounds = new WeakMap()
  function extent(s) {
    let area = bounds.get(s)
    if (!area) {
      area = [1, 1, 0, 0]
      for (const [a, b] of s.p) {
        area[0] = Math.min(a, area[0])
        area[1] = Math.min(b, area[1])
        area[2] = Math.max(a, area[2])
        area[3] = Math.max(b, area[3])
      }
      bounds.set(s, area)
    }
    return area
  }
  // The part of a magnified page that the canvas holds, in page px: x, y,
  // width, height. Null while the canvas covers the whole page.
  let seen = null
  function onScreen(page) {
    const port = (cn.closest('.scrollPaper') || $('#book'))?.getBoundingClientRect()
    if (!port) return null
    const z = page.z,
      edge = 64 / z
    // The size follows the frame, not the scroll position, so that moving
    // around the page never allocates a new canvas.
    const u = Math.min(w, Math.ceil(Math.min(port.width, innerWidth) / z + 2 * edge)),
      v = Math.min(h, Math.ceil(Math.min(port.height, innerHeight) / z + 2 * edge))
    return [
      clamp(Math.floor((Math.max(port.left, 0) - page.left) / z - edge), 0, w - u),
      clamp(Math.floor((Math.max(port.top, 0) - page.top) / z - edge), 0, h - v),
      u,
      v,
    ]
  }
  function inSight(s) {
    const [l, t, r, b] = extent(s),
      m = (s.w * w) / (s.base || 500) + 18
    return (
      r * w + m >= seen[0] &&
      l * w - m <= seen[0] + seen[2] &&
      b * h + m >= seen[1] &&
      t * h - m <= seen[1] + seen[3]
    )
  }
  function redraw() {
    const next = $('#draw')
    if (cn && cn !== next) release(cn)
    cn = next
    if (!cn) return
    const host = cn.parentElement
    w = host.clientWidth
    h = host.clientHeight
    if (!w || !h) return
    const page = box()
    // Only resize when dimensions change. Repeated allocations while erasing
    // can exhaust WebKit's total canvas budget before garbage collection.
    const want = Math.min(2.25, Math.max(1.5, devicePixelRatio || 1)) * page.z
    const fit = (a, b) => Math.min(want, Math.sqrt(4000000 / (a * b)), 4096 / Math.max(a, b))
    let ratio = fit(w, h)
    seen = null
    if (page.z > 1.01 && ratio < want * 0.92) {
      // The whole magnified page would be soft. Hold only what is on screen.
      seen = onScreen(page)
      if (seen) ratio = fit(seen[2], seen[3])
    }
    const [x, y, u, v] = seen || [0, 0, w, h]
    const W = Math.max(1, Math.floor(u * ratio)),
      H = Math.max(1, Math.floor(v * ratio))
    Object.assign(
      cn.style,
      seen
        ? { left: x + 'px', top: y + 'px', width: u + 'px', height: v + 'px' }
        : { left: '', top: '', width: '', height: '' },
    )
    measure(page)
    if (cn.width !== W || cn.height !== H) {
      cn.width = 1
      cn.height = H
      cn.width = W
    }
    ctx = cn.getContext('2d', contextOptions)
    recover(cn)
    if (!ctx || ctx.isContextLost?.()) return
    ctx.setTransform(W / u, 0, 0, H / v, (-x * W) / u, (-y * H) / v)
    ctx.clearRect(x, y, u, v)
    for (const stroke of paper().pen) {
      const s = project(stroke)
      if (!seen || inSight(s)) paint(ctx, s, w, h, 0, W / u)
    }
  }
  let waiting = false
  function unselect(cancel = true) {
    if (cancel) waiting = false
    marquee = null
    $('.marquee')?.remove()
    $('.selectionActions')?.remove()
  }
  function place(x, y) {
    if (!clips) return
    snap()
    let dx = x - clipOrigin[0],
      dy = y - clipOrigin[1]
    let left = 1,
      right = 0,
      top = 1,
      bottom = 0
    for (const s of clips)
      for (const [a, b] of s.p) {
        left = Math.min(left, a)
        right = Math.max(right, a)
        top = Math.min(top, b)
        bottom = Math.max(bottom, b)
      }
    dx = clamp(dx, -left, 1 - right)
    dy = clamp(dy, -top, 1 - bottom)
    paper().pen.push(
      ...clips.map((s) => ({
        ...s,
        anchor: anchorFor(s.p[0][0] + dx, s.p[0][1] + dy),
        p: s.p.map(([a, b, ...r]) => [clamp(a + dx), clamp(b + dy), ...r]),
      })),
    )
    waiting = false
    redraw()
    savePaper()
    update()
  }
  function select(s) {
    const [[x, y]] = s.p,
      [a, b] = s.p.at(-1)
    const X = Math.min(x, a),
      Y = Math.min(y, b),
      W = Math.abs(a - x),
      H = Math.abs(b - y)
    let set = new Set(
      paper().pen.filter(
        (t) =>
          t.k !== 'rub' &&
          project(t).p.some(([u, v]) => u >= X && u <= X + W && v >= Y && v <= Y + H),
      ),
    )
    if (!set.size) {
      msg('획이 들어오게 영역을 그려 주세요.')
      return
    }
    marquee = { set, mx: X + W / 2, my: Y + H / 2 }
    $('#page').insertAdjacentHTML(
      'beforeend',
      `<div class="marquee" style="top:${100 * Y}%;left:${100 * X}%;width:${100 * W}%;height:${100 * H}%"></div>`,
    )
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="selectionActions">${set.size}획 ${button('copy', '복사')}${button('cut', '이동')}${button('remove', '삭제')}${button('cancel', '닫기')}</div>`,
    )
  }
  function start(e, rect, type, quiet = false) {
    if (e.pointerType === 'pen') guard = performance.now() + 350
    const host = $('#draw')?.parentElement,
      px = ((e.clientX - rect.left) / rect.width) * w,
      py = ((e.clientY - rect.top) / rect.height) * h
    if (
      !ctx ||
      cn !== $('#draw') ||
      w !== host?.clientWidth ||
      h !== host?.clientHeight ||
      (seen && (px < seen[0] || py < seen[1] || px > seen[0] + seen[2] || py > seen[1] + seen[3]))
    )
      redraw()
    if (!ctx) {
      msg('필기 화면을 열 수 없어요. 다른 탭을 닫고 다시 시도해 주세요.')
      return
    }
    const p = pref(),
      k = type === 'eraser' ? p.eraser : p.type
    if (waiting && k === 'select') {
      place((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height)
      return
    }
    unselect()
    const s = {
      k,
      base: w,
      w: type === 'eraser' ? p.size : p.width,
      c:
        $('#page.black') && ['#204b76', '#272532', '#755244'].includes(p.color)
          ? '#fffbea'
          : p.color,
      p: [],
    }
    if (!['select', 'whole'].includes(k)) {
      const anchor = anchorFor(
        (e.clientX - rect.left) / rect.width,
        (e.clientY - rect.top) / rect.height,
      )
      if (anchor) s.anchor = anchor
    }
    active = {
      s,
      rect,
      p,
      drawn: 0,
      prev: null,
      dirty: false,
      quiet,
      z: rect.width / w || 1,
      type: e.pointerType || 'mouse',
      began: e.timeStamp,
      seen: e.timeStamp,
      count: 1,
      gap: 0,
    }
    if (k !== 'select' && k !== 'whole') snap()
    // A freehand line is kept as raw pen positions and as the line made of them.
    if (!shape(k) && k !== 'whole' && k !== 'rub') {
      s.v = 2
      active.raw = []
      active.q = { x: [], y: [], f: [], lean: [] }
      active.fixed = 0
      active.dense = cn.width / (seen ? seen[2] : w)
    }
    if (shape(k) || k === 'high') {
      const live = document.createElement('div'),
        sheet = document.createElement('canvas')
      live.id = 'liveInk'
      sheet.style.cssText = cn.style.cssText
      if (k === 'high') live.style.opacity = 0.36
      sheet.width = cn.width
      sheet.height = cn.height
      live.append(sheet)
      cn.after(live)
      active.ghost = sheet.getContext('2d', contextOptions)
      if (!active.ghost) {
        release(sheet)
        live.remove()
        active = null
        msg('그림을 표시할 수 없어요. 다른 탭을 닫고 다시 시도해 주세요.')
        return
      }
      active.ghost.setTransform(ctx.getTransform())
    }
    sample(e)
    flush()
  }
  function erase(x, y) {
    const r = paper(),
      radius = pref().size / 2
    const next = r.pen.filter((stroke) => {
      const s = project(stroke)
      if (s.k === 'rub') return true
      const [l, t, u, v] = extent(s),
        R = radius + s.w * 0.55
      if (x < l * w - R || x > u * w + R || y < t * h - R || y > v * h + R) return true
      if (s.k === 'box')
        return (
          Math.min(
            Math.abs(x - l * w),
            Math.abs(x - u * w),
            Math.abs(y - t * h),
            Math.abs(y - v * h),
          ) > R
        )
      if (s.k === 'oval')
        return (
          (Math.abs(
            Math.hypot(
              (x - ((l + u) * w) / 2) / (((u - l) * w) / 2 || 1),
              (y - ((t + v) * h) / 2) / (((v - t) * h) / 2 || 1),
            ) - 1,
          ) *
            Math.min((u - l) * w, (v - t) * h)) /
            2 >
          R
        )
      return !s.p.some(([a, b], i) => {
        const [c, d] = s.p[i + 1] || [a, b],
          dx = (c - a) * w,
          dy = (d - b) * h,
          rx = x - a * w,
          ry = y - b * h
        const f = clamp((rx * dx + ry * dy) / (dx * dx + dy * dy || 1))
        return Math.hypot(rx - f * dx, ry - f * dy) < R
      })
    })
    if (next.length !== r.pen.length) {
      if (!active.erased) snap()
      active.erased = true
      active.dirty = true
      r.pen = next
    }
  }
  function sample(e, end = false) {
    const { rect, p, s } = active,
      last = s.p.at(-1)
    let x = clamp((e.clientX - rect.left) / rect.width),
      y = clamp((e.clientY - rect.top) / rect.height)
    if (s.k === 'whole') {
      const [a, b] = active.prev || [x, y],
        n = clamp(Math.ceil(Math.hypot((x - a) * w, (y - b) * h) / (s.w * 0.4)), 1, 60)
      for (let i = 1; i <= n; i++) erase((a + ((x - a) * i) / n) * w, (b + ((y - b) * i) / n) * h)
      active.prev = [x, y]
      return
    }
    if (shape(s.k)) {
      s.p[s.p.length ? 1 : 0] = [x, y]
      return
    }
    if (active.q) return gather(e, x * w, y * h, end)
    // The partial eraser follows the pen point by point.
    if (last) {
      const d = Math.hypot((x - last[0]) * w, (y - last[1]) * h) * active.z
      if (d < 0.16) return
      const q = end ? 0 : (p.smooth * 0.01) / (1 + d * d * 0.033)
      x = x * (1 - q) + last[0] * q
      y = y * (1 - q) + last[1] * q
    }
    s.p.push([x, y, 0.5].map((v) => Math.round(v * 100000) / 100000))
  }
  // Safari gives whole px only. Known per kind of pointer once one has a fraction.
  const coarse = {}
  function gather(e, x, y, end) {
    const { raw, p, s, z, type } = active,
      last = raw.at(-1)
    if (e.clientX % 1 || e.clientY % 1) coarse[type] = false
    else coarse[type] ??= true
    const real = type === 'pen' && p.pressure,
      d = last ? Math.hypot(x - last.x, y - last.y) : 0
    let f = real ? e.pressure || last?.f || 0.5 : 0.5
    if (last && d * z < 0.16) {
      last.at = Math.max(last.at, e.timeStamp)
      if (raw.length === 1) last.f = Math.max(last.f, f)
      return
    }
    // Without pressure, a brush or fountain pen thins as it goes faster.
    if (type !== 'pen' && p.pressure && last && (s.k === 'brush' || s.k === 'fountain')) {
      const fast = (d * z) / Math.max(1, e.timeStamp - last.at)
      f = last.f + (clamp(0.72 - fast * 0.34, 0.2, 0.72) - last.f) * 0.3
    }
    // The lift itself carries no pressure and rarely a new place.
    if (end && last && d * z < 1.5) return
    raw.push({
      x,
      y,
      f,
      lean: clamp(Math.hypot(e.tiltX || 0, e.tiltY || 0) / 90),
      a: last ? last.a + d : 0,
      at: e.timeStamp,
    })
  }
  // How far around itself a point looks to find the line it belongs to.
  function around(i) {
    const { raw, z, p, type } = active,
      near = raw[Math.max(0, i - 2)],
      far = raw[Math.min(raw.length - 1, i + 2)],
      apart = (far.a - near.a) / Math.max(1, Math.min(i, 2) + Math.min(raw.length - 1 - i, 2)),
      steadyBy = 0.35 + (p.smooth ?? 30) / 46
    return coarse[type] === false
      ? Math.max((FINE * steadyBy) / z, Math.min(apart * 1.2, 3 / z))
      : Math.max((COARSE * steadyBy) / z, Math.min(apart * 2.2, 9 / z))
  }
  function refine(all = false) {
    const { raw, q, z, type } = active,
      end = raw.at(-1).a,
      loose = (coarse[type] === false ? 0.25 : 0.52) / z
    let settled = true
    for (let i = active.fixed; i < raw.length; i++) {
      const r = around(i),
        v = steady(raw, i, r, loose)
      q.x[i] = clamp(v.x, 0, w)
      q.y[i] = clamp(v.y, 0, h)
      q.f[i] = clamp(v.f)
      q.lean[i] = v.lean
      settled &&= all || (end - raw[i].a >= r && i < raw.length - 2)
      if (settled) active.fixed = i + 1
    }
    q.x.length = q.y.length = q.f.length = q.lean.length = raw.length
  }
  // Where the pen will be when this frame reaches the glass. Only while it
  // keeps its course, and never further than it would get at this speed.
  function ahead() {
    const { raw, q, z } = active,
      n = raw.length - 1,
      now = raw[n].at
    if (n < 4 || active.idle) return null
    let j = n,
      i
    while (j > 0 && now - raw[j].at < 14) j--
    i = j
    while (i > 0 && raw[j].at - raw[i].at < 14) i--
    const t1 = now - raw[j].at,
      t2 = raw[j].at - raw[i].at
    if (t1 < 5 || t2 < 5 || t1 > 50 || t2 > 50) return null
    const ux = (q.x[n] - q.x[j]) / t1,
      uy = (q.y[n] - q.y[j]) / t1,
      vx = (q.x[j] - q.x[i]) / t2,
      vy = (q.y[j] - q.y[i]) / t2,
      fast = Math.hypot(ux, uy),
      was = Math.hypot(vx, vy)
    if (fast * z < 0.05 || !was) return null
    const course = (ux * vx + uy * vy) / (fast * was)
    if (course < 0.8) return null
    // Slowing down means a corner or the end of the stroke is near.
    const trend = clamp(fast / was, 0, 1.1),
      far = Math.min(fast * AHEAD * trend * trend * ((course - 0.8) / 0.2), 4 / z)
    if (far * z < 0.4) return null
    // Keep turning the way the pen is turning.
    const turn = clamp(Math.atan2(vx * uy - vy * ux, vx * ux + vy * uy) * 0.5, -0.4, 0.4),
      cos = Math.cos(turn),
      sin = Math.sin(turn)
    return [
      clamp(q.x[n] + ((ux * cos - uy * sin) / fast) * far, 0, w),
      clamp(q.y[n] + ((ux * sin + uy * cos) / fast) * far, 0, h),
    ]
  }
  // The end of the line that may still change lives on a small clear sheet
  // that travels with the pen. The page itself is only touched now and then,
  // which matters because the browser copies the whole page when it is.
  let tip = null
  function hideTip() {
    if (tip) tip.canvas.style.display = 'none'
  }
  function dropTip() {
    release(tip?.canvas)
    tip?.canvas.remove()
    tip = null
  }
  function tipSheet(l, t, r, b) {
    const { dense, ghost } = active,
      host = ghost ? ghost.canvas.parentElement : cn.parentElement,
      need = Math.max(r - l, b - t) * dense,
      side = Math.max(384, Math.ceil(need / 128 + 0.5) * 128)
    if (!tip || tip.canvas.width < need || tip.canvas.width > 2 * side) {
      dropTip()
      const canvas = document.createElement('canvas')
      canvas.id = 'tipInk'
      canvas.width = canvas.height = side
      tip = { canvas, g: canvas.getContext('2d', contextOptions) }
      if (!tip.g) return dropTip()
      tip.dense = 0
    }
    const { canvas, g } = tip,
      size = canvas.width / dense
    if (canvas.parentElement !== host) {
      if (ghost) host.append(canvas)
      else cn.after(canvas)
      tip.dense = 0
    }
    if (tip.dense !== dense || l < tip.x || t < tip.y || r > tip.x + size || b > tip.y + size) {
      // Line the two sheets up pixel for pixel, or the line would shimmer.
      const [ox, oy] = seen || [0, 0],
        snapTo = (v, o) => o + Math.round((v - o) * dense) / dense
      tip.x = snapTo((l + r - size) / 2, ox)
      tip.y = snapTo((t + b - size) / 2, oy)
      tip.dense = dense
      Object.assign(canvas.style, {
        width: size + 'px',
        height: size + 'px',
        left: tip.x + 'px',
        top: tip.y + 'px',
      })
    }
    canvas.style.display = ''
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.setTransform(dense, 0, 0, dense, -tip.x * dense, -tip.y * dense)
    return g
  }
  function follow(last = false) {
    const { s, q, ghost, z, dense, raw } = active,
      k = s.k,
      width = Math.max(0.4, s.w),
      page = ghost || ctx
    refine(last)
    const n = raw.length
    if (last) {
      hideTip()
      page.save()
      dip(page, k, s.c)
      if (n === 1) dot(page, k, s.c, width, q.x[0], q.y[0], q.f[0], q.lean[0])
      else if (active.drawn < n - 1)
        trail(page, k, s.c, width, q.x, q.y, q.f, q.lean, n, active.drawn, n - 1, dense)
      page.restore()
      active.drawn = n
      return
    }
    // Hand settled ink over to the page in long pieces.
    const sure = active.fixed - 2
    if (sure > active.drawn && (raw[sure].a - raw[active.drawn].a) * z > 90) {
      page.save()
      dip(page, k, s.c)
      if (active.drawn) page.lineCap = 'round'
      trail(page, k, s.c, width, q.x, q.y, q.f, q.lean, n, active.drawn, sure, dense)
      page.restore()
      active.drawn = sure
    }
    const from = active.drawn,
      next = ahead(),
      x = q.x,
      y = q.y
    let l = 1e9,
      t = 1e9,
      r = -1e9,
      b = -1e9
    for (let i = from; i < n; i++) {
      l = Math.min(l, x[i])
      r = Math.max(r, x[i])
      t = Math.min(t, y[i])
      b = Math.max(b, y[i])
    }
    if (next) {
      l = Math.min(l, next[0])
      r = Math.max(r, next[0])
      t = Math.min(t, next[1])
      b = Math.max(b, next[1])
    }
    const m = width * 1.6 + 3
    const g = tipSheet(l - m, t - m, r + m, b + m)
    if (!g) return
    dip(g, k, s.c)
    if (from) g.lineCap = 'round'
    if (n === 1) return dot(g, k, s.c, width, x[0], y[0], q.f[0], q.lean[0])
    if (next) {
      x.push(next[0])
      y.push(next[1])
      q.f.push(q.f[n - 1])
      q.lean.push(q.lean[n - 1])
    }
    trail(g, k, s.c, width, x, y, q.f, q.lean, x.length, from, x.length - 1, dense)
    x.length = y.length = q.f.length = q.lean.length = n
  }
  function move(e) {
    if (!active) return
    const batch = e.getCoalescedEvents?.()
    if (batch?.length) for (const t of batch) sample(t)
    else sample(e)
    active.count += batch?.length || 1
    active.gap = Math.max(active.gap, e.timeStamp - active.seen)
    active.seen = e.timeStamp
    // A stylus already arrives in hardware batches. Show the newest real
    // sample immediately. Bound the work per frame for costly erase/shape previews.
    if (e.pointerType === 'pen' && active.s.k !== 'whole' && !shape(active.s.k)) flush()
    else if (!raf) raf = requestAnimationFrame(flush)
    if (!active.q) return
    // A pen held still sends nothing more. Take the guess ahead of it back.
    clearTimeout(active.rest)
    active.idle = false
    active.rest = setTimeout(() => {
      if (!active) return
      active.idle = true
      flush()
    }, 45)
  }
  function flush() {
    raf = 0
    if (!active) return
    const { s, ghost, drawn } = active
    // A pen that has only touched down in typing mode may be a tap.
    if (active.quiet && (active.raw || s.p).length < 2) return
    if (s.k === 'whole') {
      if (active.dirty) {
        redraw()
        active.dirty = false
      }
      return
    }
    if (active.q) {
      const began = performance.now()
      follow()
      timed(performance.now() - began)
      return
    }
    if (ghost) {
      ghost.clearRect(0, 0, w, h)
      paint(ghost, s, w, h)
      return
    }
    if (s.p.length > drawn) {
      const began = performance.now()
      paint(ctx, s, w, h, drawn)
      active.drawn = s.p.length
      timed(performance.now() - began)
    }
  }
  function timed(took) {
    stat.draws++
    stat.paint += took
    stat.slow = Math.max(stat.slow, took)
  }
  function finish(e) {
    if (!active) return
    cancelAnimationFrame(raf)
    if (e?.type === 'pointerup') sample(e, true)
    active.quiet = false
    clearTimeout(active.rest)
    if (active.q) {
      const { q, raw, z } = active
      follow(true)
      // Nine in ten of these points add nothing to the line. Fewer points
      // keep a year of handwriting small to store, send and draw.
      const wide = widths[active.s.k] ? active.s.w : 2,
        round = (v) => Math.round(v * 100000) / 100000,
        leans = active.s.k === 'pencil' || active.s.k === 'chalk'
      stat.raw += raw.length
      active.s.p = thin(q, 0.1 / z, Math.min(0.12, 0.2 / wide)).map((i) => {
        const v = [round(q.x[i] / w), round(q.y[i] / h), Math.round(q.f[i] * 1000) / 1000]
        if (leans) v.push(Math.round(q.lean[i] * 100) / 100)
        return v
      })
      stat.kept += active.s.p.length
    } else flush()
    const { s, ghost, erased } = active
    if (!shape(s.k) && s.k !== 'whole') {
      const v = (stat.by[active.type] ??= {
        strokes: 0,
        samples: 0,
        ms: 0,
        gap: 0,
      })
      stat.strokes++
      if (e?.type !== 'pointerup') stat.cut++
      v.strokes++
      v.samples += active.count
      v.ms += active.seen - active.began
      v.gap = Math.max(v.gap, active.gap)
      v.force ||= !!active.raw?.some((q) => q.f !== active.raw[0].f)
      v.tilt ||= !!active.raw?.some((q) => q.lean > 0)
    }
    active = null
    if (e?.pointerType === 'pen') guard = performance.now() + 260
    if (ghost) dropGhost(ghost)
    if (s.k === 'select') return select(s)
    if (s.k !== 'whole') {
      if (ghost) paint(ctx, s, w, h)
      paper().pen.push(s)
    }
    if (s.k !== 'whole') savePaper(s)
    else if (erased) savePaper()
  }
  function dropGhost(ghost) {
    if (tip?.canvas.parentElement === ghost.canvas.parentElement) dropTip()
    release(ghost.canvas)
    ghost.canvas.parentElement?.remove()
  }
  function leave() {
    cancelAnimationFrame(raf)
    raf = 0
    unselect()
    release(cn)
    clearTimeout(active?.rest)
    if (active?.ghost) dropGhost(active.ghost)
    dropTip()
    active = ctx = cn = seen = null
    $('#liveInk')?.remove()
  }
  function flip(dir) {
    const source = $('#leaves')
    if (!source?.children.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const discard = (el) => {
      if (!el?.isConnected) return
      $$('canvas', el).forEach(release)
      el.remove()
    }
    discard($('.turningSheet'))
    const box = source.getBoundingClientRect(),
      front = source.cloneNode(true)
    const layer = document.createElement('div')
    layer.className = 'turningSheet ' + (dir < 0 ? 'backwards' : '')
    layer.inert = true
    layer.setAttribute('aria-hidden', 'true')
    Object.assign(layer.style, {
      left: box.left + 'px',
      top: box.top + 'px',
      width: box.width + 'px',
      height: box.height + 'px',
    })
    front.classList.add('turnCopy')
    const orig = $$('canvas', source)
    $$('canvas', front).forEach((c, i) => {
      const src = orig[i]
      if (!src?.width || !src.height) return
      const scale = Math.min(1, Math.sqrt(1200000 / (src.width * src.height)))
      c.width = Math.max(1, Math.floor(src.width * scale))
      c.height = Math.max(1, Math.floor(src.height * scale))
      c.getContext('2d', contextOptions)?.drawImage(src, 0, 0, c.width, c.height)
    })
    // On a landscape spread the spine stays put. Only the outside leaf turns.
    const bound =
      source.children.length === 2 &&
      source.firstElementChild.matches('.sheet') &&
      $('#rings').offsetWidth > 0
    if (bound) {
      layer.classList.add('bound')
      const rest = dir < 0 ? front.lastElementChild : front.firstElementChild
      rest.replaceWith(document.createElement('span'))
      rest.classList.add('still')
      layer.append(rest)
    }

    const leaf = document.createElement('div')
    leaf.className = 'turnLeaf'
    leaf.append(front)
    layer.append(leaf)
    if (bound) {
      const spine = $('#rings').cloneNode(true)
      spine.classList.add('fixedRings')
      layer.append(spine)
    }
    document.body.append(layer)
    const originalFields = $$('input,select,textarea', source)
    $$('input,select,textarea', front).forEach((el, i) => {
      if (el.tagName === 'SELECT') el.selectedIndex = originalFields[i].selectedIndex
    })

    const old = $('.scrollPaper', source),
      copy = $('.scrollPaper', front)
    if (old && copy) {
      copy.scrollTop = old.scrollTop
      copy.scrollLeft = old.scrollLeft
    }
    layer.addEventListener('animationend', (e) => {
      if (e.target === leaf) discard(layer)
    })
    setTimeout(() => discard(layer), 650)
  }
  return {
    redraw,
    action,
    controls,
    indicate,
    start,
    move,
    finish,
    // Drops the stroke in hand. True when the page itself is unchanged.
    cancelTouch() {
      if (!active) return false
      cancelAnimationFrame(raf)
      raf = 0
      const { ghost, erased, quiet, drawn } = active
      clearTimeout(active.rest)
      if (ghost) dropGhost(ghost)
      hideTip()
      active = null
      if (!quiet || drawn || erased) redraw()
      return !erased
    },
    leave,
    flip,
    stickers,
    stickersOpen,
    picked() {
      if (matchMedia('(max-width: 780px), (orientation: portrait)').matches) stickers(false)
    },
    used,
    meet() {
      const p = pref()
      p.met = true
      if (!p.guard) {
        p.guard = true
        indicate('ink')
      }
      saveOption()
    },
    size,
    decal,
    valid,
    validSticker,
    unselect,
    box,
    windowed: () => !!seen,
    line: { steady, thin },
    palm: (e) => performance.now() < guard || e.width > 45 || e.height > 45,
  }
}
