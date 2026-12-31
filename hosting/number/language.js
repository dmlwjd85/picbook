// Play, change one word, imagine the result, then compare and tell a new story.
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
  let lastAdvance = -Infinity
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
    ink.setAttribute(
      'preserveAspectRatio',
      paper.querySelector('.field').getAttribute('preserveAspectRatio') || 'xMidYMid meet',
    )
    ink.setAttribute('role', 'img')
    ink.setAttribute('aria-label', '떠오른 그림을 손끝으로 그리는 곳')
    surface.append(ink)
    const controls = root.querySelector('#drawing')
    const compare = root.querySelector('#compare'),
      rub = root.querySelector('#rub')
    const picture = root.querySelector('#picture')
    const undo = root.querySelector('#undoInk')
    const refresh = () => {
      undo.disabled = rub.disabled = !ink.childElementCount || root.classList.contains('overlay')
    }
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
      stroke.classList.add('dot')
      ink.append(stroke)
      refresh()
      mark(e)
      mark(e)
    }
    ink.onpointermove = (e) => {
      if (e.pointerId !== pen) return
      const start = stroke.points.getItem(0).matrixTransform(ink.getScreenCTM())
      if (Math.hypot(start.x - e.clientX, start.y - e.clientY) > 5) stroke.classList.remove('dot')
      mark(e)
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
      compare.textContent = overlay ? '다시 가리기' : '겹쳐 보기'
      refresh()
      picture.textContent = mode ? '그림으로 돌아가기' : '가리고 그리기'
      changed()
    }
    compare.onclick = () => display(root.classList.contains('overlay') ? 'draw' : 'compare')
    picture.onclick = () => display(controls.hidden ? 'draw' : null)
    undo.onclick = () => {
      pen = null
      ink.lastElementChild?.remove()
      refresh()
    }
    rub.onclick = () => {
      pen = null
      ink.replaceChildren()
      refresh()
    }
    root.querySelector('#clear').onclick = () => display(null)
    return display
  }

  // New attempts have their own board. Other changes in wording, such as
  // “hide two” and “show only two”, refer to the same live objects.
  const comparisons = new Set([
    2, 3, 4, 8, 14, 15, 23, 25, 26, 28, 29, 35, 37, 40, 41, 44, 45, 48, 53, 58, 59, 60,
  ])
  function secondStart(n, s) {
    if (n === 2) return { lights: [s.lights[0]] }
    if (n === 15) return { fromRight: true }
    if (n === 35) return { a: s.a, counting: true }
    if (n === 37) return { reverse: true }
    if (n === 41) return { take: true }
    if (n === 59) return { a: 8, origin: 8 }
    return {}
  }

  // Where the second sentence builds on a specific event, these are the
  // defaults for direct entry and reset. Keep any live work in place.
  const continuations = {
    5: { off: 24 },
    7: { left: 7 },
    9: { off: 455 },
    10: { a: 10 },
    12: { a: 10 },
    13: { given: 3 },
    20: { packed: 1 },
    21: { u: 1 },
    22: { u: 10 },
    27: { p: 5, u: 10 },
    30: { p: 10, u: 0 },
    43: { r: 5 },
    46: { loose: 0 },
    47: { a: 7, b: 5 },
    49: { pos: 1, seen: 6 },
    51: { a: 3 },
    54: { a: 2 },
    56: { a: 2 },
  }

  const bundleStarts = { 21: 20, 22: 29, 25: 45, 26: 48, 27: 60, 30: 99, 60: 27 }
  function bundles(n, s, second, played) {
    const start = bundleStarts[n]
    const total = s.p * 10 + s.u
    const change = total - start
    if (s.box) return '열 봉투가 한 상자에 쏙! 열면 무엇이 나올까?'
    if (s.p === 10) return '열 봉투가 됐어. ‘상자에 담기’를 해 볼까?'
    if (n === 27 && second && total === 60 && s.u) return '열 개가 나왔어. ‘하나 보내기’로 하나씩 건네 봐.'
    if (!played && !change) {
      if (n === 27 || (n === 25 && !second)) return '‘봉투 열기’를 한 번 눌러 봐.'
      if (second && (n === 25 || n === 60)) return '‘하나 보내기’로 낱개를 떠나보내자.'
      return '‘하나 더하기’로 빛을 한 개씩 불러 봐.'
    }
    if (n === 27 && total === 56) return '넷을 보냈네. 봉투와 낱개가 얼마나 남았어?'
    if (n === 25 && total === 44) return '하나를 보내니 마흔넷! 열기만 했을 때와 다르네.'
    if (n === 26 && total === 50)
      return second
        ? '둘을 더해 쉰이 됐어. 다섯 중 몇 개가 더 와야 할까?'
        : '둘이 와서 쉰이 됐네! 열 개씩 묶으면 몇 봉투일까?'
    if (n === 26 && total === 53) return '다섯이 다 왔어! 쉰을 지나 몇 개 더 갔지?'
    if (n === 60 && Math.abs(change) === 3)
      return change > 0
        ? '셋이 와서 서른! 셋이 떠날 때와 비교해 봐.'
        : '셋이 떠나 스물넷! 셋이 왔을 때와 비교해 봐.'
    if (n === 21 && total === 21) return `봉투 ${s.p}개, 낱개 ${s.u}개. 모두 스물하나야!`
    if (n === 22 && total === 30 && s.p === 3) return '세 봉투가 됐어! 봉투 밖에 남은 빛이 있니?'
    if (s.u >= 10 && (n === 22 || n === 30)) return '낱개가 열 개 이상이야. 열 개씩 묶어 봐.'
    if (!change) return `봉투 ${s.p}개, 낱개 ${s.u}개. 모두 ${total}개 그대로야.`
    return `${start}에서 ${Math.abs(change)}개가 ${change > 0 ? '와서' : '떠나'} 지금은 ${total}개야.`
  }

  // Describe what the child actually made, including alternative solutions.
  function respond(n, s, second, played, insight, ask) {
    if (bundleStarts[n]) return bundles(n, s, second, played)
    const { a, b } = s
    const bits = (value) => value.toString(2).replaceAll('0', '').length
    const pair = (i, j) => s.edges.some((edge) => edge.includes(i) && edge.includes(j))
    const diff = Math.abs(a - b)
    switch (n) {
      case 2:
        if (s.hidden) return '구름에 숨었네. 아래의 찾기 버튼으로 다시 만나 봐.'
        if (s.lights.length === 2)
          return second
            ? Math.hypot(s.lights[0][0] - s.lights[1][0], s.lights[0][1] - s.lights[1][1]) < 115
              ? '바짝 붙여도 둘이네. 아주 멀리 떼어 볼까?'
              : '노란빛도 남아 있어! 둘을 바짝 붙여 볼까?'
            : '친구가 왔네! ‘한 번 뒤로’로 옮길 때와 비교해 봐.'
        if (second) return '노란빛에서 멀리 떨어진 곳을 톡!'
        return played
          ? '손끝을 따라왔네. 처음 있던 자리는 어때?'
          : '노란빛 위에서 시작해. 손을 떼지 말고 쭉 밀어 봐.'
      case 3:
      case 4:
        if (s.pick !== -1) return '손을 내밀었어. 누구랑 이을까?'
        if (!s.edges.length) return '빛에서 빛까지 손가락으로 선을 그어 봐.'
        if (n === 3) {
          if (s.edges.length > 1) return '길이 여러 개네. 같은 둘을 다시 이으면 그 길만 사라져.'
          if (pair(0, second ? 2 : 1))
            return second ? '이번엔 왼쪽이 쉬네. 아까는 누가 쉬었지?' : '둘이 손잡았네. 혼자 쉬는 빛은 어디야?'
          return '둘이 손잡았어. 쉬는 친구를 바꿔 볼까?'
        }
        if (s.edges.length === 1) return '한 쌍이 만났어. 남은 둘도 이어 봐.'
        if (pair(0, 3)) return '길이 가운데서 만났네. 거기에도 빛이 있니?'
        return pair(0, 1) ? '가로로 두 쌍이야. 빛은 모두 몇 개지?' : '세로로 두 쌍이네. 다른 짝도 찾아볼까?'
      case 5: {
        const hidden = bits(s.off)
        if (!hidden) return second ? '반짝이는 빛 둘만 남겨 보자.' : '손으로 쓸어도, 하나씩 톡 짚어도 돼.'
        if (hidden === (second ? 3 : 2))
          return second ? '둘만 보이네! 손으로 숨은 만큼 보여 줄래?' : '둘이 숨었어! 나머지는 몇 개가 반짝이지?'
        if (second && hidden === 2) return '지금은 둘이 숨었어. ‘서로 바꾸기’를 해 볼까?'
        return second
          ? `지금은 ${5 - hidden}개가 보여. 꺼진 자리도 다시 켤 수 있어.`
          : `지금은 ${hidden}개가 숨었어. 같은 곳을 누르면 돌아와.`
      }
      case 6:
        if (s.off) return insight + ' · 빈자리를 다시 켜 봐.'
        if (s.rows !== second) return second ? '‘가로로 묶기’를 눌러 봐.' : '‘세로로 묶기’를 눌러 봐.'
        return s.rows
          ? '한 줄만 꺼 봐. 이번엔 몇 개가 같이 숨을까?'
          : '세로 한 줄을 짚어 봐. 몇 개가 같이 움직일까?'
      case 7:
        if (s.hide)
          return s.left === 7
            ? '문이 닫힌 방과 텅 빈 방은 어떻게 다를까?'
            : '왼쪽에 몇 개가 숨었을까? 문을 열어 보자.'
        if (s.left === 7)
          return second ? '‘왼쪽 가리기’로 문을 닫아 보자.' : '다 모였네! 오른쪽 방에 남은 빛이 있니?'
        return '오른쪽 방을 짚으면 왼쪽으로 하나씩 가.'
      case 8:
        if (s.hide) return '방을 열어서 두 쪽을 비교해 봐.'
        return s.left === 5
          ? second
            ? '오른쪽 방을 톡 짚어 봐.'
            : '왼쪽 방을 톡 짚어 봐.'
          : `왼쪽 ${s.left}개, 오른쪽 ${8 - s.left}개. 차이는 어떻게 됐지?`
      case 9:
        if (s.off === 325) return '십자가가 됐네! 두 줄이 함께 쓰는 빛을 찾아 봐.'
        if (s.off === 455)
          return second ? '가운데 바로 위와 아래를 켜 봐.' : '가로로 셋! 가운데 빛의 자리를 기억해 둬.'
        return second ? '‘겹치기’를 눌러 두 줄이 만나는 자리를 보자.' : '‘가로 셋’을 누르거나 모서리부터 꺼 봐.'
      case 10:
        return s.sealed
          ? '한 봉투가 됐어. 열어도 그만큼 있을까?'
          : a === 10 && !second
            ? '빈칸이 사라졌어. 낱개가 남았니?'
            : ask
      case 11:
      case 12:
        if (a !== 10) return `빈칸이 ${10 - a}개야. ‘하나 담기’로 채워 볼까?`
        if (n === 12 && !second) return '판이 꽉 찼네. 처음 온 넷이 어디 어디 있을까?'
        if (!s.focus)
          return n === 12 ? '판에 들어가지 않은 빛을 손으로 짚어 봐.' : '왼쪽 묶음과 오른쪽 낱개 중 어디일까?'
        if (s.focus === 'outside')
          return n === 12
            ? '둘이 남았네! 다른 둘은 어디로 갔지?'
            : second
              ? '낱개 하나야! 왼쪽 1과 어떻게 다르지?'
              : '낱개 하나네. 한 묶음은 어느 쪽일까?'
        return n === 12
          ? '여기는 꽉 찬 열이야. 바깥에도 빛이 보여?'
          : second
            ? '이쪽은 열 개가 든 한 묶음이야. 낱개는 어디 있니?'
            : '열 개가 한 묶음이야. 낱개 하나와 비교해 봐.'
      case 13:
        if (s.given === 5) return '다섯을 건넸어. 내 쪽에는 얼마나 남았을까?'
        if (s.given === 3)
          return s.sealed
            ? '셋을 줬어. 더 주려면 무엇을 풀어야 할까?'
            : '봉투만 풀었네. 친구가 받은 수도 달라졌니?'
        return `친구에게 ${s.given}개가 갔어. 하나씩 주고받아 봐.`
      case 14:
      case 23:
        return a
          ? insight
          : second
            ? '아랫길에 눈을 두고 오른쪽으로 한 걸음!'
            : '윗길을 보면서 오른쪽으로 걸어 봐.'
      case 15:
        return a === 5
          ? '두 빛이 포개졌어! 양쪽에서 몇 칸씩 왔지?'
          : `노랑은 ${10 + a}, 파랑은 ${20 - a}. 어디에서 만날까?`
      case 16:
        if (!s.mirror) return '‘거울’을 눌러 가운데에 거울을 세워 봐.'
        if (!s.off) return second ? '맨 왼쪽이나 맨 오른쪽의 빛을 짚어 봐.' : '가운데 점선 바로 옆을 톡 짚어 봐.'
        return `${bits(s.off) / 2}쌍이 숨었네. 서로 거울에서 얼마나 떨어져 있지?`
      case 17:
        if (!s.in)
          return s.hide
            ? '초록빛이 다 나갔어. 커튼을 열어 볼까?'
            : '처음 모습이야. 다시 넷이 들어오면 어떻게 될까?'
        return `안에 있는 초록빛은 ${s.in}개야. 하나씩 내보내 봐.`
      case 18:
        return a === 9
          ? '양쪽 판에 빈칸을 하나씩 찾아 봐. 한쪽 판을 눌러도 돼.'
          : '빈칸이 한쪽에 모였어. 빛의 수도 달라졌니?'
      case 19:
        if (s.total === 20) return '빈칸이 없어졌네! 새 빛 하나를 다시 보내 볼까?'
        return second
          ? '‘새 빛 부르기’를 눌러 옮길 때와 비교해 봐.'
          : a === 9
            ? '빈칸이 왼쪽으로 옮겨 왔어. 다시 보내 볼까?'
            : '왼쪽 판을 짚고 빈칸이 어디로 가는지 봐.'
      case 20:
        if (s.total === 19) return '하나를 보냈어. 남은 빛을 다시 묶어 봐.'
        if (s.packed === 3) return '둘 중 한 봉투를 골라 톡!'
        return second ? '‘하나 보내기’를 눌러 봐.' : insight
      case 24:
        if (!s.focus)
          return second ? '봉투 속 빛도 세어서 한 줄을 짚어 봐.' : '봉투 밖의 빛만 보고 한 줄을 짚어 봐.'
        return second
          ? `${s[s.focus]}개를 골랐네. 봉투 하나는 낱개 몇 개지?`
          : `이 줄에는 낱개가 ${s[s.focus] % 10}개야. 다른 줄은 어때?`
      case 28:
        return a === 67
          ? second
            ? '한 층 아래 창문을 짚어 봐.'
            : '바로 오른쪽 창문을 짚어 봐.'
          : `67에서 ${a}로 갔어. 어느 자리 숫자가 바뀌었지?`
      case 29:
        return a === 100
          ? '백 칸이 다 찼네! 마지막에 몇 개를 더했어?'
          : `지금 ${a}개야. 한 개씩도 한 줄씩도 갈 수 있어.`
      case 31:
      case 34: {
        const size = n === 31 ? 10 : 12
        const unit = second ? (n === 31 ? 10 : 3) : 1
        if (s.unit !== unit) return `‘${unit}칸씩’을 눌러 같은 길을 다시 재어 봐.`
        return s.filled * s.unit === size
          ? insight + ' · 두 끝은 그대로일까?'
          : '왼쪽 끝에서 오른쪽 끝까지 손가락으로 쓸어 봐.'
      }
      case 32:
        if (!a)
          return s.focus === 'top'
            ? '노란 리본이 더 길어! 얼마나 더 길까?'
            : '출발선이 맞았어. 오른쪽 끝을 비교해 봐.'
        if (!second && a === 3)
          return s.focus === 'bottom'
            ? '파란 끝이 더 멀리 갔어. 출발선도 같을까?'
            : '오른쪽으로 더 나간 리본을 톡 짚어 봐.'
        return '파란 리본을 잡고 왼쪽 출발선까지 밀어 봐.'
      case 33:
        return !s.tiles && !second
          ? '이미 놓인 타일만 눈으로 하나씩 따라가 봐.'
          : s.tiles === 7
            ? '빈틈이 없어졌네! 처음보다 몇 장 더 놓았지?'
            : insight
      case 35:
        if (s.marked === 63) return '여섯 칸을 다 짚었어. 막대를 밀어도 여섯 칸일까?'
        if (s.marked) return `지금 ${bits(s.marked)}칸을 짚었어. 빈칸을 따라가 봐.`
        return second
          ? `${a}에서 ${a + 6}까지, 눈금 사이를 한 칸씩 짚어 봐.`
          : '막대를 한 칸 밀면 끝의 숫자도 달라질까?'
      case 36:
        if (second && s.angle) return '‘쭉 펴기’를 눌러 두 끝을 멀리 보내 봐.'
        if (s.walk === 7) return '일곱 칸을 걸었어. 길을 구부려도 같을까?'
        if (s.walk !== undefined) return `${s.walk}칸 걸었어. 길을 따라 끝까지 가 봐.`
        return '노란 길 왼쪽에서 시작해 파란 길 끝까지 밀어 봐.'
      case 37:
        return a === 12
          ? '다시 출발점이야! 한 바퀴에 열두 칸을 걸었어.'
          : a
            ? insight + ' · 다음 모퉁이는 어디야?'
            : '초록빛을 잡고 움직이거나 한 칸씩 톡톡!'
      case 38:
        return second
          ? s.tiles === 4095
            ? '바닥 열두 장! 테두리도 열두 칸일까?'
            : `바닥 ${bits(s.tiles)}장. 빈 곳을 손으로 쓸어 봐.`
          : a === 14
            ? '한 바퀴에 열네 칸이야. 안쪽은 어떻게 잴까?'
            : `테두리를 따라 ${a}칸 걸었어. 모서리에서 꺾어 봐.`
      case 39:
        return !a
          ? '별의 자리를 보고 ‘판 돌리기’를 눌러 봐.'
          : a === 1
            ? '판이 돌아갔어. 별과 함께 움직인 타일은 몇 장이지?'
            : '길게 한 줄이 됐어. 둘레도 그대로일까?'
      case 40:
        return !diff ? `${a}칸에서 만났네! 다른 곳에서도 만날까?` : `${diff}칸 차이야. 두 길의 끝을 밀어 봐.`
      case 41:
        if (!diff)
          return second
            ? `${a}개씩 나란해졌어! ‘만나기’와 비교해 봐.`
            : `${a}개씩 나란해졌어! 다른 수로도 맞춰 볼까?`
        return `${diff}개 차이야. ${s.take ? '많은 쪽을 눌러 덜어 봐.' : '적은 쪽을 눌러 더 놓아 봐.'}`
      case 42:
        return s.swap === true
          ? '두 무리가 왼쪽으로 왔네. 접시 높이는 어때?'
          : '‘양쪽 바꾸기’를 눌러 자리를 바꿔 봐.'
      case 43:
        return `${s.swap ? '왼쪽' : '오른쪽'}에 노랑 ${s.r}개, 파랑 ${7 - s.r}개. 합치면 몇 개야?`
      case 44:
      case 45:
        if (!played)
          return second
            ? `가운데를 짚으면 양쪽에서 하나씩 ${s.take ? '줄어들어.' : '늘어나.'}`
            : n === 44
              ? '접시 한쪽만 톡 짚어 봐.'
              : '오른쪽 접시를 한 번씩 짚어 봐.'
        return diff
          ? `${diff}개 차이가 났어. 어느 쪽이 더 무겁지?`
          : `둘 다 ${a}개야. 양쪽을 똑같이 바꾸면 어떻게 될까?`
      case 46:
        if (second && !s.open)
          return s.loose === 3 ? '다시 처음과 같아졌어. 상자 안도 바뀌었을까?' : '‘양쪽 +1’로 한 쌍씩 돌려놔 봐.'
        return ask
      case 47:
        if (!diff) return '여섯씩 만났어! 이제 짝을 기다리는 빛이 없네.'
        if (!played && !second) return '왼쪽 접시를 짚거나 오른쪽으로 하나 끌어 봐.'
        return `${a}개와 ${b}개, 차이는 ${diff}개야. 모두 합치면?`
      case 48:
        return !s.closed && a === b && !second
          ? `${a}쌍이 만났어. ${a === 6 ? '열둘이 다 짝을 찾았네!' : '위쪽 빛을 톡 짚어 봐.'}`
          : ask
      case 49:
        return s.pos === 2
          ? '‘되감기’로 둘을 주기 전으로 가자.'
          : s.pos === 1
            ? `열이 됐어. 받은 ${s.received}개도 돌려주면?`
            : ask
      case 50:
        return ask
      case 51:
      case 52:
        if (!a) return n === 51 ? '빈 곳을 짚어 빛을 하나씩 켜 봐.' : '빈 곳을 한 번씩 두드려 소리를 들어 봐.'
        if (a % 3) return `지금 ${a}번째야. 다음에는 무엇이 올까?`
        return a === 12
          ? '네 묶음이 됐네! 처음 세 자리를 다시 들려줄래?'
          : `${a / 3}묶음이 됐어. 다음 묶음은 어디서 시작할까?`
      case 53:
        return a ? insight : '3에 서 있어. ‘한 걸음’을 누를 때 몇 칸을 건널까?'
      case 54:
        return a === 1 && !s.found ? '물음표에 도착했네. 숫자를 먼저 말하고 ‘눈금 찾기’를 눌러 봐.' : insight
      case 55:
        return a === 1 ? '한 층 더 쌓으면 새 줄은 몇 칸일까?' : `새 줄은 ${a}칸이야. 그 위의 줄과 비교해 봐.`
      case 56:
        if (s.added) return '넷에 파랑 둘이 와서 여섯! ‘가지 나누기’와 비교해 봐.'
        if (a === 3) return '네 갈래에서 둘씩 나와 여덟! 둘만 더할 때와 다르지?'
        return a === 2 ? '끝에 넷이야! 한 번 더 갈라지면 어떻게 될까?' : insight
      case 57:
        return !played ? '왼쪽을 눌러 넣는 수를 바꿔 봐.' : insight + ' 무엇이 늘 같지?'
      case 58:
        if (!s.distance)
          return second ? '이번엔 돌아오지 않고 두 칸만 가 보자.' : '오른쪽으로 네 칸. 어디서 돌아설까?'
        if (!second && a === 6 && s.distance === 4) return '11에 왔어. 여기서 방향을 바꿔 두 칸만 돌아가 봐.'
        if (!second && a === 4 && s.distance === 2) return '벌써 9야. 11까지 갔다가 두 칸 돌아와 볼까?'
        if (second && a === 4 && s.distance === 2) return '2칸 걸어서 9에 왔어. ‘만나기’와 비교해 봐.'
        return `모두 ${s.distance}칸 걸었어. 지금 위치는 ${5 + a}.`
      case 59:
        return a === 5 ? `${7 + s.origin}에서 세 칸이면 열둘! 다른 쪽에서 오면?` : insight
    }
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
          <button id="compare">겹쳐 보기</button>
          <button id="undoInk" aria-label="마지막 획 지우기">한 획 뒤로</button>
          <button id="rub">다 지우기</button><button id="clear">그리기 끝</button>
        </div>
      </div>
      <button id="giveName" hidden>이름 열어 보기</button>
      <div id="symbol" aria-live="polite" hidden>하나　1</div>
      <p id="current" aria-live="polite" hidden></p>
      <p id="tip" role="status"></p><p id="more" hidden></p>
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
        <p>한 문장을 들려주고 기다려 주세요. 손짓도 답이에요. ‘떠올리기’에서 예상한 모습을 그리고 원래 그림과 겹쳐 보세요.</p>
        ${comparisons.has(n) ? '<p>메뉴에서 ‘만나기’와 ‘말 바꾸기’를 번갈아 눌러 두 그림을 비교해 보세요.</p>' : ''}
        <p>‘다음’을 누르기 전까지 마음껏 놀 수 있어요. 소리 버튼을 누르면 기기의 한국어 음성이 문장을 읽어요.</p>
        <p>진도는 이 브라우저에 저장돼요. 수업 지도에서 옮길 수 있어요. 아이가 쓴 글과 그림은 저장하지 않아요.</p>
      </details>`
    const $ = (selector) => root.querySelector(selector)
    const buttons = Array.from($('.language-steps').children)
    const say = $('#say'),
      draft = $('#draft'),
      paper = $('.paper')
    let reportTimer
    const report = (text) => {
      clearTimeout(reportTimer)
      if (text) reportTimer = setTimeout(() => report(''), 4000)
      $('.voice-status').textContent = text
      $('.voice-status').hidden = !text
    }
    draft.value = drafts.get(n) || ''
    draft.oninput = () => drafts.set(n, draft.value)
    $('.restore').textContent = '처음 그림'
    let part = 0,
      board,
      insight,
      ask,
      played
    function tipText() {
      if (root.classList.contains('drawing')) {
        return first ? '빛이 있던 자리에 점을 콕 찍어 봐.' : '떠오른 그림을 그려 봐. 점은 톡, 선은 쭉!'
      }
      if (root.classList.contains('overlay')) {
        if (!$('.sketch-surface polyline'))
          return first && board.hidden
            ? '구름을 톡 짚어 빛이 있던 곳을 확인해 봐.'
            : '머릿속 그림과 같은지 확인해 봐.'
        if (first && board.hidden) return '구름을 톡 짚어 봐. 네 점과 빛이 만날까?'
        return first
          ? '빛이 있던 곳과 네가 그린 곳을 비교해 봐.'
          : '초록색이 네 그림이야. 원래 그림을 움직여 비교해 봐.'
      }
      if (part === story) return '혼자라면 네 말대로 그림을 바꿔 봐.'
      if (part === prediction) return '그림을 만져 확인하거나 ‘떠올리기’를 다시 눌러 봐.'
      if (first) {
        if (!board.lights.length) return '깜깜한 곳을 손끝으로 톡 짚어 봐.'
        if (board.hidden) return '빛이 숨어 있어. 구름을 톡 짚어 봐.'
        if (part === 0) return '빛을 데리고 밤하늘을 걸어 봐.'
        if (part === 2) return '찾았다! 다른 곳으로 옮겨서 또 숨겨 봐.'
        return '빛 위에 손을 올리고 천천히 밀어 봐.'
      }
      if (part === reading) return '위의 예문과 지금 그림이 같을까? 직접 바꿔 봐.'
      return respond(n, board, part === 1, played, insight, ask)
    }
    function updateTip() {
      const text = tipText()
      const tip = $('#tip')
      if (tip.textContent !== text) tip.textContent = text
      tip.classList.toggle('noticed', played && part < prediction)
      paper.setAttribute('aria-label', text)
      if (first && part === 0) {
        const line = board.hidden
          ? '빛이 어디 갔을까?'
          : board.lights.length
            ? '반짝! 어디까지 따라올까?'
            : lesson.a
        if (say.textContent !== line) say.textContent = line
      }
    }
    function describe(s, summary, question, changed) {
      board = s
      insight = summary
      ask = question
      played = changed
      root.classList.toggle('answering', played)
      if (!first && $('#current').textContent !== '지금 그림  ·  ' + insight)
        $('#current').textContent = '지금 그림  ·  ' + insight
      updateTip()
    }
    const game = touchStory.mount(n, lesson.seed, stage, describe)
    const draw = sketch(root, paper, updateTip)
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
      // Keep the changed word visible while the child compares the pictures.
      const word = lesson.emphasis?.[k]
      if (word && questions[k].includes(word)) {
        const span = document.createElement('span')
        const mark = document.createElement('mark')
        const index = questions[k].indexOf(word)
        mark.textContent = word
        span.append(questions[k].slice(0, index), mark, questions[k].slice(index + word.length))
        say.replaceChildren(span)
      }
      $('#symbol').hidden = true
      $('#giveName').hidden = !(first && k === reading)
      $('#current').hidden = first || k !== reading
      $('#more').textContent = (first && firstHints[k]) || lesson.hint
      $('#more').hidden = true
      $('#help').setAttribute('aria-expanded', 'false')
      $('#own').hidden = k !== story
      draft.hidden = false
      $('#hide').textContent = '내 말 가리기'
      $('#prev').disabled = k === 0
      $('#advance span').textContent = labels[k + 1] ? '다음' : following() ? labelNext() : '수업 지도'
      $('#advance').setAttribute(
        'aria-label',
        labels[k + 1] ? '다음 · ' + labels[k + 1] : $('#advance span').textContent,
      )
      if (k < 2 && comparisons.has(n)) game.selectBranch(k, k === 1 ? secondStart(n, board) : {})
      if (k < 2 && continuations[n]) game.setOpening(k === 1 ? continuations[n] : {})
      if (first && k === 0) game.setOpening({})
      if (first && k > 0) game.revealLight(k === 2 || k === prediction)
      draw(k === prediction ? 'draw' : null)
      root.classList.remove('answering')
      root.dataset.part = k === reading ? 'read' : k === story ? 'tell' : k === prediction ? 'draw' : 'play'
    }
    buttons.forEach((b, i) => (b.onclick = () => change(i)))
    $('#advance').onclick = (event) => {
      // Burst taps on the same physical spot should trigger one navigation.
      if (event.detail) {
        const gap = event.timeStamp - lastAdvance
        lastAdvance = event.timeStamp
        if (gap < 500) return
      }
      if (part < story) change(part + 1)
      else if (following()) next()
      else openMap()
    }
    $('#prev').onclick = () => {
      if (part > 0) change(part - 1)
    }
    $('#talk').onclick = () =>
      listen(
        (part === story && !draft.hidden && draft.value.trim()) ||
          [
            say.textContent,
            part === reading && !first ? $('#current').textContent : $('#tip').textContent,
            !$('#more').hidden && $('#more').textContent,
          ]
            .filter(Boolean)
            .join(' '),
        report,
      )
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
