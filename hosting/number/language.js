// A lesson keeps one live board as the learner changes the sentence, predicts
// behind a veil, checks the representation and tells a new story.
const mathLanguage = (() => {
  const units = [
    '빛이 오고 자리를 옮겨요',
    '열을 묶고 시간을 돌려요',
    '세는 단위를 바꿔요',
    '길과 모양을 움직여요',
    '같음을 만들고 지켜요',
    '규칙으로 이야기를 지어요',
  ]
  const names = (n) =>
    n === 1
      ? ['만나기', '옮기기', '숨기기', '떠올리기', '이름', '이야기']
      : ['만나기', '말 바꾸기', '떠올리기', '읽어 보기', '내 이야기']
  const size = (n) => names(n).length
  function progress(n, r) {
    if (r.solved) return '✓ 혼자 풀었어'
    if (r.assisted) return '함께 해 보는 중'
    if (names(n)[r.part]) return '말과 그림 · ' + names(n)[r.part]
    if (r.read) return '그림책을 다 봤어'
    if (r.step) return '그림책 ' + (r.step + 1) + ' / ' + count(n)
    return '처음부터 보기'
  }

  // Children's sentences and drawings are intentionally excluded from progress files.
  const drafts = new Map()
  let voice = null
  const silence = () => {
    if (!voice) return
    voice.onerror = null
    voice = null
    window.speechSynthesis.cancel()
  }
  function listen(text, report) {
    silence()
    report('')
    const fallback = () => report('기기에 한국어 음성이 있으면 들을 수 있어. 지금은 함께 소리 내어 읽어 보자.')
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) return fallback()
    const ko = synth.getVoices().find((v) => v.localService && /^ko(-|_|$)/i.test(v.lang))
    if (!ko) return fallback()
    const speech = new SpeechSynthesisUtterance(
      text
        .replaceAll('−', ' 빼기 ')
        .replaceAll('=', ' 같다 ')
        .replaceAll('+', ' 더하기 ')
        .replaceAll('÷', ' 나누기 ')
        .replaceAll('→', ' 다음 '),
    )
    speech.voice = ko
    speech.lang = 'ko-KR'
    speech.rate = 0.86
    speech.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error)) fallback()
    }
    speech.onend = () => {
      if (voice === speech) voice = null
    }
    voice = speech
    synth.speak(speech)
  }

  // Draw on a separate layer. A prediction cannot move a hidden object.
  function sketch(root, paper, changed) {
    const surface = document.createElement('div')
    surface.className = 'sketch-surface'
    paper.before(surface)
    surface.append(paper)
    const svgNS = 'http://www.w3.org/2000/svg'
    const ink = document.createElementNS(svgNS, 'svg')
    ink.setAttribute('viewBox', paper.querySelector('.field').getAttribute('viewBox'))
    ink.setAttribute('preserveAspectRatio', 'none')
    ink.setAttribute('role', 'img')
    ink.setAttribute('aria-label', '떠오른 그림을 손끝으로 그리는 곳')
    surface.append(ink)
    const controls = root.querySelector('#drawing')
    const compare = root.querySelector('#compare'),
      rub = root.querySelector('#rub')
    const picture = root.querySelector('#picture')
    let pen, stroke
    function mark(e) {
      const point = ink.createSVGPoint()
      point.x = e.clientX
      point.y = e.clientY
      stroke.points.appendItem(point.matrixTransform(ink.getScreenCTM().inverse()))
    }
    ink.onpointerdown = (e) => {
      if (e.button !== 0 || pen != null) return
      pen = e.pointerId
      ink.setPointerCapture(pen)
      if (ink.childElementCount >= 180) ink.firstElementChild.remove()
      stroke = document.createElementNS(svgNS, 'polyline')
      ink.append(stroke)
      mark(e)
      mark(e)
    }
    ink.onpointermove = (e) => {
      if (e.pointerId === pen) mark(e)
    }
    ink.onpointerup =
      ink.onpointercancel =
      ink.onlostpointercapture =
        (e) => {
          if (e.pointerId === pen) pen = null
        }
    function display(mode) {
      pen = null
      const drawing = mode === 'draw',
        overlay = mode === 'compare'
      root.classList.toggle('drawing', drawing)
      root.classList.toggle('overlay', overlay)
      controls.hidden = !mode
      paper.inert = drawing
      compare.textContent = overlay ? '다시 가리기' : '그림 겹쳐 보기'
      rub.disabled = overlay
      picture.textContent = mode ? '그림으로 돌아가기' : '가리고 그리기'
      changed()
    }
    compare.onclick = () => display(root.classList.contains('overlay') ? 'draw' : 'compare')
    picture.onclick = () => display(controls.hidden ? 'draw' : null)
    rub.onclick = () => {
      pen = null
      ink.replaceChildren()
    }
    root.querySelector('#clear').onclick = () => display(null)
    return display
  }

  function mount(n) {
    const first = n === 1
    const lesson = languageData[n - 1]
    const labels = names(n)
    const questions = first
      ? [
          lesson.a,
          lesson.b,
          '구름 뒤에 쏙! 아까 그 빛은 어디에 있을까?',
          lesson.ask,
          '빛이 몇 개인지 손으로 보여 줄래?',
          lesson.make,
        ]
      : [lesson.a, lesson.b, lesson.ask, lesson.model, lesson.make]
    const firstHints = [
      '아무 곳이나 짚고 손을 떼 봐. 반짝인 곳을 다시 짚어도 돼.',
      '빛 위에 손을 올리고, 떼지 말고 천천히 밀어 봐. 처음 자리도 살펴봐.',
      '빛을 어디에 둘지 정해 봐. 구름 뒤로 숨기고 어느 자리에 있는지 짚자.',
      '어디쯤이었는지 점을 찍고 그림을 겹쳐 봐. 구름을 걷으면 누가 나올까?',
    ]
    const prediction = labels.length - 3,
      reading = labels.length - 2,
      story = labels.length - 1
    const root = document.createElement('section')
    root.className = 'language' + (n <= 2 ? ' sky-lesson' : balance.includes(n) ? ' scale-lesson' : '')
    stage.replaceChildren(root)
    root.innerHTML = `
      <div class="chip">${first ? '' : '<b>' + n + '강</b>'}${DATA[n].title}</div>
      <div class="vocabulary">${lesson.words}</div>
      <nav class="language-steps" aria-label="말과 그림 놀이">${labels.map((t) => '<button>' + t + '</button>').join('')}</nav>
      <h1 id="say" aria-live="polite"></h1>
      <div class="workbench">
        ${touchStory.layout('<div class="diagram"></div>', '', '')}
        <div class="row" id="drawing" hidden>
          <button id="compare">그림 겹쳐 보기</button><button id="rub">지우기</button><button id="clear">그리기 끝</button>
        </div>
      </div>
      <button id="giveName" hidden>이름 열어 보기</button>
      <div id="symbol" aria-live="polite" hidden>하나　1</div>
      <p id="current" aria-live="polite" hidden></p>
      <p id="tip"></p><p id="more" hidden></p>
      <section id="own" hidden>
        <textarea id="draft" aria-label="내가 만든 이야기" maxlength="180" rows="2" placeholder="말로 들려주거나 여기에 적어 봐."></textarea>
        <div class="row"><span>이 페이지를 닫으면 글도 사라져.</span><button id="hide">내 말 가리기</button><button id="picture">가리고 그리기</button></div>
      </section>
      <div class="row language-nav">
        <button id="prev" aria-label="앞 놀이">${chev(false)}</button>
        <button id="talk" aria-label="문장 듣기"><svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3z M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/></svg><span>듣기</span></button>
        <button id="help" aria-controls="more">도움말</button>
        <button id="advance"><span></span>${chev(true)}</button>
      </div>
      <p class="voice-status" role="status" hidden></p>
      <details><summary>함께 보는 어른에게</summary>
        <p>${lesson.watch}</p>
        <p>한 번에 한 문장씩 들려주고 기다려 주세요. 손짓이나 그림으로 보여 줘도 좋아요. 떠올리기에서는 그림을 가리고 예상한 모습을 그려요. 원래 그림과 겹쳐 본 뒤 직접 움직여 확인해 보세요.</p>
        <p>그림을 여러 번 만져도 다음 놀이로 넘어가지 않아요. 위의 그림책에서 같은 개념을 이야기로 다시 만날 수 있어요. 듣기는 기기의 한국어 음성을 사용해요.</p>
        <p>수업 위치와 수수께끼 기록은 이 브라우저에 저장돼요. 수업 지도에서 진도를 옮길 수 있어요. 글과 그림은 진도에 저장되지 않아요.</p>
      </details>`
    const $ = (selector) => root.querySelector(selector)
    const buttons = Array.from($('.language-steps').children)
    const say = $('#say'),
      draft = $('#draft'),
      paper = $('.paper')
    const report = (text) => {
      $('.voice-status').textContent = text
      $('.voice-status').hidden = !text
    }
    draft.value = drafts.get(n) || ''
    draft.oninput = () => drafts.set(n, draft.value)
    $('.restore').textContent = '처음 그림'
    let part = 0,
      tip = ''
    function updateTip() {
      const text = root.classList.contains('overlay')
        ? '네 그림과 겹쳤어. 아래 그림을 움직여 확인해 봐.'
        : root.classList.contains('drawing')
          ? '손으로 가리켜도 돼. 떠오른 모습을 여기에 그려 봐.'
          : part === story
            ? '네가 말하면 친구가 움직여. 역할도 바꿔 봐.'
            : part === prediction
              ? '그림을 만져 확인하거나 위의 ‘떠올리기’를 다시 눌러 봐.'
              : tip
      if ($('#tip').textContent !== text) $('#tip').textContent = text
    }
    function describe(s, insight, hint) {
      tip = first
        ? !s.lights.length
          ? '깜깜한 곳을 손끝으로 톡 짚어 봐.'
          : s.hidden
            ? '빛이 숨어 있어. 구름을 톡 짚어 봐.'
            : part === 0
              ? '반짝! 손끝에서 무슨 일이 일어났지?'
              : part === 2
                ? '다른 곳으로 옮겨서 또 숨겨 봐.'
                : '빛을 데리고 가고 싶은 곳으로 걸어 봐.'
        : hint
      if (!first && $('#current').textContent !== '지금 그림  ·  ' + insight)
        $('#current').textContent = '지금 그림  ·  ' + insight
      updateTip()
    }
    const game = touchStory.mount(n, lesson.seed, stage, describe)
    const draw = sketch(root, paper, updateTip)
    function help(open) {
      $('#more').hidden = !open
      $('#help').textContent = open ? '접기' : '도움말'
      $('#help').setAttribute('aria-expanded', open)
    }
    function change(k) {
      silence()
      report('')
      part = k
      const r = rec()
      if (r.part !== k) {
        r.part = k
        persist()
      }
      buttons.forEach((b, i) => b.setAttribute('aria-current', i === k ? 'step' : 'false'))
      $('.vocabulary').hidden = first && k === 0
      say.textContent = questions[k]
      $('#symbol').hidden = true
      $('#giveName').hidden = !(first && k === reading)
      $('#current').hidden = first || k !== reading
      $('#more').textContent = (first && firstHints[k]) || lesson.hint
      help(false)
      $('#own').hidden = k !== story
      draft.hidden = false
      $('#hide').textContent = '내 말 가리기'
      $('#prev').disabled = k === 0
      $('#advance span').textContent = labels[k + 1] || (following() ? labelNext() : '수업 지도')
      if (first && k > 0) game.revealLight(k === 2 || k === prediction)
      draw(k === prediction ? 'draw' : null)
    }
    buttons.forEach((b, i) => (b.onclick = () => change(i)))
    $('#advance').onclick = () => {
      if (part < story) change(part + 1)
      else if (following()) next()
      else openMap()
    }
    $('#prev').onclick = () => {
      if (part > 0) change(part - 1)
    }
    $('#help').onclick = () => help($('#more').hidden)
    $('#talk').onclick = () =>
      listen((part === story && !draft.hidden && draft.value.trim()) || say.textContent, report)
    $('#giveName').onclick = () => {
      $('#giveName').hidden = true
      $('#symbol').hidden = false
      say.textContent = '어디로 가도 아까 그 빛이야. 하나라고 불러 보자.'
    }
    $('#hide').onclick = () => {
      draft.hidden = !draft.hidden
      $('#hide').textContent = draft.hidden ? '내 말 보기' : '내 말 가리기'
    }
    change(labels[rec().part] ? rec().part : 0)
  }
  window.speechSynthesis?.getVoices()
  return { mount, leave: silence, clear: () => drafts.clear(), progress, units, size }
})()
