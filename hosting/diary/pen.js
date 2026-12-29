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
 <details class="howto"><summary>펜 쓰는 법</summary><ul><li>글쓰기(T)에서 펜을 <b>톡</b> 대면 그 칸을 누른 것이고, <b>끌면</b> 바로 손글씨가 돼요.</li><li>손글씨를 쓰는 중에 찍는 짧은 점은 글씨로 남아요.</li><li>펜 단추를 고르면 닿는 대로 모두 글씨예요. 펜이나 지우개 단추를 한 번 더 누르면 이 창이 열려요.</li><li>두 손가락으로 쪽을 옮기고, 벌리면 커져요. 도구 막대의 −, ＋ 단추도 같아요.</li></ul></details>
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
    paint(g, { k: p.type, c: p.color, w: p.width, p: pts }, 780, 96, 0)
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
  function paint(g, s, W, H, begin = 0) {
    const { p, c, k = 'ball' } = s
    if (!p.length) return
    const width = Math.max(0.4, (s.w * W) / (s.base || 500))
    g.save()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.lineWidth = width
    g.strokeStyle = g.fillStyle = c
    if (k === 'rub') g.globalCompositeOperation = 'destination-out'
    const [x, y] = [p[0][0] * W, p[0][1] * H],
      a = p.at(-1)[0] * W,
      b = p.at(-1)[1] * H
    if (shape(k)) {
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
      g.restore()
      return
    }
    if (k === 'high') {
      g.globalAlpha = g.canvas.id === 'liveInk' ? 1 : 0.36
      g.lineCap = 'square'
    }
    if (k === 'marker') g.lineCap = 'square'
    const variable = ['fountain', 'brush', 'pencil', 'chalk', 'ball'].includes(k)
    const sz = (pt, dx = 1, dy = 0) => {
      let f = pt[2] ?? 0.5
      if (k === 'brush') return 0.14 + 1.6 * f
      if (k === 'fountain')
        return (0.6 + f) * (0.45 + (Math.abs(dx + dy) / Math.max(0.01, Math.hypot(dx, dy))) * 0.56)
      if (k === 'pencil' || k === 'chalk') return 0.65 + f * 0.6 + (pt[3] || 0) * 1.6
      if (k === 'ball') return 0.72 + f * 0.56
      return 1
    }
    if (p.length === 1) {
      g.beginPath()
      g.arc(x, y, (width * sz(p[0])) / 2, 0, Math.PI * 2)
      g.fill()
      g.restore()
      return
    }
    const start = Math.max(1, begin)
    if (!variable) g.beginPath()
    for (let i = start; i < p.length; i++) {
      const v = p[i],
        u = p[i - 1],
        X = v[0] * W,
        Y = v[1] * H,
        U = u[0] * W,
        V = u[1] * H
      if (variable) {
        g.lineWidth = width * sz(v, X - U, Y - V)
        g.beginPath()
      }
      if (i === start || variable) g.moveTo(U, V)
      if (k === 'pencil' || k === 'chalk') {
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
      } else {
        g.lineTo(X, Y)
        if (variable) g.stroke()
      }
    }
    if (!variable) g.stroke()
    g.restore()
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
      if (active && !active.ghost && active.s.k !== 'whole') {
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
      if (!seen || inSight(s)) paint(ctx, s, w, h)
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
    if (shape(k) || k === 'high') {
      const live = document.createElement('canvas')
      live.id = 'liveInk'
      live.style.cssText = cn.style.cssText
      if (k === 'high') live.style.opacity = 0.36
      live.width = cn.width
      live.height = cn.height
      cn.after(live)
      active.ghost = live.getContext('2d', contextOptions)
      if (!active.ghost) {
        release(live)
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
    let f = e.pointerType === 'pen' && p.pressure ? e.pressure || last?.[2] || 0.5 : 0.5
    if (last) {
      const d = Math.hypot((x - last[0]) * w, (y - last[1]) * h) * active.z
      if (d < 0.16) return
      // Steady a slow stroke without dragging behind quick Korean pen turns.
      const q = end ? 0 : (p.smooth * 0.01) / (1 + d * d * 0.033)
      x = x * (1 - q) + last[0] * q
      y = y * (1 - q) + last[1] * q
      const weight = clamp(0.42 + d * 0.045, 0.42, 0.82)
      f = last[2] + (f - last[2]) * weight
    }
    const pt = [x, y, f, clamp(Math.hypot(e.tiltX || 0, e.tiltY || 0) / 90)].map(
      (v) => Math.round(v * 100000) / 100000,
    )
    s.p.push(pt)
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
  }
  function flush() {
    raf = 0
    if (!active) return
    const { s, ghost, drawn } = active
    // A pen that has only touched down in typing mode may be a tap.
    if (active.quiet && s.p.length < 2) return
    if (s.k === 'whole') {
      if (active.dirty) {
        redraw()
        active.dirty = false
      }
      return
    }
    if (ghost && s.k === 'high') {
      if (s.p.length > drawn) {
        paint(ghost, s, w, h, drawn)
        active.drawn = s.p.length
      }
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
      const took = performance.now() - began
      stat.draws++
      stat.paint += took
      stat.slow = Math.max(stat.slow, took)
    }
  }
  function finish(e) {
    if (!active) return
    cancelAnimationFrame(raf)
    if (e?.type === 'pointerup') sample(e, true)
    active.quiet = false
    flush()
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
      v.force ||= s.p.some((q) => q[2] !== s.p[0][2])
      v.tilt ||= s.p.some((q) => q[3] > 0)
    }
    active = null
    if (e?.pointerType === 'pen') guard = performance.now() + 260
    if (ghost) {
      release(ghost.canvas)
      ghost.canvas.remove()
    }
    if (s.k === 'select') return select(s)
    if (s.k !== 'whole') {
      if (ghost) paint(ctx, s, w, h)
      paper().pen.push(s)
    }
    if (s.k !== 'whole' || erased) savePaper()
  }
  function leave() {
    cancelAnimationFrame(raf)
    raf = 0
    unselect()
    release(cn)
    release(active?.ghost?.canvas)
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
      if (ghost) {
        release(ghost.canvas)
        ghost.canvas.remove()
      }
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
    size,
    decal,
    valid,
    validSticker,
    unselect,
    box,
    windowed: () => !!seen,
    palm: (e) => performance.now() < guard || e.width > 45 || e.height > 45,
  }
}
