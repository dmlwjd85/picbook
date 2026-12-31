// Keep the live board and its handlers mounted. Reparent the existing controls
// once per lesson, not on each touch or each change of orientation.
const classroom = (() => {
  const header = document.querySelector('header')
  const icons = {
    menu: 'M4 6h16M4 12h16M4 18h16',
    close: 'M6 6l12 12M6 18 18 6',
    undo: 'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
    reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
    help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4.6 2.5Q12 12.5 12 14M12 17h.01',
    pen: 'm5 15 11-11q1-1 2 0l2 2q1 1 0 2L9 19l-5 1ZM14 6l4 4',
  }
  function group(name, ...kids) {
    const el = document.createElement('div')
    el.className = name
    el.append(...kids.filter(Boolean))
    return el
  }
  function icon(name, label, button = document.createElement('button')) {
    button.classList.add('glyph')
    button.title = label
    button.setAttribute('aria-label', label)
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`
    return button
  }
  function popup(host, title, ...items) {
    const box = document.createElement('dialog')
    box.className = 'lesson-popup'
    box.setAttribute('aria-label', title)
    const close = icon('close', '닫기')
    close.onclick = () => box.close()
    box.append(group('popup-title', title, close), ...items.filter(Boolean))
    box.onclick = (e) => {
      if (!box.open) return
      if (e.target === box) {
        const r = box.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close()
        return
      }
      if (e.target.closest('.language-steps, .steps, .modes, .menu, .lablink, .intro-links, #picture'))
        box.close()
    }
    host.append(box)
    return box
  }
  let skySize
  // The first two boards use the entire sky. Keep the lights round even
  // when the child turns the device in the middle of an experiment.
  function fitSky(sky) {
    if (!sky || !window.ResizeObserver) return
    skySize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const x = width / 700,
        y = height / 480
      const size = Math.min(Math.sqrt(x * y), Math.min(x, y) * 1.2)
      sky.style.setProperty('--light-x', size / x)
      sky.style.setProperty('--light-y', size / y)
    })
    skySize.observe(sky)
  }
  function leave() {
    skySize?.disconnect()
    skySize = null
    // The site header is shared by all lessons, including the optional old reader.
    if (header.parentNode !== document.body) document.body.prepend(header)
    delete stage.dataset.view
  }
  function arrange() {
    if (stage.querySelector('#first-light')) return
    const view = state.end ? 'end' : state.mode
    stage.dataset.view = view
    const $ = (selector) => stage.querySelector(selector)
    const main = $('.language') || stage
    const viewMenu = icon('menu', '수업 메뉴')
    viewMenu.classList.add('view-menu')
    viewMenu.append(state.n + '강')
    const title = group('directions'),
      support = group('support')
    const top = group('lesson-top', viewMenu, title, support)
    const board = group('play-space')
    const caption = group('response')
    const hands = group('hands')
    const actions = group('choices')
    const forward = group('go-on')
    const room = group('classroom', top, board, caption, hands, actions, forward)
    main.append(room)
    const extra = group('lesson-extra')
    const guide = $('details')
    const options = popup(
      main,
      '수업 메뉴',
      header,
      $('.chip'),
      $('.vocabulary'),
      $('.language-steps, .steps'),
      extra,
    )
    if (guide) {
      const button = document.createElement('button')
      button.textContent = guide.querySelector('summary').textContent
      const sheet = popup(main, button.textContent, ...guide.querySelectorAll('p'))
      sheet.classList.add('adult-guide')
      button.onclick = () => sheet.showModal()
      guide.remove()
      extra.append(button)
    }
    options.classList.add('lesson-options')
    const full = document.createElement('button')
    full.onclick = () => {
      options.close()
      document.getElementById('bichum-screen')?.click()
    }
    viewMenu.onclick = () => {
      const native = document.getElementById('bichum-screen')
      full.hidden = !native
      full.textContent = native?.title || '전체화면'
      options.showModal()
    }
    extra.append(...stage.querySelectorAll('.lablink,.intro-links,#stage > button.text[onclick^="next"]'), full)
    if (view === 'story' || view === 'book') {
      fitSky($('.sky'))
      const guided = view === 'story'
      const history = $('.play-history')
      icon('undo', '한 번 뒤로', $('.rewind'))
      icon('reset', '처음 그림', $('.restore'))
      hands.append(history)
      if (guided) {
        title.append($('#say'))
        const talk = $('#talk'),
          help = $('#help')
        talk.classList.add('glyph')
        talk.title = '문장 듣기'
        icon('help', '도움말', help)
        support.append(talk, help)
        board.append($('.workbench'))
        const tip = $('#tip')
        caption.append(tip, $('#current'), $('#giveName'), $('#symbol'))
        const more = $('#more')
        const hint = popup(main, '도움말', group('task-line'), group('hint-line'), more)
        hint.id = 'help-sheet'
        help.setAttribute('aria-controls', hint.id)
        help.onclick = () => {
          hint.querySelector('.task-line').textContent = $('#say').textContent
          hint.querySelector('.hint-line').textContent = tip.textContent
          more.hidden = false
          help.setAttribute('aria-expanded', 'true')
          hint.showModal()
        }
        hint.onclose = () => {
          more.hidden = true
          help.setAttribute('aria-expanded', 'false')
        }
        const draft = popup(main, '내 이야기', $('#own'))
        const write = icon('pen', '내 이야기 쓰기')
        write.classList.add('tell')
        write.onclick = () => draft.showModal()
        support.prepend(write)
        const drawing = $('#drawing')
        hands.append(drawing)
        const experiment = $('.experiment')
        if (state.n === 2) extra.append(experiment)
        else actions.append(experiment)
        forward.append($('.language-nav'))
      } else {
        board.append($('.touch-story'))
        title.append($('.reading'), $('.insight'))
        caption.append($('.invitation'))
        actions.append($('.touch-hint'), $('.experiment'))
        const mask = $('.mask-toggle')
        mask.title = '그림 가리기'
        support.append(mask)
        forward.append($('.scene-nav'))
      }
    } else {
      const prompt = $('.prompt')
      if (prompt) title.append(prompt)
      title.append($('h1'))
      board.append($('.diagram'))
      const note = $('.note')
      if (note) caption.append(note)
      const intro = $('.q')
      if (intro) extra.prepend(intro)
      for (const other of stage.querySelectorAll('#stage > .tip')) extra.prepend(other)
      const answers = $('.answers'),
        control = $('.control')
      if (answers) actions.append(answers)
      if (control) actions.append(control)
      const nav = $('#stage > .row, #stage > button.text')
      if (nav) forward.append(nav)
    }
  }
  return { leave, arrange }
})()
