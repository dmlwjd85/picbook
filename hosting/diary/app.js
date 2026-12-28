;(() => {
  'use strict'
  const session = window.jamSession
  const profile = session.profile
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const asset = (n) => window.jamArt?.[n] || 'art/' + n + '.webp'
  const image = (n, desc = '') => `<img src="${asset(n)}" alt="${desc}" draggable="false">`
  const esc = (t) =>
    String(t).replace(
      /[&<>"']/g,
      (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
    )
  const paths = {
    gear: 'M9 3l.5-1h5L15 4l2 1 2.1-.4 2.5 4.3-1.6 1.6v3l1.6 1.6-2.5 4.3-2.1-.4-2 1-.5 2h-5L9 20l-2-1-2.1.4-2.5-4.3L4 13.5v-3L2.4 8.9l2.5-4.3L7 5l2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    left: 'M15.5 5L8.5 12l7 7',
    right: 'M8.5 5l7 7-7 7',
    down: 'M5 9l7 7 7-7',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M6 6l12 12M6 18L18 6',
    check: 'M4 12l5 5L20 6',
    ink: 'M15 5l4 4 M3 21l5-1L21 7a2.8 2.8 0 0 0-4-4L4 16z M4 16l4 4 M13 21h8',
    write: 'M4 8V4h16v4M12 4v16M8 20h8',
    eraser:
      'M3 15l11-12a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 21H8l-5-4a1.5 1.5 0 0 1 0-2z M8 10l8 7M9 21h12',
    smile:
      'M20.5 14.5A9.5 9.5 0 1 0 14.5 21L21 14.5 M21 14.5c-5-1-7 2-6.5 6.5M8.5 9v.8 M15.5 9v.8M8 14q2 2.7 5 1.3',
    undo: 'M9 5L3 11l6 6M4 11h9q7 0 8 8',
    redo: 'M15 5l6 6-6 6M20 11h-9q-7 0-8 8',
    stamp:
      'M8 5a4 4 0 1 1 8 0c0 3-3 5-2 8h4a3 3 0 0 1 3 3v2H3v-2a3 3 0 0 1 3-3h4C11 10 8 8 8 5z M5 21h14',
    rotate: 'M20 7a9 9 0 1 0 1 9 M20 2v6h-6',
    book: 'M12 6Q8 3 2 5v15q5-2 10 0 5-2 10 0V5Q17 3 12 6v14',
    cal: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M7 3v5M17 3v5M3 11h18 M8 15h.3M13 15h.3',
    download: 'M4 16v5h16v-5M12 3v12M6 10l6 6 6-6',
    star: 'M12 2 Q13 10 22 12 Q13 13 12 22 Q11 14 2 12 Q11 11 12 2 M4 3v4M2 5h4',
    heart: 'M12 21C-7 10 5-2 12 6c7-8 19 4 0 15z',
  }
  const ic = (n) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`
  const btn = (act, html, cls = '', title = '', attr = '') =>
    `<button class="${cls}" data-go="${act}" ${title ? 'aria-label="' + title + '" title="' + title + '"' : ''} ${attr}>${html}</button>`
  const arrow = (cmd, dir, alt, disabled = false) =>
    btn(cmd, ic(dir), 'arrow', alt, disabled ? 'disabled' : '')
  const closeBtn = btn('close', ic('close'), 'icon', '닫기')
  const pad = (x) => String(x).padStart(2, '0'),
    key = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-'),
    today = () => key(new Date()),
    date = (t) => new Date(t + 'T12:00:00'),
    dayAdd = (t, n) => {
      let d = date(t)
      d.setDate(d.getDate() + n)
      return key(d)
    }
  const md = (t) => Number(t.slice(5, 7)) + '월 ' + Number(t.slice(8)) + '일',
    short = (t) => Number(t.slice(5, 7)) + ' / ' + Number(t.slice(8)),
    year = (t) => +t.slice(0, 4) - (+t.slice(5, 7) < 3),
    term = (t) => (+t.slice(5, 7) >= 3 && +t.slice(5, 7) <= 7 ? 0 : 1)
  const korean = (t) => '일월화수목금토'[date(t).getDay()] + '요일'
  const names = [
    '개학 첫날',
    '학급 선거',
    '봄 소풍',
    '스승의 날',
    '공개수업',
    '방학식',
    '2학기 개학',
    '독서의 날',
    '운동회',
    '학예회',
    '겨울방학식',
    '종업식',
    '오늘도 해냄',
    '반짝인 하루',
    '마음 한가득',
    '쉼표 한 잔',
    '활짝 핀 날',
    '포근한 밤',
  ]
  const colors = [
    '#c74a23',
    '#3563ab',
    '#398046',
    '#c52c54',
    '#8851a8',
    '#07758a',
    '#c84f44',
    '#577638',
    '#295daa',
    '#9f427c',
    '#167995',
    '#ae6512',
    '#d13c43',
    '#c17a17',
    '#d93d73',
    '#3167a2',
    '#32815e',
    '#7f56a6',
  ]
  const angles = [-7, 3, -4, 5, 3, -7, -4, 6, -5, 4, -3, 2]
  const mockDates = [
    '03-02',
    '03-19',
    '04-16',
    '05-15',
    '06-11',
    '07-23',
    '08-23',
    '09-10',
    '10-08',
    '11-19',
    '12-24',
    '02-10',
  ]
  let day = today(),
    view = 'diary',
    school = year(day),
    sample = false,
    allPg = 0,
    pg = 0,
    albumTab = 'special',
    calMonth = day.slice(0, 7),
    mode = 'write',
    undo = [],
    redo = [],
    chosen = null,
    busy = false,
    ready = false,
    testDue = 0,
    secDate = '',
    wasOpen = false,
    installEvent = session.installer
  let db = null,
    storage = 'memory',
    days = {},
    books = {},
    preferences = { start: '08:30', end: '16:30', auto: true, sound: true },
    selection = null,
    selIdx = -1,
    previewTimer
  const media = matchMedia('(max-width:780px)'),
    reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && key(date(s)) === s
  const blank = () => ({ text: '', pen: [], decals: [], choice: null, stamp: null })
  const record = (t = day) => days[t] || (days[t] = blank())
  const chosenStamp = (t = day) =>
    record(t).stamp ?? record(t).choice ?? (t.endsWith('05-15') ? 3 : 12)
  const stamped = (y) =>
    Object.keys(days)
      .filter((k) => year(k) === y && days[k].stamp !== null)
      .sort()
  const collected = (y) => {
    let a = Array(12).fill(null)
    for (let k of stamped(y)) if (days[k].stamp < 12 && !a[days[k].stamp]) a[days[k].stamp] = k
    return a
  }
  const hasEntry = (r) =>
    r && (r.stamp !== null || r.text || r.pen.length || r.decals.length || r.choice !== null)
  const msg = (s, ms = 2200) => {
    const el = $('#toast')
    clearTimeout(previewTimer)
    el.textContent = s
    el.hidden = false
    previewTimer = setTimeout(() => (el.hidden = true), ms)
  }
  const notice = (s, err = false) => {
    if (failed && !err) return
    $('#saved').className = err ? 'bad' : ''
    $('#saved').innerHTML = (err ? '' : ic('check')) + s
  }
  const readPage = (k) => (k.startsWith('book:') ? books[k] : days[k])
  const shadows = {}
  let sync = null,
    syncState = 'local',
    composing = false
  const states = {
    local: '이 기기에 저장',
    connecting: '동기화 연결 중',
    pending: '동기화 중…',
    synced: '동기화 완료',
    offline: '오프라인 · 기기 저장',
    conflict: '겹친 기록 확인',
    denied: '연결 대기 · 기기 저장',
    error: '동기화 확인 필요',
  }
  const isError = () => ['conflict', 'denied', 'error'].includes(syncState)
  document.addEventListener('compositionstart', () => {
    composing = true
  })
  document.addEventListener('compositionend', () => {
    composing = false
  })
  function syncInfo() {
    if (!failed) savedInfo()
    const status = $('#syncStatus')
    if (status) status.textContent = states[syncState]
  }
  function validPage(k, v) {
    try {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return false
      return isDay(k) ? validDay(v) : notebook.validate({ [k]: v }, validDay)
    } catch {
      return false
    }
  }
  function setField(el, value) {
    if (!el || el.value === value) return
    const focused = document.activeElement === el
    const at = el.selectionStart,
      end = el.selectionEnd,
      top = el.scrollTop
    el.value = value
    if (focused && at != null) el.setSelectionRange(at, end)
    el.scrollTop = top
  }
  function applyPage(k, next, meta) {
    const isBook = k.startsWith('book:')
    const old = readPage(k)
    const stampChanged = old?.stamp !== next.stamp || old?.choice !== next.choice
    const active = k === (paperId || day)
    const redraw = active && JSON.stringify(old?.pen) !== JSON.stringify(next.pen)
    const decorate = active && JSON.stringify(old?.decals) !== JSON.stringify(next.decals)
    const photo = old?.photo !== next.photo
    if (old) {
      // Keep references held by #words and by the active notebook page.
      if (!next.photo) delete old.photo
      Object.assign(old, next)
    } else (isBook ? books : days)[k] = next
    shadows[k] = meta
    persist([k], true)
    if (active && (redraw || decorate)) {
      undo = []
      redo = []
      selIdx = -1
      kit.unselect()
      if (redraw) drawAll()
      if (decorate) stickers()
      updateTools()
    }
    if (paperId) {
      if (isBook) notebook.refresh(k, setField, photo)
      return
    }
    if (isBook) return
    if (view === 'diary') {
      if (active) {
        setField($('#words'), next.text)
        fitText()
        if (stampChanged) station()
      }
      if (stampChanged) renderRight()
    } else if (!sample && (stampChanged || view === 'month')) render()
  }
  function startSync() {
    if (!session.connect || sync) return
    sync = session.connect({
      initial: () =>
        Object.keys({ ...days, ...books }).filter(
          (k) => shadows[k] || (isDay(k) ? hasEntry(days[k]) : notebook.used(books[k])),
        ),
      read: readPage,
      valid: validPage,
      base: (k) => shadows[k],
      busy: () =>
        !!(
          busy ||
          selection ||
          composing ||
          $('.selectionActions') ||
          $('#pop[open] .moneyform') ||
          (document.activeElement?.matches('#findPage, #fund input') && view === 'budget')
        ),
      ack: (k, meta) => {
        shadows[k] = meta
        persist([k], true)
      },
      apply: applyPage,
      status: (state) => {
        if (syncState === state) return
        syncState = state
        syncInfo()
      },
    })
    session.disconnect = () => sync?.close()
  }
  function enableSync(enable) {
    closeModal()
    preferences.sync = enable
    persist(['options'])
    if (enable) startSync()
    else {
      sync?.close()
      sync = null
      syncState = 'local'
      savedInfo()
    }
  }
  function intro() {
    show(
      '이 기기의 기록도 연결할까요?',
      '<p>지금까지 이 브라우저에만 저장한 일기와 손글씨, 스티커, 교무수첩, 예산을 내 비춤 계정에 올려요. 같은 계정으로 로그인한 다른 기기에도 보여요.</p>' +
        '<p>겹치는 내용은 직접 고를 수 있어요. 학생 실명이나 민감한 정보가 있다면 먼저 정리해 주세요.</p>' +
        '<div class="bottomActions">' +
        btn('syncOff', '이 기기에만 저장', 'action') +
        btn('syncOn', '자동 동기화 시작', 'primary') +
        '</div>',
    )
  }
  function reviewSync() {
    const clash = sync?.conflict()
    if (!clash) return config()
    const { key: k, v, conflicts } = clash
    const name = isDay(k) ? k : notebook.labelFor(k)
    const display = (name, value) => {
      if (name === 'ledger')
        return '담당 업무 ' + value.funds.length + '개 · 거래 ' + value.rows.length + '건'
      if (name === 'photo') return value ? '사진 있음' : '사진 없음'
      if (name === 'decals') return value.length + '개'
      if (name === 'choice' || name === 'stamp') return names[value] || '없음'
      if (typeof value === 'boolean') return value ? '체크' : '해제'
      return String(value ?? '') || '(비어 있음)'
    }
    const option = (field, title) =>
      '<section><h3>' +
      title +
      '</h3>' +
      conflicts
        .map(
          (c, i) =>
            '<p class="clashText">' + (i + 1) + '. ' + esc(display(c.name, c[field])) + '</p>',
        )
        .join('') +
      btn('resolve-' + field, title + ' 사용', 'action') +
      '</section>'
    show(
      '겹친 기록 확인',
      '<p>' +
        esc(name) +
        '에서 같은 항목을 양쪽에서 바꿨어요. 이 쪽에서 겹친 항목 ' +
        conflicts.length +
        '개에 쓸 내용을 고르세요. 나머지는 합쳐져요.</p><div class="clashGrid">' +
        option('here', '이 기기') +
        option('there', '다른 기기') +
        '</div>' +
        '<div class="bottomActions">' +
        btn('savefile', '현재 기기 백업', 'soft') +
        '</div>',
    )
    for (const el of $$('[data-go^="resolve-"]'))
      el.onclick = async (e) => {
        e.stopPropagation()
        closeModal()
        const ok = await sync?.resolve(k, v, el.dataset.go === 'resolve-there' ? 'remote' : 'local')
        msg(ok ? '선택한 내용으로 합쳤어요.' : '다른 기기의 새 기록을 다시 확인해 주세요.')
      }
  }
  const syncPanel = () =>
    !session.connect
      ? '<div class="syncBlock"><h3>기기 간 자동 동기화</h3><p>현재 이 기기에만 저장하고 있어요. 동기화 연결을 확인하려면 저장 후 다이어리를 다시 열어 주세요.</p><a class="soft" href="/diary/">다시 열기</a></div>'
      : '<div class="syncBlock"><div class="dialogrow"><h3>기기 간 자동 동기화</h3>' +
        '<b id="syncStatus">' +
        states[syncState] +
        '</b></div>' +
        (sync
          ? '<p>같은 비춤 계정으로 로그인하면 글, 손글씨, 스티커, 도장, 수첩과 예산이 함께 보여요. 기기를 바꾸기 전에 동기화 완료를 확인하세요.</p>' +
            (syncState === 'denied'
              ? '<p>저장 공간 접근 권한을 확인할 수 없어요. 지금 쓴 기록은 이 기기에 보관하고 있어요.</p>'
              : '') +
            (syncState === 'error'
              ? '<p>일부 페이지를 보내지 못했어요. 백업 후 연결과 페이지 용량을 확인하세요.</p>'
              : '') +
            '<div class="bottomActions">' +
            btn('syncOff', '이 기기에서 끄기', 'soft') +
            (syncState === 'conflict'
              ? btn('resolve', '겹친 기록 확인', 'primary')
              : btn('retrySync', '다시 연결', 'action')) +
            '</div>'
          : '<p>이 기기에만 저장하고 있어요. 동기화를 켜면 이전 기록도 내 계정에 연결해요.</p>' +
            btn('syncIntro', '동기화 설정', 'action')) +
        '</div>'
  const savedInfo = () =>
    session.demo
      ? notice('체험 중 · 저장 안 됨', true)
      : storage === 'memory'
        ? notice('임시 사용 중 · 설정에서 백업하세요', true)
        : notice(
            syncState === 'synced' && queued.size ? states.pending : states[syncState],
            isError(),
          )
  function openStore() {
    return new Promise((yes, no) => {
      const req = indexedDB.open(session.key, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('pages')
      req.onerror = () => no(req.error)
      req.onsuccess = () => {
        db = req.result
        let st = db.transaction('pages').objectStore('pages'),
          c = st.openCursor()
        c.onerror = () => no(c.error)
        c.onsuccess = () => {
          let cur = c.result
          if (cur) {
            if (cur.key === 'options') Object.assign(preferences, cur.value)
            else if (String(cur.key).startsWith('sync:')) shadows[cur.key.slice(5)] = cur.value
            else if (String(cur.key).startsWith('book:')) books[cur.key] = cur.value
            else if (isDay(cur.key)) days[cur.key] = cur.value
            cur.continue()
          } else {
            storage = 'idb'
            yes()
          }
        }
      }
    })
  }
  async function init() {
    if (!session.demo)
      try {
        await openStore()
      } catch {
        try {
          let v = JSON.parse(localStorage.getItem(session.key) || '{}')
          localStorage.setItem(session.key, JSON.stringify(v))
          Object.assign(shadows, v.shadows)
          Object.assign(days, v.days)
          Object.assign(books, v.books)
          Object.assign(preferences, v.options)
          storage = 'local'
        } catch {}
      }
    preferences.start = profile.start
    preferences.end = profile.end
    ready = true
    $('#config').innerHTML = ic('gear')
    $('#rings').innerHTML = '<span></span>'.repeat(6)
    savedInfo()
    navigate(day)
    tick()
    if (!session.demo && session.connect) {
      const hasLegacy =
        Object.values(days).some(hasEntry) || Object.values(books).some(notebook.used)
      if (preferences.sync == null && hasLegacy) intro()
      else if (preferences.sync !== false) {
        if (preferences.sync == null) preferences.sync = true
        persist(['options'])
        startSync()
      }
      $('#saved').onclick = () => (syncState === 'conflict' ? reviewSync() : config())
      $('#saved').setAttribute('role', 'button')
      $('#saved').tabIndex = 0
      $('#saved').onkeydown = (e) => {
        if (['Enter', ' '].includes(e.key)) $('#saved').click()
      }
    }
  }
  let failed = false
  function persist(keys = [day], fromCloud = false) {
    if (!fromCloud && keys.some((k) => k !== 'options')) sync?.changed(keys)
    const error = () => {
      failed = true
      notice('저장 실패 · 백업이 필요해요', true)
      msg('기기 저장 공간을 확인하고 설정에서 백업해 주세요.', 4200)
    }
    if (storage === 'memory') {
      savedInfo()
      return Promise.resolve(session.demo)
    }
    if (!failed) notice('저장 중…')
    return new Promise((done) => {
      const fail = () => {
          error()
          done(false)
        },
        ok = () => {
          if (!failed) savedInfo()
          done(true)
        }
      try {
        if (storage === 'local') {
          localStorage.setItem(
            session.key,
            JSON.stringify({ days, books, shadows, options: preferences }),
          )
          ok()
          return
        }
        const tx = db.transaction('pages', 'readwrite'),
          st = tx.objectStore('pages')
        tx.oncomplete = ok
        tx.onabort = fail
        for (let k of keys) {
          st.put(k === 'options' ? preferences : readPage(k), k)
          if (fromCloud) st.put(shadows[k], 'sync:' + k)
        }
      } catch {
        fail()
      }
    })
  }
  function show(title, body, kind = '') {
    const el = $('#pop')
    el.className = kind
    $('#popup').innerHTML = `<div class="between"><h2>${title}</h2>${closeBtn}</div>${body}`
    el.setAttribute('aria-label', title)
    if (!el.open) el.showModal()
    el.scrollTop = 0
    $('#clock').setAttribute('aria-expanded', kind === 'timer' ? 'true' : 'false')
  }
  function closeModal() {
    if ($('#pop').open) $('#pop').close()
  }
  $('#pop').addEventListener('close', () => {
    $('#clock').setAttribute('aria-expanded', 'false')
  })
  $('#pop').addEventListener('click', (e) => {
    if (e.target === $('#pop')) closeModal()
  })
  function top() {
    window.scrollTo(0, 0)
  }
  let paperId = null
  const paper = () => (paperId ? books[paperId] : record())
  // A page can contain thousands of points. Keep IndexedDB cloning off the pen-down path.
  let idleWrite = 0,
    idleStart = 0
  const queued = new Set()
  function flushPaper() {
    clearTimeout(idleWrite)
    if (!queued.size) return
    const keys = Array.from(queued)
    queued.clear()
    return persist(keys)
  }
  function savePaper() {
    if (session.demo) return
    if (!queued.size) idleStart = performance.now()
    if (sync && syncState === 'synced') notice('동기화 중…')
    queued.add(paperId || day)
    clearTimeout(idleWrite)
    idleWrite = setTimeout(
      flushPaper,
      Math.min(120, Math.max(0, 600 - (performance.now() - idleStart))),
    )
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      endInk()
      flushPaper()
    }
  })
  window.addEventListener('pagehide', () => {
    endInk()
    flushPaper()
  })

  const kit = window.jamPen({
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
    option: () => preferences,
    saveOption: () => persist(['options']),
    update: () => updateTools(),
    setMode: (v) => {
      mode = v
      selIdx = -1
      stickers()
      updateTools()
    },
  })
  const notebook = window.jamNotebook({
    $,
    $$,
    btn,
    ic,
    arrow,
    esc,
    image,
    show,
    closeModal,
    msg,
    key,
    today,
    dayAdd,
    date,
    md,
    year,
    profile,
    isDay,
    getDay: () => day,
    goDay: navigate,
    getBooks: () => books,
    getDays: () => days,
    persist,
    blank,
    enter: (which, id) => {
      resetTools()
      view = which
      paperId = id
      document.body.dataset.view = view
      sample = false
      $$('nav button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.go === view))
      $('#sub').innerHTML = ''
      $('#jump').innerHTML = btn('today', '오늘로 돌아가기 ' + ic('right'))
      $('#leaves').innerHTML = ''
      top()
    },
    toolbar: () => toolsHTML(),
    mount: () => {
      updateTools()
      drawAll()
      stickers()
    },
    palette: () => tool('smile'),
    flip: (dir) => kit.flip(dir),
  })
  function resetTools() {
    if (selection) endInk()
    flushPaper()
    kit.leave()
    paperId = null
    mode = 'write'
    selIdx = -1
    chosen = null
    undo = []
    redo = []
  }
  function navigate(t) {
    if (ready && $('#leaves').children.length && (view !== 'diary' || day !== t))
      kit.flip(t < day ? -1 : 1)
    resetTools()
    if (!isDay(t)) return
    day = t
    school = year(day)
    calMonth = t.slice(0, 7)
    view = 'diary'
    sample = false
    mode = 'write'
    chosen = null
    selIdx = -1
    undo = []
    redo = []
    pg = 0
    const all = stamped(school),
      idx = all.indexOf(day)
    pg = Math.floor((idx >= 0 ? idx : all.filter((k) => k < day).length) / 6)
    render()
    top()
  }
  function render() {
    document.body.classList.remove('jamFocus')
    document.body.dataset.view = view
    $$('nav button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.go === view))
    $('#jump').innerHTML =
      view === 'diary'
        ? btn('special', '학년 말 수집책 보기 ' + ic('right'))
        : btn('today', '오늘로 돌아가기 ' + ic('right'))
    $('#sub').innerHTML = ''
    $('#leaves').innerHTML = ''
    if (view === 'diary') {
      renderDay()
      renderRight()
    } else if (view === 'album') renderAlbum()
    else renderMonth()
  }
  function toolsHTML() {
    const strip = [
      ['write', '키보드 입력'],
      ['ink', '펜으로 쓰기'],
      ['eraser', '획 지우개'],
      ['smile', '스티커 붙이기'],
      ['undo', '되돌리기'],
      ['redo', '다시 실행'],
    ]
    return (
      '<div class="tools">' +
      strip
        .map(([id, label], j) => (j === 4 ? '<i></i>' : '') + btn('tool-' + id, ic(id), '', label))
        .join('') +
      '</div>'
    )
  }
  function renderDay() {
    const r = record(),
      i = chosenStamp(),
      t = +day.slice(5, 7),
      hero =
        i < 12
          ? 'day' + i
          : t >= 3 && t <= 5
            ? 'spring'
            : t >= 6 && t <= 8
              ? 'day5'
              : t >= 9 && t <= 11
                ? 'day7'
                : 'day10'
    $('#leaves').innerHTML =
      `<section class="sheet" id="page" aria-label="오늘의 교실"><div class="inner">
 <div class="datehead row">${arrow('prevDay', 'left', '전날')}${btn('month', `<h2>${md(day)}</h2><span class="pill">${korean(day)}</span>`, 'daypick', day + ' 달력 열기')}${arrow('nextDay', 'right', '다음 날')}
 ${day === today() ? `<span class="monthlabel today"><span class="wide-year">${day.slice(0, 4)}년</span><span class="small-room">${profile.grade}학년 ${profile.room}반</span></span>` : btn('today', '오늘', 'pillbtn today soft')}</div>
 <div class="photo">${image(profile.theme === 2 ? 'ink' : profile.theme === 1 ? 'forest' : hero, i < 12 ? names[i] : '교실 풍경')}${i < 12 ? '<span class="mini-label">' + names[i] + '</span>' : ''}</div>
 <div class="toolrow between"><button title="이날 더 쓰기 · 학생 누가기록" class="expandToday" data-go="nb:extra:day">오늘의 기록 <small>＋</small></button>${toolsHTML()}</div>
 <div class="note"><textarea spellcheck="false" autocorrect="off" id="words" aria-label="오늘의 기록" placeholder="오늘은 어떤 하루였나요?"></textarea></div>
 <div class="stampbox"></div></div>
 <canvas id="draw"></canvas><div id="decals"></div></section>
 <section class="sheet" id="rightpage" aria-label="나의 퇴근 도장"></section>`
    $('#words').value = r.text
    $('#words').oninput = (e) => {
      r.text = e.target.value
      fitText()
      persist()
    }
    station()
    updateTools()
    drawAll()
    stickers()
    fitText()
    document.fonts.ready.then(() => {
      fitText()
      drawAll()
    })
  }
  function diaryLinks() {
    if (view !== 'diary') return
    let ok = day === today() && record().stamp === null
    $('#jump').innerHTML = ok
      ? btn(
          testDue ? 'cancelTest' : 'clock',
          testDue ? '5초 연습 중단' : '5초 연습 · 퇴근 타이머 ' + ic('right'),
        )
      : btn('special', '학년 말 수집책 보기 ' + ic('right'))
  }
  function station() {
    diaryLinks()
    let i = chosenStamp(),
      done = record().stamp !== null
    $('.stampbox').innerHTML =
      `<button id="station" class="${done ? '' : 'empty'}" data-go="${done ? 'review' : 'stamp'}" aria-label="${done ? '도장 상세 보기' : '바로 찍기'}">${image((done ? 's' : 'w') + i)}</button>
 <div class="stampacts">${btn(done ? 'review' : 'picks', (done ? '' : image('s' + i)) + names[i] + ic('down'), 'pick', '도장 선택 및 관리')}
 ${done ? btn('review', ic('check') + ' 수집 완료', 'action') : btn('stamp', ic('stamp') + ' 퇴근 도장 찍기', 'primary')}</div>`
  }
  function fitText() {
    const el = $('#words')
    if (!el) return
    let h = el.parentElement.clientHeight
    let a = Math.max(3, Math.round(h / 40)),
      b = Math.max(a, Math.floor(h / 21))
    let sizes = Array.from({ length: b - a + 1 }, (_, i) => a + i)
    for (let n of sizes) {
      let lh = Math.max(h / n, 21)
      el.style.fontSize = Math.max(15, lh * 0.73) + 'px'
      el.parentElement.style.setProperty('--line', lh + 'px')
      if (el.scrollHeight <= h + 2 || lh < 20) break
    }
  }
  function slot(k, i, idx, kind = 'regular', isNext = false) {
    let limited = kind === 'limited',
      note = kind === 'sample',
      empty = !k
    let sub = empty ? (limited ? names[i] : isNext ? '다음 도장' : ' ') : short(k)
    let label = empty
      ? limited
        ? names[i] + ' 선택'
        : '도장 고르기'
      : note
        ? names[i] + ' 예시'
        : md(k) + ' ' + names[i] + ' 기록 보기'
    let content = empty
      ? limited
        ? image('s' + i)
        : isNext
          ? ic('plus')
          : pad(idx + 1)
      : `<img src="${asset('s' + i)}" alt="${names[i]}" style="transform:rotate(${angles[idx % 12]}deg)">`
    return btn(
      note ? 'sampleinfo' : empty ? (limited ? 'use-' + i : 'picks') : 'rec-' + k,
      `<span class="seal">${content}</span><span>${sub || '&nbsp;'}</span>`,
      'slot ' + (empty ? 'fake ' : '') + (isNext ? 'next' : ''),
      label,
      `data-idx="${idx}"`,
    )
  }
  function heading(label, period, title, st) {
    return `<div class="albumheading"><div><div class="row"><span class="pill">${label}</span>${period}</div><h2>${title}</h2></div>${image('t' + st)}</div>`
  }
  function renderRight(indexOverride) {
    let a = stamped(school),
      placeholder = a.indexOf(day) < 0 ? a.filter((k) => k < day).length : -1
    if (placeholder >= 0) a.splice(placeholder, 0, null)
    let max = Math.max(0, Math.ceil(a.length / 6) - 1)
    if (indexOverride != null) pg = indexOverride
    pg = Math.max(0, Math.min(pg, max))
    let start = 6 * pg
    let spec = collected(school).filter(Boolean).length,
      total = stamped(school).length
    $('#rightpage').innerHTML =
      `<div class="inner">${heading(school + '학년도', total + '일 수집', '나의 퇴근 도장', 0)}
 <div class="slots">${Array.from({ length: 6 }, (_, j) => {
   let k = a[j + start]
   return slot(k, k ? days[k].stamp : null, start + j, 'regular', placeholder === start + j)
 }).join('')}</div>
 <div class="albfoot"><div class="between"><div class="row">${ic('book')} <span>${pg + 1}번째 모음</span></div>
 <div class="row">${max > 0 ? arrow('prevPage', 'left', '앞 모음', !pg) : ''}<b class="red">${a.slice(start, start + 6).filter(Boolean).length}</b> / 6 ${max > 0 ? arrow('nextPage', 'right', '다음 모음', pg === max) : ''}</div></div>
 ${btn('special', `<span class="row">${image('t1')}한정판 도장 수집책</span><span class="row">${spec} / 12 ${ic('right')}</span>`, 'alblink')}</div></div>`
  }
  function renderAlbum() {
    const a = stamped(school),
      special = collected(school),
      n = special.filter(Boolean).length,
      limit = albumTab === 'special',
      count = Math.max(1, Math.ceil(a.length / 12))
    allPg = Math.min(Math.max(0, allPg), count - 1)
    let full = limit && (sample || n === 12)
    $('#sub').innerHTML =
      `<div class="step">${arrow('yearback', 'left', '이전 학년도')}${school}학년도${arrow('yearnext', 'right', '다음 학년도')}</div>
 <div class="seg">${btn('special', '한정판 ' + n + '/12', limit ? 'active' : '')}${btn('all', '모든 도장 ' + a.length, !limit ? 'active' : '')}</div>
 ${limit ? btn('example', sample ? '내 수집책으로' : ic('star') + ' 완성 미리보기', 'soft') : `<div class="step">${arrow('earlier', 'left', '앞 모음', !allPg)}${allPg + 1} / ${count}${arrow('later', 'right', '다음 모음', allPg == count - 1)}</div>`}`
    if (sample)
      $('#sub').insertAdjacentHTML(
        'beforeend',
        '<span class="pill">예시 · 내 기록에 저장되지 않아요</span>',
      )
    $('#leaves').innerHTML = [0, 1]
      .map((termIdx) => {
        const start = (limit ? 0 : allPg * 12) + 6 * termIdx
        let cells = Array.from({ length: 6 }, (_, j) => {
          let id = start + j,
            k = sample
              ? school + (id === 11 ? 1 : 0) + '-' + mockDates[id]
              : limit
                ? special[id]
                : a[id]
          return slot(
            k,
            limit ? id : k ? days[k].stamp : null,
            id,
            sample ? 'sample' : limit ? 'limited' : 'regular',
          )
        }).join('')
        let label = limit ? termIdx + 1 + '학기' : start / 6 + 1 + '번째 모음'
        let text = full
          ? termIdx
            ? '나, 올해 참 많은 일을 해냈구나!'
            : '열두 번의 특별한 퇴근을 모아 보니,'
          : limit
            ? termIdx
              ? '모은 도장을 누르면 그날로 돌아가요.'
              : '빈칸을 눌러 오늘 찍을 도장을 골라요.'
            : termIdx
              ? '하루하루가 모여 한 해가 돼요.'
              : '오늘도 수고했어요, 선생님!'
        return `<section class="sheet"><div class="inner ${termIdx ? 'mint' : ''}">${heading(label, limit ? (termIdx ? '8월부터 2월까지' : '3월부터 7월까지') : '모든 도장', full ? (termIdx ? '마지막 인사까지' : '첫 만남부터') : limit ? '나의 퇴근 도장' : '하루의 기록', termIdx ? 1 : 0)}
 <div class="slots">${cells}</div><div class="albfoot"><p class="hand"><em>${text}</em></p></div></div></section>`
      })
      .join('')
  }
  function renderMonth() {
    let [y, m] = calMonth.split('-').map(Number),
      fi = new Date(y, m - 1, 1).getDay(),
      len = new Date(y, m, 0).getDate(),
      list = Object.keys(days)
        .filter((k) => k.startsWith(calMonth) && hasEntry(days[k]))
        .sort()
    $('#sub').innerHTML =
      `<div class="step">${arrow('mback', 'left', '이전 달')}${y}년 ${m}월${arrow('mnext', 'right', '다음 달')}</div>${btn('today', ic('cal') + ' 오늘로', 'soft')}`
    let grid =
      [...'일월화수목금토'].map((c) => '<span class="wd">' + c + '</span>').join('') +
      '<span></span>'.repeat(fi)
    for (let i = 1; i <= len; i++) {
      let k = calMonth + '-' + pad(i),
        r = days[k],
        s = r?.stamp
      grid += btn(
        'rec-' + k,
        i + (s != null ? image('s' + s) : '') + (hasEntry(r) ? '<i></i>' : ''),
        'calday ' + (day === k ? 'selected ' : '') + (today() === k ? 'isToday' : ''),
        md(k) + (hasEntry(r) ? ' 기록 있음' : ''),
      )
    }
    $('#leaves').innerHTML =
      `<section class="sheet"><div class="inner">${heading(y + '년', '날짜를 눌러 기록하기', m + '월 달력', 3)}<div class="calendar">${grid}</div><p class="miniInfo">● 기록한 날　 밑줄은 오늘이에요.</p></div></section>
 <section class="sheet"><div class="inner mint">${heading(m + '월', list.length + '일 기록', '이달의 교실', 8)}
 <div class="eventlist">${
   list.length
     ? list
         .map((k) => {
           let r = days[k],
             i = r.stamp
           return btn(
             'rec-' + k,
             (i != null ? image('s' + i) : '<span class="symbol">' + ic('ink') + '</span>') +
               `<b>${k.slice(-2)}일</b><span>${esc(r.text.trim() || (i != null ? names[i] : '교실 기록'))}</span>${ic('right')}`,
             'event',
           )
         })
         .join('')
     : `<div class="nothing">${image('t5')}기록을 남기면 이곳에 모여요.</div>`
 }</div>${btn('today', '오늘의 교실로 돌아가기', 'action')}</div></section>`
  }

  function drawings() {
    let r = paper()
    return [r.pen.slice(), r.decals.map((d) => ({ ...d }))]
  }
  function snap() {
    undo.push(drawings())
    if (undo.length > 30) undo.shift()
    redo.length = 0
  }
  function restoreSnapshot(from, to) {
    if (!from.length) return
    to.push(drawings())
    let r = paper()
    ;[r.pen, r.decals] = from.pop()
    selIdx = -1
    drawAll()
    stickers()
    updateTools()
    savePaper()
  }
  function updateTools() {
    if (!$('#draw')) return
    let draw = mode !== 'write'
    kit.indicate(mode)
    $('#draw').classList.toggle('armed', draw)
    $$('.tools button').forEach((b) => {
      let cmd = b.dataset.go.slice(5)
      if (cmd === 'undo' || cmd === 'redo') b.disabled = !(cmd === 'undo' ? undo : redo).length
      else b.setAttribute('aria-pressed', cmd === mode ? 'true' : 'false')
    })
    $('.inkopts')?.remove()
    $('#page').classList.toggle('drawing', draw)
    $('#page').classList.toggle('inking', mode === 'ink' || mode === 'eraser')
  }
  function tool(which) {
    selIdx = -1
    stickers()
    kit.unselect()
    if (which === 'undo') return restoreSnapshot(undo, redo)
    if (which === 'redo') return restoreSnapshot(redo, undo)
    if (which === 'smile') return kit.stickers()

    mode = which
    updateTools()
    if (which === 'ink' || which === 'eraser') kit.controls(which)
    if (which === 'write' && $('#words')) $('#words').focus()
  }
  function drawAll() {
    kit.redraw()
  }
  function stickers() {
    const el = $('#decals')
    if (!el) return
    el.innerHTML = paper()
      .decals.map(
        (s, i) =>
          `<span role="button" tabindex="0" aria-label="스티커 편집" data-pos="${i}" class="sticker ${selIdx === i ? 'focus' : ''}" style="width:${s.sz}%;top:${s.y * 100}%;left:${s.x * 100}%">${kit.decal(s)}</span>`,
      )
      .join('')
    let f = paper().decals[selIdx]
    if (f)
      el.insertAdjacentHTML(
        'beforeend',
        `<div class="editstick" style="left:${Math.min(73, Math.max(f.x * 100, 27))}%;top:${f.y < 0.22 ? f.y * 100 + f.sz / 2 + 14 : f.y * 100 - f.sz / 2 - 1}%">${btn('decrease', ic('minus'), '', '작게')}${btn('increase', ic('plus'), '', '크게')}${btn('turn', ic('rotate'), '', '회전')}${btn('remove', ic('close'), 'red', '삭제')}${btn('deselect', ic('check'), '', '완료')}</div>`,
      )
  }
  function clamp(n, a, b) {
    return Math.min(b, Math.max(a, n))
  }
  function keepSticker(s) {
    let r = s.sz / 200
    s.x = clamp(s.x, r, 1 - r)
    s.y = clamp(s.y, r * 0.88, 1 - r * 0.88)
  }
  function changeSticker(cmd) {
    const d = paper().decals,
      s = d[selIdx]
    if (!s) return
    if (cmd === 'deselect') {
      selIdx = -1
      stickers()
      return
    }
    snap()
    if (cmd === 'remove') {
      d.splice(selIdx, 1)
      selIdx = -1
    }
    if (cmd === 'turn') s.a = (s.a + 20) % 360
    if (['increase', 'decrease'].includes(cmd)) {
      s.sz = clamp(s.sz + (cmd === 'increase' ? 4 : -4), 8, 46)
      keepSticker(s)
    }
    stickers()
    updateTools()
    savePaper()
  }
  const pt = (ev, r) => [
    +clamp((ev.clientX - r.left) / r.width, 0, 1).toFixed(5),
    +clamp((ev.clientY - r.top) / r.height, 0, 1).toFixed(5),
  ]
  function dragInk(e) {
    let s = selection
    if (!s || s.id !== e.pointerId) return
    e.preventDefault()
    if (s.type === 'sticker') {
      const [x, y] = pt(e, s.rect),
        r = paper()
      let f = r.decals[selIdx]
      if (!f) return
      if (!s.snapped && Math.abs(x - s.x) + Math.abs(y - s.y) > 0.005) {
        snap()
        s.snapped = true
      }
      if (s.snapped) {
        f.x = s.ox + x - s.x
        f.y = s.oy + y - s.y
        keepSticker(f)
        let el = $('.sticker.focus')
        if (el) {
          el.style.left = f.x * 100 + '%'
          el.style.top = f.y * 100 + '%'
        }
        $('.editstick')?.remove()
      }
      return
    }
    kit.move(e)
  }
  function endInk(e) {
    if (!selection || (e && e.pointerId !== selection.id)) return
    let t = selection.type
    if (t !== 'sticker') kit.finish(e)
    if (selection.directPen) mode = 'write'
    selection = null
    if (t === 'sticker') {
      stickers()
      savePaper()
    }
    updateTools()
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (busy || !ready || !$('#draw') || $('#pop').open) return
      if (e.pointerType === 'touch' && (selection || kit.palm(e)) && e.target.closest('#page')) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      // If a palm landed first, let the incoming pen take priority.
      if (selection?.touch && e.pointerType === 'pen') {
        kit.cancelTouch()
        selection = null
      }
      if (selection) return
      if (
        e.pointerType === 'touch' &&
        preferences.nib?.guard &&
        (mode === 'ink' || mode === 'eraser')
      )
        return
      if (!e.target.closest('.toolrow')) $('.inkopts')?.remove()
      if (selIdx >= 0 && !e.target.closest('.sticker,.editstick')) {
        selIdx = -1
        stickers()
      }
      let panel = $('#page')
      if (!panel?.contains(e.target) || e.target.closest('.toolrow,.editstick')) return
      const rect = $('#draw').getBoundingClientRect(),
        [x, y] = pt(e, rect)
      const st = e.target.closest('.sticker')
      if (st && mode === 'write') {
        e.preventDefault()
        selIdx = +st.dataset.pos
        let f = paper().decals[selIdx]
        selection = { type: 'sticker', id: e.pointerId, x, y, ox: f.x, oy: f.y, rect }
        panel.setPointerCapture(e.pointerId)
        stickers()
        return
      }
      if (mode !== 'smile' && e.target.closest('button,a,select,input[type=checkbox]')) return
      if (mode === 'write' && e.pointerType !== 'pen') return
      if (mode === 'smile' && chosen !== null) {
        e.preventDefault()
        snap()
        let f = { x, y, id: chosen, sz: paperId ? 11 : 20, a: 0 }
        keepSticker(f)
        selIdx = paper().decals.push(f) - 1
        mode = 'write'
        chosen = null
        updateTools()
        stickers()
        savePaper()
        return
      }
      if (e.button > 0 && e.pointerType !== 'pen') return
      e.preventDefault()
      let type = mode === 'eraser' || e.button === 5 || e.buttons & 32 ? 'eraser' : 'ink'
      const directPen = mode === 'write'
      selection = {
        type,
        id: e.pointerId,
        rect,
        directPen,
        touch: e.pointerType === 'touch',
        pen: e.pointerType === 'pen',
      }
      panel.setPointerCapture(e.pointerId)
      kit.start(e, rect, type)
    },
    { capture: true, passive: false },
  )
  // Outside ink mode the page still allows native panning. A pen stroke that
  // starts there would be taken over as a scroll and cancelled after a few
  // pixels, so claim the touch sequence while the pen is writing. This also
  // keeps iPadOS Scribble from turning the stroke into typed text.
  for (const type of ['touchstart', 'touchmove'])
    document.addEventListener(
      type,
      (e) => {
        if (selection?.pen && e.cancelable) e.preventDefault()
      },
      { capture: true, passive: false },
    )
  document.addEventListener('pointermove', dragInk, { passive: false })
  document.addEventListener('pointerup', endInk)
  document.addEventListener('pointercancel', endInk)
  document.addEventListener('lostpointercapture', endInk)
  window.addEventListener('blur', () => endInk())
  window.addEventListener('resize', () => {
    if (!selection) {
      drawAll()
      fitText()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (!$('#draw') || $('#pop').open || selection || e.target.closest('input,textarea,select'))
      return
    if ((e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      tool(e.shiftKey || e.key.toLowerCase() === 'y' ? 'redo' : 'undo')
    }
  })
  function stampPicker() {
    const n = collected(school)
    const group = (ids) =>
      `<div class="choiceGrid stamps">${ids.map((i) => btn('select-' + i, image('s' + i) + names[i], (i === chosenStamp() ? 'selected ' : '') + (n[i] ? 'have' : ''), names[i])).join('')}</div>`
    show(
      '퇴근 도장 고르기',
      `<p>${md(day)}에 어울리는 도장을 골라 주세요. 하루에 하나씩, 찍은 뒤에도 바꿀 수 있어요.</p><h3>일상 도장</h3>${group([12, 13, 14, 15, 16, 17])}<h3>한정판 · 한 해에 12종</h3>${group(Array.from({ length: 12 }, (_, i) => i))}<p>한정판을 찍으면 날짜별 모음과 한정판 수집책 두 곳에 남아요. 초록색 표시는 이미 모은 도장이에요.</p>`,
      'wide',
    )
  }
  function review() {
    const i = record().stamp
    if (i === null) return
    show(
      '퇴근 도장',
      `<img src="${asset('s' + i)}" style="width:155px;margin:10px auto;transform:rotate(-5deg)" alt="${names[i]}"><p style="text-align:center">${day} · ${names[i]}<br>오늘의 기록과 수집책에 함께 남았어요.</p><div class="bottomActions">${btn('picks', '도장 바꾸기', 'action')}${btn('album', '수집책 보기', 'primary')}</div><div class="bottomActions">${btn('unseal', '도장만 취소하기', 'danger')}</div>`,
    )
  }
  function choose(i) {
    closeModal()
    let replace = record().stamp !== null
    record().choice = i
    if (replace) record().stamp = i
    persist()
    mode = 'write'
    selIdx = -1
    render()
    if (replace) msg('다이어리와 수집책의 도장을 바꿨어요.')
    else {
      msg(names[i] + ' 도장을 골랐어요.')
      if (media.matches) $('#station').scrollIntoView({ block: 'center' })
    }
  }
  let soundEnabled = false
  const effects = {}
  function audioInit() {
    if (!preferences.sound) return
    for (let name of ['hit', 'pop']) {
      if (!effects[name]) {
        effects[name] = new Audio(window.jamAudio?.[name] || 'art/' + name + '.wav')
        effects[name].preload = 'auto'
        effects[name].volume = 0.68
      }
    }
  }
  function play(name) {
    if (!preferences.sound) return
    audioInit()
    let a = effects[name]
    a.currentTime = 0
    a.play().catch(() => {})
  }
  document.addEventListener('pointerdown', audioInit, { once: true })
  const wait = (t) => new Promise((r) => setTimeout(r, t))
  const motion = (el, frames, duration, easing = 'ease-out') =>
    el.animate(frames, { duration, easing, fill: 'forwards' }).finished.catch(() => {})
  function makeFX(src, w, h, x, y, cls = '') {
    let a = document.createElement('img')
    a.src = asset(src)
    a.className = cls
    Object.assign(a.style, {
      left: x - w / 2 + 'px',
      top: y - h / 2 + 'px',
      width: w + 'px',
      height: h + 'px',
    })
    $('#fx').append(a)
    return a
  }
  function sparks(x, y, w = 75, party = false) {
    if (reduce.matches) return
    let n = party ? 90 : 15
    for (let k = 0; k < n; k++) {
      let el = document.createElement('b'),
        r = (k / n) * Math.PI * 2,
        dx = Math.cos(r) * w,
        dy = Math.sin(r) * w
      el.className = 'sprinkle'
      el.textContent = party && k % 4 === 0 ? '♥' : '✦'
      if (party) {
        dx = (Math.random() - 0.5) * innerWidth * 0.97
        dy = innerHeight * (0.35 + Math.random() * 0.63)
      }
      Object.assign(el.style, {
        left: x + 'px',
        top: y + 'px',
        color: ['#ffc03e', '#e65453', '#94bb76', '#fa9441', '#5a98ae'][k % 5],
        fontSize: 11 + Math.random() * 14 + 'px',
      })
      $('#fx').appendChild(el)
      motion(
        el,
        [
          { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
          { opacity: 1, offset: 0.21 },
          { opacity: 1, offset: 0.72 },
          { transform: `translate(${dx}px,${dy}px) rotate(${party ? 460 : 100}deg)`, opacity: 0 },
        ],
        party ? 1200 + Math.random() * 1100 : 530 + Math.random() * 140,
      ).then(() => el.remove())
    }
  }
  function party() {
    sparks(innerWidth / 2, innerHeight * 0.09, 0, true)
  }
  async function punch() {
    if (busy || view !== 'diary') return
    if (record().stamp !== null) return review()
    endInk()
    testDue = 0
    busy = true
    closeModal()
    mode = 'write'
    selIdx = -1
    updateTools()
    stickers()
    const s = chosenStamp(),
      before = collected(school).filter(Boolean).length,
      src = $('#station'),
      oldY = src.getBoundingClientRect().top
    if (oldY < 90 || oldY + src.clientHeight > innerHeight - 8)
      src.scrollIntoView({ block: 'center' })
    const sr = src.getBoundingClientRect(),
      x = sr.x + sr.width * 0.5,
      y = sr.y + sr.height * 0.5,
      w = sr.width
    let idx = stamped(school).filter((k) => k < day).length
    renderRight(Math.floor(idx / 6))
    const pressed = $('#station img')
    if (pressed) pressed.style.visibility = 'hidden'
    try {
      let tool = makeFX('w' + s, w * 1.18, w * 1.79, x, y - w * 0.32)
      if (!reduce.matches)
        await motion(
          tool,
          [
            { transform: 'translateY(-100px) rotate(-10deg) scale(1.35)', opacity: 0.2 },
            { transform: 'translateY(-37px) rotate(-5deg) scale(1.19)', opacity: 1, offset: 0.65 },
            { transform: 'translateY(3px) scale(.93)' },
          ],
          340,
          'ease-in',
        )
      record().stamp = s
      persist()
      station()
      play('hit')
      sparks(x, y, 0.75 * w)
      if (!reduce.matches)
        await motion(
          tool,
          [
            { transform: 'translateY(3px) scale(.93)' },
            { transform: 'translateY(-9px) scale(1.04)', offset: 0.27 },
            { transform: 'translateY(-75px) scale(1.12) rotate(10deg)', opacity: 0 },
          ],
          410,
        )
      tool.remove()
      let target = $('[data-idx="' + idx + '"] .seal')
      if (!target) {
        renderRight(Math.floor(idx / 6))
        target = $('[data-idx="' + idx + '"] .seal')
      }
      if (!target.getClientRects().length) target = $('[data-go=album]')
      if (
        target.getBoundingClientRect().bottom > innerHeight - 8 ||
        target.getBoundingClientRect().top < 90
      ) {
        let r = target.getBoundingClientRect(),
          low = innerHeight * 0.63
        window.scrollBy({
          top: r.top + r.height * 0.5 - low,
          behavior: reduce.matches ? 'instant' : 'smooth',
        })
        await wait(reduce.matches ? 15 : 680)
      }
      let t = target.getBoundingClientRect(),
        tx = t.left + t.width / 2,
        ty = t.top + t.height / 2
      let b = $('#station').getBoundingClientRect(),
        bx = b.left + b.width / 2,
        by = Math.max(b.top + b.height / 2, 80)
      let dx = tx - bx,
        dy = ty - by,
        ratio = t.width / w
      if (!reduce.matches) {
        let copy = makeFX('s' + s, w, w, bx, by, 'flying')
        let kf = Array.from({ length: 33 }, (_, j) => {
          let u = j / 32,
            arch = Math.sin(Math.PI * u)
          return {
            transform: `translate(${u * dx + arch * (media.matches ? 52 : 0)}px,${dy * u - arch * (media.matches ? 36 : 96)}px) scale(${1 + (ratio - 1) * u + arch * 0.19}) rotate(${-7 + arch * 19}deg)`,
          }
        })
        await motion(copy, kf, 740, 'cubic-bezier(.42,0,.22,1)')
        copy.remove()
      }
      renderRight(Math.floor(idx / 6))
      play('pop')
      sparks(tx, ty, t.width * 0.77)
      let landed = $('[data-idx="' + idx + '"] .seal')
      if (landed && !reduce.matches)
        landed.animate(
          [{ transform: 'scale(.65)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
          { duration: 360, easing: 'ease-out' },
        )
      msg(names[s] + ' 도장이 수집책에 담겼어요!')
      const now = collected(school).filter(Boolean).length
      if (now === 12 && before === 11) {
        await wait(970)
        view = 'album'
        albumTab = 'special'
        sample = false
        render()
        top()
        party()
      }
    } finally {
      busy = false
      tick()
    }
  }

  const sand = makeHourglass(asset('hour'))
  function elapsed(now) {
    const t = today(),
      end = new Date(t + 'T' + preferences.end + ':00').getTime(),
      start = new Date(t + 'T' + preferences.start + ':00').getTime()
    const ms = Math.max(0, (testDue || end) - now),
      ratio = clamp(ms / (testDue ? 5000 : end - start), 0, 1)
    let n = Math.ceil(ms / 1000)
    return {
      ratio,
      remaining: [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(pad).join(':'),
      end,
      t,
      ms,
    }
  }
  let priorTick = Date.now(),
    lastFrame = '',
    paintTime = 0
  function tick() {
    if (!ready) return
    const now = Date.now(),
      { t, ratio, remaining, end, ms } = elapsed(now),
      test = !!testDue
    let done = days[t]?.stamp != null
    const tag = test ? '자동 도장 연습' : done ? '오늘도 수고했어요' : ms ? '퇴근까지' : '퇴근 시간'
    $('#clklabel').textContent = tag
    $('#remain').textContent =
      !test && done ? '퇴근 완료' : !test && ms === 0 ? preferences.end : remaining
    $('#progress').style.width = (test || !done ? ratio * 100 : 0) + '%'
    let proportion = !test && done ? 0 : ratio
    if (
      Date.now() - paintTime > 850 ||
      test ||
      ($('#pop').open && $('#largeGlass')) ||
      lastFrame !== remaining
    ) {
      sand($('#glass'), proportion)
      if ($('#pop').open) sand($('#largeGlass'), proportion)
      lastFrame = remaining
      paintTime = Date.now()
    }
    if ($('#pop').open && $('#pop').classList.contains('timer')) {
      $('#digits').textContent = test ? remaining : done ? '퇴근 완료' : remaining
      $('#timerBar').style.width = proportion * 100 + '%'
    }
    if (!busy) {
      const crossed = priorTick < end && now >= end
      if (test && now >= testDue) {
        testDue = 0
        if (day !== t || view !== 'diary') navigate(t)
        if (!done) punch()
      } else if (
        !test &&
        crossed &&
        preferences.auto &&
        !done &&
        day === t &&
        view === 'diary' &&
        (!$('#pop').open || $('#pop').classList.contains('timer')) &&
        !selection
      )
        punch()
      else if (!test && crossed && !done)
        msg('퇴근 시간이에요. 오늘의 교실에서 도장을 찍을 수 있어요.')
    }
    priorTick = now
  }
  function settingsClock() {
    const active = !!testDue
    show(
      '퇴근 타이머',
      `<canvas id="largeGlass" width="360" height="360"></canvas>
 <div class="count" id="digits"></div><div class="track"><i id="timerBar"></i></div>
 <label class="setting">출근 시각<input type="time" required id="workStart" value="${preferences.start}"></label>
 <label class="setting">퇴근 시각<input type="time" required id="end" value="${preferences.end}"></label>
 <label class="setting">퇴근 시각에 자동으로 찍기<input id="auto" type="checkbox" ${preferences.auto ? 'checked' : ''}></label>
 <p>오늘 날짜의 일기 화면을 열어 두면 퇴근 시각에 자동으로 찍혀요. 5초 연습도 오늘의 수집책에 실제로 남고, 취소할 수 있어요.</p>
 <div id="errorTime" role="alert" class="red"></div>
 <div class="bottomActions">${btn(active ? 'cancelTest' : 'test', active ? '연습 중단' : '5초 연습', 'action')}${btn('timeSave', '설정 저장', 'primary')}</div>`,
      'timer',
    )
    tick()
  }
  async function saveTimer() {
    const start = $('#workStart').value,
      end = $('#end').value
    if (!start || !end || start >= end) {
      $('#errorTime').textContent = '퇴근 시각을 출근 시각보다 늦게 맞춰 주세요.'
      return
    }
    const auto = $('#auto').checked,
      save = $('[data-go="timeSave"]')
    save.disabled = true
    try {
      await session.updateTime(start, end)
    } catch {
      if ($('#errorTime'))
        $('#errorTime').textContent =
          '시간을 저장하지 못했어요. 연결과 다른 기기에서 변경한 설정을 확인해 주세요.'
      save.disabled = false
      return
    }
    Object.assign(preferences, { start, end, auto })
    priorTick = Date.now()
    persist(['options'])
    closeModal()
    tick()
    msg('퇴근 시각을 ' + end + '로 저장했어요.')
  }
  function config() {
    const install = !!installEvent
    show(
      '설정 및 백업',
      `<div class="dialogrow"><b>${esc(profile.name)} 선생님 · ${profile.grade}학년 ${profile.room}반</b>
 ${session.demo ? '<a class="soft" href="/diary/">체험 끝내기</a>' : '<a class="soft" href="/diary/?edit=1">테마와 학급 변경</a>'}</div>
 ${session.demo ? '<p>체험 기록은 창을 닫으면 사라져요. 저장하려면 비춤 계정으로 시작해 주세요.</p>' : ''}
 <label class="setting">도장 소리<input type="checkbox" id="sound" ${preferences.sound ? 'checked' : ''}></label>
 <div class="dialogrow">퇴근 타이머${btn('clock', preferences.start + ' – ' + preferences.end + ' ' + ic('right'), 'soft')}</div>
 <div class="dialogrow">펜 필기가 이상할 때${btn('pen:check', '필기 점검', 'soft')}</div>
 ${
   session.demo
     ? ''
     : `${syncPanel()}<h3>기록 보관하기</h3><p>이 브라우저에 남는 기록은 로그아웃해도 지워지지 않아요. 개인용 기기에서 사용하세요. 백업 파일에는 일기, 손글씨, 교무수첩과 예산이 포함되니 안전한 곳에 보관해 주세요.</p>
 <div class="bottomActions">${btn('savefile', ic('download') + ' 백업', 'primary')}${btn('loadfile', '불러오기', 'action')}</div>
 `
 }
 <hr><h3>내 기기에서 쓰기</h3>
 ${
   window.jamArt
     ? '<p>내려받은 파일로 사용 중이에요. 이 파일과 온라인판은 저장 공간이 달라요.</p>'
     : `<p>크롬·엣지에서 앱 설치를 선택하거나, 아이패드에서는 Safari 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요. 브라우저에 따라 지원 여부가 달라요.</p>${install ? btn('install', '앱 설치', 'action') : ''}
`
 }
 <p>학생의 실명과 민감한 정보는 적지 마세요. 개인 기기에서 사용해 주세요.</p>
 <div class="bottomActions"><a class="soft" href="/">비춤넷 홈</a>${session.demo ? '<a class="primary" href="/picbook/login?from=diary">비춤넷 로그인</a>' : btn('logout', '비춤넷 로그아웃', 'action')}</div>`,
    )
    $('#sound').onchange = (e) => {
      preferences.sound = e.target.checked
      persist(['options'])
      if (preferences.sound) play('pop')
    }
  }
  function download() {
    const items = Object.fromEntries(Object.entries(days).filter(([k, v]) => hasEntry(v)))
    const a = document.createElement('a')
    a.download = 'jjaem-' + today() + '.json'
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify({
            format: 'jam-diary-1',
            days: items,
            books: Object.fromEntries(Object.entries(books).filter(([, v]) => notebook.used(v))),
            options: preferences,
          }),
        ],
        {
          type: 'application/json',
        },
      ),
    )
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 15000)
  }
  const good = (a, l, h) => Number.isFinite(a) && a >= l && a <= h
  const idOk = (i) => i === null || (Number.isInteger(i) && good(i, 0, 17))
  function validDay(d) {
    return (
      d &&
      typeof d.text === 'string' &&
      idOk(d.stamp) &&
      idOk(d.choice) &&
      Array.isArray(d.pen) &&
      Array.isArray(d.decals) &&
      d.pen.every(
        (s) =>
          kit.valid(s) &&
          good(s.w, 0.2, 80) &&
          Array.isArray(s.p) &&
          s.p.every(
            (p) =>
              Array.isArray(p) && p.length >= 2 && p.length <= 4 && p.every((n) => good(n, 0, 1)),
          ),
      ) &&
      d.decals.every(
        (s) =>
          kit.validSticker(s.id) &&
          good(s.x, 0, 1) &&
          good(s.y, 0, 1) &&
          good(s.a, -360, 360) &&
          good(s.sz, 8, 46),
      )
    )
  }
  let incoming = null
  $('#upload').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      const indata = JSON.parse(await file.text())
      const data = indata.days,
        o = indata.options,
        clock = /^([01]\d|2[0-3]):[0-5]\d$/
      if (
        indata.format !== 'jam-diary-1' ||
        !data ||
        Array.isArray(data) ||
        typeof data !== 'object' ||
        !o ||
        !clock.test(o.start) ||
        !clock.test(o.end) ||
        o.start >= o.end ||
        typeof o.auto !== 'boolean' ||
        typeof o.sound !== 'boolean' ||
        !Object.entries(data).every(([k, d]) => isDay(k) && validDay(d))
      )
        throw Error('invalid')
      if (!notebook.validate(indata.books || {}, validDay)) throw Error('invalid')
      incoming = {
        days: data,
        books: indata.books || {},
        options: { start: o.start, end: o.end, auto: o.auto, sound: o.sound },
      }
      let keys = Object.keys(data),
        duplicates =
          keys.filter((k) => hasEntry(days[k])).length +
          Object.keys(incoming.books).filter((k) => notebook.used(books[k])).length
      show(
        '백업 불러오기',
        `<p>일기 ${keys.length}일과 수첩·예산 ${Object.keys(incoming.books).length}건이 있어요. 겹치는 ${duplicates}건을 어떻게 할까요? 예산은 학년도별로 한 건입니다. 학급과 시간 설정은 그대로 유지해요.</p><div class="bottomActions">${btn('merge', '새 기록만 추가', 'primary')}${duplicates ? btn('replace', '겹친 기록 덮어쓰기', 'danger') : ''}</div>`,
      )
    } catch {
      show(
        '파일을 읽을 수 없어요',
        '<p>쨈 교실에서 백업한 JSON 파일을 선택해 주세요. 현재 기록은 그대로예요.</p>' +
          btn('config', '확인', 'action'),
      )
    }
  }
  async function importData(replace) {
    if (!incoming) return
    const keys = Object.keys(incoming.days).filter((k) => replace || !hasEntry(days[k]))
    for (let k of keys) days[k] = incoming.days[k]
    for (let [k, v] of Object.entries(incoming.books))
      if (replace || !notebook.used(books[k])) {
        books[k] = v
        keys.push(k)
      }
    preferences.sound = incoming.options.sound
    incoming = null
    closeModal()
    navigate(day)
    priorTick = Date.now()
    tick()
    if (await persist([...keys, 'options'])) msg(keys.length + '건을 불러왔어요.')
  }
  function showPage(which) {
    if (which !== view) kit.flip(1)
    resetTools()
    view = which
    sample = false
    mode = 'write'
    selIdx = -1
    render()
    top()
  }
  function showAlbum(type) {
    albumTab = type
    allPg = Math.max(0, Math.floor((stamped(school).length - 1) / 12))
    showPage('album')
  }
  function commands(cmd) {
    if (!ready || busy || selection) return
    if (cmd === 'notebook' || cmd === 'budget' || cmd.startsWith('nb:')) {
      closeModal()
      testDue = 0
      return notebook.go(cmd)
    }
    if (cmd.startsWith('pen:')) return kit.action(cmd)

    if (cmd === 'syncIntro') return intro()
    if (cmd === 'syncOn' || cmd === 'syncOff') return enableSync(cmd === 'syncOn')
    if (cmd === 'resolve') return reviewSync()
    if (cmd === 'retrySync') {
      closeModal()
      return sync?.retry()
    }
    if (cmd === 'logout') {
      flushPaper()
      return session.logout()
    }
    if (cmd === 'close') return closeModal()
    if (cmd === 'clock') return settingsClock()
    if (cmd === 'config') {
      if (testDue) {
        testDue = 0
        diaryLinks()
        tick()
      }
      return config()
    }
    if (cmd === 'test') {
      if (days[today()]?.stamp != null) {
        closeModal()
        navigate(today())
        return review()
      }
      closeModal()
      navigate(today())
      testDue = Date.now() + 5000
      diaryLinks()
      tick()
      msg('5초 뒤 오늘의 도장이 자동으로 찍혀요.')
      return
    }
    if (cmd === 'cancelTest') {
      testDue = 0
      diaryLinks()
      closeModal()
      tick()
      msg('5초 연습을 중단했어요.')
      return
    }
    if (cmd === 'timeSave') return saveTimer()
    if (cmd === 'savefile') {
      flushPaper()
      return download()
    }
    if (cmd === 'loadfile') return $('#upload').click()
    if (cmd === 'merge' || cmd === 'replace') return importData(cmd === 'replace')
    if (cmd === 'install' && installEvent) {
      installEvent.prompt()
      installEvent = null
      closeModal()
      return
    }
    if (
      testDue &&
      cmd !== 'stamp' &&
      !cmd.startsWith('tool-') &&
      !cmd.startsWith('tone-') &&
      !cmd.startsWith('tip-')
    ) {
      testDue = 0
      diaryLinks()
      msg('5초 연습을 중단했어요.')
    }
    if (cmd === 'today' || cmd === 'diary') {
      closeModal()
      return navigate(today())
    }
    if (cmd === 'prevDay' || cmd === 'nextDay')
      return navigate(dayAdd(day, cmd === 'prevDay' ? -1 : 1))
    if (cmd === 'month') {
      calMonth = day.slice(0, 7)
      return showPage('month')
    }
    if (cmd === 'album' || cmd === 'special' || cmd === 'all') {
      closeModal()
      if (view !== 'album') school = year(day)
      return showAlbum(
        cmd === 'all' || (cmd === 'album' && record().stamp != null && record().stamp >= 12)
          ? 'all'
          : 'special',
      )
    }
    if (cmd === 'example') {
      sample = !sample
      render()
      if (sample) party()
      return
    }
    if (cmd === 'sampleinfo') return msg('완성 예시예요. 내 기록에는 추가되지 않아요.')
    if (cmd === 'yearback' || cmd === 'yearnext') {
      school += cmd === 'yearback' ? -1 : 1
      school = clamp(school, 1900, 2200)
      allPg = 0
      return render()
    }
    if (cmd === 'earlier' || cmd === 'later') {
      allPg += cmd === 'earlier' ? -1 : 1
      render()
      return
    }
    if (cmd === 'prevPage' || cmd === 'nextPage')
      return renderRight(pg + (cmd === 'prevPage' ? -1 : 1))
    if (cmd === 'mback' || cmd === 'mnext') {
      kit.flip(cmd === 'mback' ? -1 : 1)
      let t = date(calMonth + '-01')
      t.setMonth(t.getMonth() + (cmd === 'mback' ? -1 : 1))
      calMonth = key(t).slice(0, 7)
      render()
      return
    }
    if (cmd.startsWith('rec-')) return navigate(cmd.slice(4))
    if (cmd.startsWith('use-')) {
      const id = +cmd.slice(4)
      if (view !== 'diary') navigate(day)
      if (record().stamp !== null) {
        let name = names[id]
        return show(
          '도장을 바꿀까요?',
          image('s' + id) +
            `<p>${md(day)}의 ‘${names[record().stamp]}’ 도장을 ‘${name}’ 도장으로 바꿔요. 메모와 손글씨는 그대로 남아요.</p><div class="bottomActions">${btn('close', '취소', 'action')}${btn('select-' + id, '바꾸기', 'primary')}</div>`,
        )
      }
      return choose(id)
    }
    if (cmd === 'stamp') return punch()
    if (cmd === 'review') return review()
    if (cmd === 'unseal') {
      closeModal()
      record().stamp = null
      persist()
      render()
      msg('도장만 취소했어요.')
      tick()
      return
    }
    if (cmd === 'picks') {
      if (view !== 'diary') navigate(day)
      return stampPicker()
    }
    if (cmd.startsWith('select-')) return choose(Number(cmd.slice(7)))
    if (cmd.startsWith('tool-')) return tool(cmd.slice(5))
    if (cmd.startsWith('dec-')) {
      chosen = cmd.startsWith('dec-label') ? cmd.slice(4) : +cmd.slice(4)
      mode = 'smile'
      updateTools()
      closeModal()
      msg('다이어리에 붙일 자리를 눌러 주세요.')
      return
    }
    if (['turn', 'increase', 'decrease', 'remove', 'deselect'].includes(cmd))
      return changeSticker(cmd)
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-go]')
    if (!btn || btn.disabled) return
    commands(btn.dataset.go)
  })
  document.addEventListener('keydown', (e) => {
    if ($('#pop').open || busy || !$('#draw')) return
    if (e.key === 'Escape') {
      kit.unselect()
      mode = 'write'
      selIdx = -1
      stickers()
      updateTools()
    }
    if (e.target.closest('[data-pos]') && e.key === 'Enter') {
      selIdx = +e.target.dataset.pos
      stickers()
    }
    if (e.target.tagName !== 'TEXTAREA' && e.key === 'Delete' && selIdx >= 0)
      changeSticker('remove')
  })
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installEvent = e
  })

  setInterval(tick, 220)
  window.addEventListener('focus', tick)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick()
  })
  init().then(() => {
    if (!session.demo && !matchMedia('(display-mode: standalone)').matches) {
      try {
        const hint = session.key + ':install'
        if (!localStorage.getItem(hint)) {
          localStorage.setItem(hint, '1')
          setTimeout(() => {
            if (!$('#pop').open) msg('설정에서 홈 화면에 추가하는 방법을 볼 수 있어요.', 3500)
          }, 1750)
        }
      } catch {
        /* Private browsing can disable local storage. */
      }
    }
  })
})()
