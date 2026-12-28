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
      : ['만나기', '말 바꾸기', '떠올리기', '읽어 보기', words.has(n) ? '말 만들기' : '내 이야기']
  const size = (n) => names(n).length
  // 1강에서 화면이 하는 말. 나머지는 language-data.js와 words.js에 있다.
  const first = {
    hide: '구름 뒤에 쏙! 빛은 어디 있을까?',
    count: '빛이 몇 개야? 손가락으로 보여 줘.',
    gone: '빛이 어디 갔지?',
    came: '반짝! 빛이 왔어.',
    dark: '깜깜한 곳을 톡 짚어 봐.',
    cloud: '구름을 톡 짚어 봐.',
    move: '빛을 잡고 옮겨 봐.',
    push: '빛을 잡고 천천히 밀어 봐.',
    found: '찾았다! 또 숨겨 볼까?',
    named: '어디로 가도 하나야.',
    naming: '하나. 일이라고도 읽어.',
  }
  // ‘떠올리기’에서 그리고 겹쳐 볼 때 하는 말. 60강이 함께 쓴다.
  const sketching = {
    dot: '빛이 있던 자리에 점을 콕 찍어 봐.',
    draw: '떠오른 그림을 그려 봐. 점은 톡, 선은 쭉!',
    check: '머릿속 그림과 같은지 확인해 봐.',
    checkCloud: '구름을 톡 짚어 빛이 있던 곳을 확인해 봐.',
    meet: '구름을 톡 짚어 봐. 점과 빛이 만날까?',
    compareSpot: '빛이 있던 곳과 네가 그린 곳을 비교해 봐.',
    compare: '초록색이 네 그림이야. 원래 그림을 움직여 비교해 봐.',
    again: '그림을 만져 확인하거나 ‘떠올리기’를 다시 눌러 봐.',
    alone: '혼자라면 네 말대로 그림을 바꿔 봐.',
  }
  const firstHints = [
    '아무 데나 톡 짚어 봐.',
    '빛을 잡고 천천히 밀어 봐. 처음 자리도 살펴봐.',
    '빛이 숨은 자리를 짚어 봐.',
    '빛이 있던 자리에 점을 찍고 그림을 겹쳐 봐.',
  ]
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
    2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 23, 25, 26, 28, 29, 35, 37, 40, 41, 44, 45, 48, 53, 58, 59, 60,
  ])
  function secondStart(n, s) {
    if (words.second[n]) return words.second[n](s)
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
    if (words.has(n)) return words.respond(n, s, second, played)
    if (bundleStarts[n]) return bundles(n, s, second, played)
    const { a, b } = s
    const bits = (value) => value.toString(2).replaceAll('0', '').length
    const diff = Math.abs(a - b)
    switch (n) {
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
        if (s.unit !== unit) return `‘${voice.count(unit)} 칸씩’을 눌러 같은 길을 다시 재어 봐.`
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

  let leaving, current
  function mount(n) {
    const opener = n === 1
    // Lessons 2–10 read the live picture instead of a fixed example.
    const early = words.has(n)
    const lesson = languageData[n - 1]
    const labels = names(n)
    const questions = opener
      ? [
          lesson.a,
          lesson.b,
          first.hide,
          lesson.ask,
          first.count,
          lesson.make,
        ]
      : [lesson.a, lesson.b, lesson.ask, lesson.model, lesson.make]
    const prediction = labels.length - 3,
      reading = labels.length - 2,
      story = labels.length - 1
    const root = document.createElement('section')
    root.className =
      'language' + (n <= 2 ? ' sky-lesson' : balance.includes(n) ? ' scale-lesson' : '') + (early ? ' early' : '')
    stage.replaceChildren(root)
    root.innerHTML = `
      <div class="chip">${opener ? '' : '<b>' + n + '강</b>'}${DATA[n].title}</div>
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
        <svg id="tell-board" viewBox="0 0 700 320" preserveAspectRatio="xMidYMax meet" role="img" hidden></svg>
      </div>
      <div id="tell-cards" role="group" aria-label="말 카드" hidden></div>
      <button id="giveName" hidden>이름 열어 보기</button>
      <div id="cards" hidden></div>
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
      <div id="speak"></div>
      <p class="voice-status" role="status" hidden></p>
      <details><summary>함께 보는 어른에게</summary>
        <p>${lesson.watch}</p>
        <p>한 문장을 들려주고 기다려 주세요. 손짓도 답이에요. ‘떠올리기’에서 예상한 모습을 그리고 원래 그림과 겹쳐 보세요.</p>
        ${comparisons.has(n) ? '<p>메뉴에서 ‘만나기’와 ‘말 바꾸기’를 번갈아 눌러 두 그림을 비교해 보세요.</p>' : ''}
        <p>‘다음’을 누르기 전까지 마음껏 놀 수 있어요. 화면이 바뀌면 문장을 저절로 들려줘요. 소리 버튼을 누르면 다시 들려주고, 메뉴에서 저절로 들려주기를 끌 수 있어요. 들려주는 목소리는 AI로 만든 음성이에요.</p>
        <p>진도는 이 브라우저에 저장돼요. 수업 지도에서 옮길 수 있어요. 아이가 쓴 글과 그림, 녹음한 목소리는 저장하지 않아요.</p>
      </details>`
    const $ = (selector) => root.querySelector(selector)
    const buttons = Array.from($('.language-steps').children)
    const say = $('#say'),
      draft = $('#draft'),
      paper = $('.paper'),
      cards = $('#cards')
    let reportTimer, teller, leaveVoice, speaking, told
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
        return opener ? sketching.dot : sketching.draw
      }
      if (root.classList.contains('overlay')) {
        if (!$('.sketch-surface polyline'))
          return opener && board.hidden
            ? sketching.checkCloud
            : sketching.check
        if (opener && board.hidden) return sketching.meet
        return opener
          ? sketching.compareSpot
          : sketching.compare
      }
      if (part === story) return early ? '' : sketching.alone
      if (part === prediction) return sketching.again
      if (opener) {
        if (!board.lights.length) return first.dark
        if (board.hidden) return first.cloud
        if (part === 0) return first.move
        if (part === 2) return first.found
        return first.push
      }
      if (part === reading) return early ? '' : '위의 말과 지금 그림이 같을까? 직접 바꿔 봐.'
      return respond(n, board, part === 1, played, insight, ask)
    }
    function updateTip() {
      const text = tipText()
      const tip = $('#tip')
      if (tip.textContent !== text) tip.textContent = text
      tip.classList.toggle('noticed', played && part < prediction)
      // Say the answer once the hands have come to rest, and only when it is new.
      clearTimeout(speaking)
      const exploring = root.classList.contains('exploring')
      const line = exploring ? now() : part < prediction ? text : ''
      if (played && line && line !== told)
        speaking = setTimeout(() => {
          told = line
          voice.auto(line)
        }, 650)
      paper.setAttribute('aria-label', text)
      if (opener && part === 0) {
        const line = board.hidden
          ? first.gone
          : board.lights.length
            ? first.came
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
      if (!opener && $('#current').textContent !== '지금 그림  ·  ' + insight)
        $('#current').textContent = '지금 그림  ·  ' + insight
      if (early && part === reading) readPicture(changed)
      updateTip()
    }
    // The words and the sum always belong to the picture that is on the board now.
    let shown
    function readPicture(changed) {
      const { say: line, eq } = words.read(n, board)
      const key = line + words.written(eq)
      if (key === shown) return
      shown = key
      say.textContent = line
      words.strip(cards, n, { eq, name: true, sign: true }, $('.field'))
      clearTimeout(speaking)
      if (changed) speaking = setTimeout(() => voice.auto(line + ' ' + words.written(eq)), 500)
    }
    // Later lessons keep their example, with the sum set apart from the sentence.
    function readExample() {
      const text = questions[reading]
      const at = text.search(/(?:[\d?]+ [+−÷=] )+[\d?]+(?:, (?:[\d?]+ [+−÷=] )+[\d?]+)*$/)
      if (at > 0) {
        const sum = document.createElement('span')
        sum.className = 'formula'
        sum.textContent = text.slice(at)
        say.replaceChildren(text.slice(0, at), sum)
      }
      const known = words.signs[n],
        name = words.numberFor(n) !== undefined
      if (known || name) words.strip(cards, n, { name, sign: Boolean(known) })
      cards.hidden = !(known || name)
    }
    const game = touchStory.mount(n, lesson.seed, stage, describe)
    const draw = sketch(root, paper, updateTip)
    function change(k) {
      clearTimeout(speaking)
      report('')
      part = k
      told = shown = null
      teller?.leave()
      teller = null
      leaveVoice?.()
      leaveVoice = null
      const r = rec()
      if (r.part !== k) {
        r.part = k
        persist()
      }
      buttons.forEach((b, i) => b.setAttribute('aria-current', i === k ? 'step' : 'false'))
      $('.vocabulary').hidden = opener && k === 0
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
      cards.hidden = !(early && (k === reading || k === story))
      cards.replaceChildren()
      $('#tell-board').toggleAttribute('hidden', !(early && k === story))
      $('#tell-cards').hidden = !(early && k === story)
      $('#giveName').hidden = !(opener && k === reading)
      $('#current').hidden = opener || early || k !== reading
      $('#more').textContent = (opener && firstHints[k]) || lesson.hint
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
      if (early) {
        // Every step opens on a picture that answers its own sentence.
        const setup = k === 0 ? {} : k === 1 ? secondStart(n, board) : (k === prediction ? words.imagined : words.opening)[n]
        // ‘둘을 숨겨’와 ‘둘만 보여’는 같은 다섯을 두고 하는 말이라 아이가 만든 그림을 그대로 이어 간다.
        if (k !== story) game.selectBranch(n === 5 && k === 1 ? 0 : k, setup)
      } else if (k < 2 && comparisons.has(n)) game.selectBranch(k, k === 1 ? secondStart(n, board) : {})
      if (k < 2 && continuations[n]) game.setOpening(k === 1 ? continuations[n] : {})
      if (opener && k === 0) game.setOpening({})
      if (opener && k > 0) game.revealLight(k === 2 || k === prediction)
      draw(k === prediction ? 'draw' : null)
      root.classList.remove('answering')
      root.dataset.part = k === reading ? 'read' : k === story ? 'tell' : k === prediction ? 'draw' : 'play'
      if (early && k === reading) readPicture()
      else if (k === reading && !opener) readExample()
      if (k === story) {
        if (early) {
          teller = words.teller(n, {
            ask: questions[story],
            say,
            board: $('#tell-board'),
            options: $('#tell-cards'),
            strip: (eq, picture) => words.strip(cards, n, { eq }, picture),
          })
        }
        leaveVoice = voice.recorder($('#speak'))
      }
      voice.auto(heard())
    }
    // While the hands play without any text, this is the sentence for the picture.
    const now = () => (early ? words.tell(n, board) : insight)
    // What the listen button reads: the sentence, then what the picture says now.
    function heard(more) {
      if (teller) return (more ? '' : questions[story] + ' ') + teller.text()
      if (early && part === reading) {
        const { say: line, eq } = words.read(n, board)
        return line + ' ' + words.written(eq)
      }
      const text = part === reading && !opener ? questions[reading] : say.textContent
      if (!more) return text
      return voice.join(
        text,
        part === reading && !opener ? $('#current').textContent : played ? $('#tip').textContent : '',
        !$('#more').hidden && $('#more').textContent,
      )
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
      voice.say((part === story && !draft.hidden && draft.value.trim()) || heard(true), report)
    $('#giveName').onclick = () => {
      $('#giveName').hidden = true
      cards.hidden = false
      words.strip(cards, n, { name: true })
      say.textContent = first.named
      voice.auto(first.naming)
    }
    $('#hide').onclick = () => {
      draft.hidden = !draft.hidden
      $('#hide').textContent = draft.hidden ? '내 말 보기' : '내 말 가리기'
    }
    change(labels[rec().part] ? rec().part : 0)
    current = {
      now,
      say: () => voice.auto(heard()),
      hear: (text) => voice.say(text, report),
      // From free play into the words: the same sentence starts again on a fresh picture.
      resume() {
        $('.restore').click()
        told = null
        clearTimeout(speaking)
        voice.auto(heard())
      },
    }
    leaving = () => {
      clearTimeout(speaking)
      teller?.leave()
      leaveVoice?.()
    }
  }
  function leave() {
    leaving?.()
    leaving = current = null
    voice.stop()
  }
  return {
    mount,
    leave,
    now: () => current?.now() || '',
    say: () => current?.say(),
    hear: (text) => current?.hear(text),
    resume: () => current?.resume(),
    clear: () => drafts.clear(),
    progress,
    units,
    size,
    lines: [...Object.values(first), ...firstHints, ...Object.values(sketching)],
  }
})()
