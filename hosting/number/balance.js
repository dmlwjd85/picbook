// Six small discoveries per story. The fourth column seeds the very same
// model used for the illustration, free manipulation and "원래 그림".
const balance = (() => {
  const lessons = {
    41: [
      [
        '두 줄로 선 빛들이 저울에 올라왔어. 빛 하나의 무게는 모두 같아.',
        '넷과 셋, 어느 접시가 더 내려갔니?',
        '접시를 톡 눌러 빛을 놓아 봐',
        { a: 4, b: 3 },
      ],
      [
        '노란빛과 파란빛이 하나씩 짝을 지었어.',
        '짝을 못 만난 빛은 어디에 몇 개 남았니?',
        '가벼운 쪽에 하나를 불러 봐',
        { a: 4, b: 3, pairs: true },
      ],
      [
        '오른쪽으로 친구 하나가 왔어. 접시 높이가 나란해졌네.',
        '넷과 넷에서 한쪽에만 하나 더 놓으면?',
        '한쪽만 무겁게 만들어 봐',
        { a: 4, b: 4 },
      ],
      [
        '처음처럼 왼쪽 넷, 오른쪽 셋이야. 새로 올 친구가 없대.',
        '어느 쪽에서 하나를 덜면 나란해질까?',
        '빛을 톡 눌러 하나를 덜어 봐',
        { a: 4, b: 3, take: true },
      ],
      [
        '셋과 셋도 나란하네. 아까는 넷과 넷이었지.',
        '양쪽에 몇 개씩 있어야 저울이 반듯해질까?',
        '이번에는 다섯씩 맞춰 봐',
        { a: 3, b: 3 },
      ],
      [
        '별빛이 바뀌어 왼쪽엔 다섯, 오른쪽엔 셋이 남았어.',
        '더 놓는 길과 덜어 내는 길을 모두 찾을 수 있니?',
        '두 가지 방법으로 균형을 찾아 봐',
        { a: 5, b: 3, pairs: true },
      ],
    ],
    42: [
      [
        '다섯과 다섯이 나란히 앉았어. 오른쪽 친구들은 두 무리가 되고 싶대.',
        '갈라져 앉으면 저울이 기울까?',
        '오른쪽 빛을 두 무리로 나눠 봐',
        { total: 5, r: 0 },
      ],
      [
        '오른쪽은 노랑 둘과 파랑 셋으로 나뉘었어.',
        '한 줄로 앉은 다섯과 무게가 같을까?',
        '빛을 밀어 색깔별로 나눠 봐',
        { total: 5, r: 2 },
      ],
      [
        '나란한 두 줄 사이에 짧은 선 두 개가 나타났어. 이 표시는 ‘같다’라고 읽어.',
        '5 = 2 + 3을 양쪽 그림과 함께 읽어 볼래?',
        '두 접시의 자리를 바꿔 봐',
        { total: 5, r: 2, formula: true },
      ],
      [
        '두 무리가 왼쪽으로, 다섯이 오른쪽으로 자리를 바꿨어.',
        '2 + 3 = 5도 같은 이야기일까?',
        '양쪽을 다시 바꿔 봐',
        { total: 5, r: 2, swap: true, formula: true },
      ],
      [
        '이번엔 하나와 넷이 나란히 앉았어.',
        '다섯을 만드는 다른 두 무리는 또 어떤 모습일까?',
        '둘로 나누는 자리를 옮겨 봐',
        { total: 5, r: 1, formula: true },
      ],
      [
        '한쪽에 여섯, 다른 쪽에 넷과 둘이 모였어.',
        '그림을 가리고 양쪽을 바꿔서 말해 줄래?',
        '여섯을 여러 방법으로 나눠 봐',
        { total: 6, r: 4, formula: true },
      ],
    ],
    43: [
      [
        '두 접시에 일곱씩 올라왔어. 양쪽 모두 노랑 넷과 파랑 셋이야.',
        '오른쪽에서 파랑 하나만 노랑 무리로 건너가면?',
        '오른쪽 파란빛을 노란빛 쪽으로 밀어 봐',
        { total: 7, l: 4, r: 4 },
      ],
      [
        '오른쪽 노랑이 하나 늘었어. 새로 온 빛은 없어.',
        '그만큼 어느 무리에서 하나가 줄었니?',
        '색이 바뀌는 자리를 움직여 봐',
        { total: 7, l: 4, r: 5 },
      ],
      [
        '한쪽은 넷과 셋, 다른 쪽은 다섯과 둘이야.',
        '두 접시가 왜 그대로 나란할까?',
        '한쪽만 다시 나눠 봐',
        { total: 7, l: 4, r: 5, formula: true },
      ],
      [
        '오른쪽 파랑이 딱 하나 남았어.',
        '그 하나도 노랑이 되면 일곱은 어떻게 될까?',
        '파랑을 모두 노랑으로 바꿔 봐',
        { total: 7, l: 4, r: 6, formula: true },
      ],
      [
        '오른쪽은 일곱이 한 무리가 됐어.',
        '노랑에서 셋을 돌려보내면 처음의 모습이 될까?',
        '넷과 셋으로 되돌려 봐',
        { total: 7, l: 4, r: 7, formula: true },
      ],
      [
        '양쪽 모두 일곱인데, 양쪽의 색 배치는 달라.',
        '네가 만든 두 모습 사이에 어떤 기호를 놓을까?',
        '두 접시를 서로 다르게 나눠 봐',
        { total: 7, l: 2, r: 5, formula: true },
      ],
    ],
    44: [
      [
        '두 접시에서 빛이 두 개씩 떠났어. 다섯과 다섯이 남았네.',
        '왼쪽에만 하나를 얹으면 어떻게 될까?',
        '왼쪽부터 하나를 불러 봐',
        { a: 5, b: 5 },
      ],
      [
        '왼쪽은 여섯, 오른쪽은 아직 다섯이야.',
        '나중에 온 친구는 어느 쪽에 앉아야 할까?',
        '기울어진 저울을 맞춰 봐',
        { a: 6, b: 5 },
      ],
      [
        '다시 다섯씩 놓았어. 이번에는 두 친구가 동시에 올 거래.',
        '하나씩 양쪽에 함께 올라가면 저울은 움직일까?',
        '가운데를 톡 눌러 양쪽에 하나씩',
        { a: 5, b: 5, paired: true },
      ],
      [
        '한 쌍이 올라가서 양쪽 모두 여섯이 됐어.',
        '한 쌍이 더 오면 한쪽에 몇 개씩 있을까?',
        '한 쌍을 더 불러 봐',
        { a: 6, b: 6, paired: true },
      ],
      [
        '양쪽이 일곱씩이야. 처음보다 두 개씩 늘었어.',
        '양쪽에 똑같이 더하면 무엇이 그대로 남니?',
        '양쪽에 하나씩 더해 봐',
        { a: 7, b: 7, paired: true, formula: true },
      ],
      [
        '이번엔 여섯과 넷으로 시작해. 두 개 차이가 나네.',
        '여기에 똑같이 더해도 두 개 차이가 날까?',
        '차이를 보며 양쪽에 더해 봐',
        { a: 6, b: 4, paired: true, pairs: true },
      ],
    ],
    45: [
      [
        '양쪽에 여덟씩 모였어. 친구들이 집으로 돌아갈 시간이야.',
        '오른쪽에서만 하나가 가면 어느 쪽이 내려갈까?',
        '오른쪽 빛 하나를 보내 봐',
        { a: 8, b: 8, take: true },
      ],
      [
        '오른쪽에서 셋이 떠나고 다섯이 남았어.',
        '왼쪽에서 몇 개를 보내야 균형이 돌아올까?',
        '왼쪽에서도 하나씩 보내 봐',
        { a: 8, b: 5, take: true, pairs: true },
      ],
      [
        '모두 돌아와 여덟씩이야. 이번에는 둘이 짝지어 떠난대.',
        '한 쌍이 떠나면 몇 개씩 남을까?',
        '가운데를 눌러 한 쌍씩 보내 봐',
        { a: 8, b: 8, take: true, paired: true },
      ],
      [
        '두 쌍이 떠나서 여섯씩 남았어.',
        '한 쌍이 더 떠나도 접시 높이는 같을까?',
        '한 쌍 더 보내 봐',
        { a: 6, b: 6, take: true, paired: true },
      ],
      [
        '여덟에서 셋씩 덜었더니 다섯씩 남았어.',
        '거꾸로 세 쌍을 부르면 어디로 돌아갈까?',
        '양쪽에 하나씩 돌려놓아 봐',
        { a: 5, b: 5, paired: true, formula: true },
      ],
      [
        '이제 두 접시에 하나씩만 남았어.',
        '마지막 한 쌍까지 떠나면 빈 접시 둘도 같을까?',
        '마지막 두 빛을 함께 보내 봐',
        { a: 1, b: 1, paired: true, take: true },
      ],
    ],
    46: [
      [
        '상자 껍데기는 무게가 없어. 안에 든 빛과 바깥의 세 빛이 아홉과 나란해.',
        '상자를 열기 전에 안을 알아낼 수 있을까?',
        '양쪽에서 보이는 빛만 덜어 봐',
        { secret: 6, loose: 3 },
      ],
      [
        '양쪽에서 하나씩 덜었어. 뚜껑은 그대로 닫혀 있어.',
        '상자 안의 빛도 줄었을까?',
        '한 쌍을 더 보내 봐',
        { secret: 6, loose: 2 },
      ],
      [
        '남은 건 상자와 하나, 맞은편엔 일곱이야.',
        '마지막 한 쌍을 덜면 무엇과 무엇이 같아질까?',
        '바깥의 마지막 빛을 짚어 봐',
        { secret: 6, loose: 1 },
      ],
      [
        '왼쪽엔 상자만 있어. 오른쪽에는 여섯이 남았어.',
        '상자를 열면 몇 개가 보여야 할까?',
        '상자를 눌러 확인해 봐',
        { secret: 6, loose: 0 },
      ],
      [
        '상자 안에 여섯이 있었어. 처음의 세 쌍을 돌려놓아 보자.',
        '여섯과 셋을 모으면 다시 아홉이 될까?',
        '한 쌍씩 되돌려 봐',
        { secret: 6, loose: 0, open: true },
      ],
      [
        '새 상자가 왔어. 이번엔 상자와 둘이 일곱과 나란해.',
        '눈으로 두 쌍만 가리면 무엇이 남을까?',
        '상자 속을 먼저 짐작해 봐',
        { secret: 5, loose: 2 },
      ],
    ],
    47: [
      [
        '이번엔 여덟과 넷이야. 밖에서는 빛이 오지도, 떠나지도 않아.',
        '짝을 못 찾은 빛이 몇 개일까?',
        '왼쪽에서 오른쪽으로 하나 건네 봐',
        { a: 8, b: 4, pairs: true },
      ],
      [
        '하나가 건너가니 일곱과 다섯이 됐어.',
        '하나만 옮겼는데 차이는 왜 둘이나 줄었을까?',
        '방금 건너간 빛을 다시 보내 봐',
        { a: 7, b: 5, pairs: true },
      ],
      [
        '왼쪽은 하나가 줄고 오른쪽은 하나가 늘었지.',
        '한 번 더 건네면 누가 짝을 만날까?',
        '남은 두 빛에 주목해 봐',
        { a: 7, b: 5, pairs: true, formula: true },
      ],
      [
        '여섯과 여섯. 두 번 건넸더니 열둘이 모두 짝을 만났어.',
        '여기서 한 번 더 건네면 어디가 내려갈까?',
        '나란한 저울을 살짝 기울여 봐',
        { a: 6, b: 6, pairs: true },
      ],
      [
        '이번엔 다섯과 일곱이야. 내려간 쪽이 바뀌었어.',
        '한 번만 움직여서 다시 균형을 찾을 수 있니?',
        '무거운 쪽의 빛을 옮겨 봐',
        { a: 5, b: 7, pairs: true },
      ],
      [
        '아홉과 셋으로 다시 나눴어. 모두 열둘인 건 그대로야.',
        '차이가 여섯이면 몇 번 건네야 할까?',
        '몇 번 옮겼는지 세어 봐',
        { a: 9, b: 3, pairs: true },
      ],
    ],
    48: [
      [
        '열두 빛이 두 상자 위에서 기다려. 빈 상자는 무게가 없어.',
        '한쪽에만 빛을 하나 넣으면 어떻게 될까?',
        '한쪽 상자를 톡 눌러 봐',
        { a: 0, b: 0 },
      ],
      [
        '한 친구가 왼쪽 상자에 들어갔어.',
        '두 상자의 무게를 맞추려면 다음 친구는 어디로 갈까?',
        '가벼운 상자에 하나 넣어 봐',
        { a: 1, b: 0 },
      ],
      [
        '하나씩 들어갔어. 아직 열 개가 기다려.',
        '한 쌍에서 하나씩 나누면 계속 나란할까?',
        '위에서 기다리는 빛을 톡 눌러 봐',
        { a: 1, b: 1 },
      ],
      [
        '두 상자에 다섯씩 들어갔어. 마지막 두 친구가 남았네.',
        '둘 다 같은 상자에 넣었다가 하나만 건너가면?',
        '빛을 반대편 상자로 끌어 봐',
        { a: 5, b: 5 },
      ],
      [
        '여섯씩 나눠 담았어. 이제 밖에는 하나도 없어.',
        '상자를 닫아도 한쪽에 몇 개씩인지 떠오르니?',
        '두 상자를 닫았다 열어 봐',
        { a: 6, b: 6 },
      ],
      [
        '같은 무게의 두 상자에 열둘이 모두 들어 있어.',
        '한 쌍씩 꺼내면 모두 몇 번에 두 상자가 빌까?',
        '열어서 하나씩 꺼내 봐',
        { a: 6, b: 6, closed: true },
      ],
    ],
    49: [
      [
        '빛을 다시 모아 이야기를 만들었어. 셋을 받고 둘을 줬더니 여덟이야.',
        '맨 처음을 찾으려면 어떤 일부터 되돌릴까?',
        '마지막 장면에서 왼쪽으로 밀어 봐',
        { pos: 2, seen: 4 },
      ],
      [
        '마지막에 건넨 두 친구를 다시 불러오자.',
        '여덟 옆에 둘이 돌아오면 몇 개일까?',
        '끝에서 한 장면만 되감아 봐',
        { pos: 2, seen: 4, mark: true },
      ],
      [
        '둘을 주기 직전에는 열이었어. 그 전에 세 친구가 왔지.',
        '그 세 친구만 돌려보내면 처음엔 몇 개였을까?',
        '세 빛이 오기 전으로 돌아가 봐',
        { pos: 1, seen: 6 },
      ],
      [
        '처음엔 일곱이었어. 찾은 이야기를 앞으로 돌려 보자.',
        '일곱에 셋이 오면 어떤 장면이 나타날까?',
        '오른쪽으로 한 장면씩 밀어 봐',
        { pos: 0, seen: 1 },
      ],
      [
        '일곱에서 열이 됐어. 마지막 사건이 하나 남았어.',
        '두 빛을 보내면 우리가 본 끝과 같아질까?',
        '마지막 장면을 찾아 봐',
        { pos: 1, seen: 3 },
      ],
      [
        '일곱, 열, 여덟. 처음부터 끝까지 이어졌어.',
        '두 번째 장면을 가리고도 앞뒤에서 찾을 수 있니?',
        '가운데 빈 장면을 짚어 봐',
        { pos: 2, seen: 5 },
      ],
    ],
    50: [
      [
        '같은 수가 든 주머니 둘과 낱개 둘이 열두 빛과 나란해. 천은 무게가 없어.',
        '주머니를 열지 않고 무엇부터 덜어 볼까?',
        '양쪽에서 한 쌍씩 덜어 봐',
        { secret: 5, loose: 2 },
      ],
      [
        '낱개 하나와 주머니 둘이 열하나와 같아.',
        '한 쌍을 더 덜면 무엇과 무엇이 남을까?',
        '남은 낱개를 톡 눌러 봐',
        { secret: 5, loose: 1 },
      ],
      [
        '이제 두 주머니만 남았어. 건너편에는 열 개야.',
        '빛 열 개를 두 주머니 몫으로 어떻게 나눌까?',
        '오른쪽 빛을 두 줄에 나눠 봐',
        { secret: 5, loose: 0 },
      ],
      [
        '두 줄에 넷씩 놓았어. 아직 두 개가 기다려.',
        '둘을 한 줄에 하나씩 놓으면 한 주머니 몫은?',
        '오른쪽 마지막 한 쌍을 나눠 봐',
        { secret: 5, loose: 0, split: 4 },
      ],
      [
        '두 줄에 다섯씩 놓였어. 주머니 속도 그런지 확인해 보자.',
        '양쪽에 둘씩 돌려놓으면 처음의 열둘로 돌아갈까?',
        '주머니를 열고 둘씩 돌려놓아 봐',
        { secret: 5, loose: 0, split: 5 },
      ],
      [
        '마지막 손님은 주머니 둘과 낱개 하나야. 이번엔 아홉과 같아.',
        '한 주머니의 빛을 찾은 방법을 친구에게 들려줄래?',
        '덜고 나누고 다시 확인해 봐',
        { secret: 4, loose: 1 },
      ],
    ],
  }
  const includes = (n) => Object.hasOwn(lessons, n)
  const gold = '#ffda8c',
    sky = '#90dcff',
    jade = '#8eead2',
    rose = '#ffac94',
    violet = '#cabaff'
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
  const compare = (a, b) => (a === b ? '=' : a > b ? '>' : '<')
  const words = (a, b) =>
    a === b ? '양쪽이 나란해.' : (a > b ? '왼쪽' : '오른쪽') + '이 ' + Math.abs(a - b) + '개 더 많아.'
  const move = (s, k, v, cap = 12) => {
    s[k] = clamp(s[k] + v, 0, cap)
  }
  const side = (x) => (x < 350 ? 'a' : 'b')
  const other = (k) => (k === 'a' ? 'b' : 'a')
  function transfer(s, from) {
    if (!s[from] || s[other(from)] >= 12) return
    s[from]--
    s[other(from)]++
  }
  function both(s, d) {
    if (Math.min(s.a, s.b) + d < 0 || Math.max(s.a, s.b) + d > 12) return
    s.a += d
    s.b += d
  }
  const swap = (s) => {
    ;[s.a, s.b] = [s.b, s.a]
  }
  const toggle = (s, key) => () => {
    s[key] = !s[key]
  }

  // Each light weighs one. The pans stay horizontal as the equal arms pivot.
  const defs = `<defs>
    <linearGradient id="brass" x2="0" y2="1"><stop stop-color="#ffedae"/><stop offset=".4" stop-color="#c89052"/><stop offset="1" stop-color="#825c39"/></linearGradient>
    <linearGradient id="feather" x2="0" y2="1"><stop stop-color="#274568"/><stop offset="1" stop-color="#0d182e"/></linearGradient>
    <radialGradient id="shine"><stop stop-color="#ecfff6" stop-opacity=".4"/><stop offset="1" stop-color="#70ffd4" stop-opacity="0"/></radialGradient>
  </defs>`
  function light(x, y, color, r = 15, unpaired = false) {
    return `<g class="weight" transform="translate(${x} ${y})">
      <circle r="${r * 2}" fill="${color}" opacity=".08"/>
      <circle r="${r * 1.38}" fill="${color}" opacity=".22"/>
      <circle r="${r}" fill="${color}"/>
      <circle cy="-1" r="${r * 0.73}" fill="#fffdf2"/>
      ${unpaired ? `<circle r="${r + 9}" stroke="${rose}" stroke-width="3" stroke-dasharray="6 5"/>` : ''}
    </g>`
  }
  function pile(x, y, k, c, cols = 5, g = 46, r = 15, matched = k) {
    return times(k, (j) => {
      const row = Math.floor(j / cols)
      const width = Math.min(cols, k - row * cols)
      return light(x + g * ((j % cols) - (width - 1) / 2), y - row * g, c, r, j >= matched)
    })
  }
  function box(x, y, k, open, width = 110) {
    const body = seg(x - width / 2, y - 103, width, 102, violet, '#302952', 14)
    const cover = seg(x - width / 2 - 4, y - 106, width + 8, 19, '#dccdff', '#7664a8', 7)
    return (
      body +
      (open ? pile(x, y - 22, k, gold, width > 150 ? 5 : 3, 29, 10) : cover + label(x, y - 25, '?', violet, 52))
    )
  }
  function bagOfLight(x, y, k, open) {
    return `<g transform="translate(${x} ${y})">
      <path d="M-20 -92 L-33 -119 Q-8 -113 0 -126 Q10 -113 33 -119 L20 -92 C72 -27 53 -1 0 -1 C-53 -1 -72 -27 -20 -92Z" fill="#332750" stroke="${violet}" stroke-width="3"/>
      <path d="M-25 -93 Q0 -84 25 -93 M14 -90 l15 17" stroke="${gold}" stroke-width="5"/>
      ${open ? pile(0, -23, k, gold, 3, 25, 9) : label(0, -28, '?', violet, 45)}
    </g>`
  }
  const place = (x, y, body, cls = '') => `<g class="${cls}" transform="translate(${x} ${y})">${body}</g>`
  const scaleAngle = (a, b) => Math.sign(b - a) * Math.min(13, 4.5 * Math.abs(b - a))
  const shift = (angle) => 184 * Math.sin((angle * Math.PI) / 180)
  function scale(a, b, left, right, { symbol = true, l = '', r = '', top = '' } = {}) {
    const angle = scaleAngle(a, b),
      dy = shift(angle)
    const offset = 184 * Math.cos((angle * Math.PI) / 180)
    const pan = (x, y, art, c, k) =>
      place(
        x,
        y,
        `
      <g class="swing">
        <path d="M-142 -2 Q-128 33 -67 34 H67 Q128 33 142 -2 Z" fill="url(#feather)" stroke="${c}" stroke-width="2.5"/>
        <path d="M-140 -3 H140" stroke="${c}" stroke-width="6"/>
        <path d="M-102 12 H102" stroke="${c}" stroke-opacity=".47" stroke-width="2"/>
        <circle cy="23" r="9" fill="#192644" stroke="url(#brass)" stroke-width="5"/>
        ${art}
      </g>`,
        'tray-' + k,
      )
    const signal = a === b ? jade : rose
    return `<g class="scale" data-left="${a}" data-right="${b}" data-angle="${angle}">
      ${top}
      <path d="M25 254 H675" stroke="#a6bfde" stroke-opacity=".25" stroke-width="2" stroke-dasharray="6 11"/>
      <path d="M327 351 L342 265 Q350 246 358 265 L373 351 Z" fill="url(#feather)" stroke="#d5b47e" stroke-width="3"/>
      <path d="M299 362 Q301 345 328 345 H372 Q399 345 401 362 Z" fill="url(#brass)"/>
      <g transform="translate(350 280)">
        <g transform="rotate(${angle})"><g class="rock">
          <rect x="-186" y="-6" width="372" height="12" rx="6" fill="url(#brass)"/>
        </g></g>
        <circle r="26" fill="#27364c" stroke="url(#brass)" stroke-width="5"/>
        <path d="M0 -14 L10 0 0 14 -10 0Z" fill="${signal}"/>
      </g>
      ${pan(350 - offset, 257 - dy, left, gold, 'a')}
      ${pan(350 + offset, 257 + dy, right, sky, 'b')}
      ${
        symbol
          ? `<circle cx="350" cy="144" r="39" fill="#0e1c30" stroke="${signal}" stroke-width="2.5"/>
        ${a === b ? '<circle cx="350" cy="144" r="62" fill="url(#shine)" opacity=".48"/>' : ''}
        ${label(350, 162, compare(a, b), signal, 55)}`
          : ''
      }
      ${l !== '' ? label(166, 382, l, gold, 35) : ''}${r !== '' ? label(534, 382, r, sky, 35) : ''}
    </g>`
  }
  function ordinary(s, show, symbol) {
    const { a, b, pairs } = s,
      matched = pairs ? Math.min(a, b) : 12
    const cue = s.take ? '−1' : '+1'
    const top = s.paired
      ? label(166, 66, cue, gold, 36) +
        label(534, 66, cue, sky, 36) +
        '<path d="M212 52 H488" stroke="#9ec7e1" stroke-opacity=".7" stroke-dasharray="6 8" stroke-width="3"/>'
      : ''
    return scale(a, b, pile(0, -38, a, gold, 5, 47, 15, matched), pile(0, -38, b, sky, 5, 47, 15, matched), {
      top,
      symbol,
      l: show ? a : '',
      r: show ? b : '',
    })
  }
  function splitPile(total, first) {
    // A stripe of each colour is a group, including an empty group.
    return pile(0, -38, first, gold, 6, 39, 13) + pile(0, first > 6 ? -124 : -98, total - first, sky, 6, 39, 13)
  }
  function mixed(n, s, show) {
    const left = n === 42 ? pile(0, -38, s.total, jade, 5) : splitPile(s.total, s.l)
    const right = splitPile(s.total, s.r)
    const pair = (k) => k + ' + ' + (s.total - k)
    const a = n === 42 ? String(s.total) : pair(s.l),
      b = pair(s.r)
    const [u, v, l, r] = s.swap ? [right, left, b, a] : [left, right, a, b]
    return [scale(s.total, s.total, u, v, { symbol: show, l: show ? l : '', r: show ? r : '' }), l + ' = ' + r]
  }
  function hidden(n, s, show) {
    const { secret, loose, open, split } = s
    const double = n === 50,
      total = secret * (double ? 2 : 1) + loose
    const name = open ? String(secret) : '?'
    const left = double
      ? bagOfLight(-87, -10, secret, open) +
        bagOfLight(12, -10, secret, open) +
        pile(104, -36, loose, rose, 1, 41, 14)
      : box(-72, -11, secret, open, 115) + pile(69, -36, loose, rose, 2, 48, 14)
    const right =
      double && split > 0
        ? pile(0, -34, split, gold, 5, 45, 14) +
          pile(0, -83, split, sky, 5, 45, 14) +
          pile(0, -134, total - split * 2, jade, 8, 33, 11)
        : pile(0, -36, total, sky, 5, 47, 15)
    const lhs = name + (double ? ' + ' + name : '') + (loose ? ' + ' + loose : '')
    return [scale(total, total, left, right, { l: show ? lhs : '', r: show ? total : '' }), lhs + ' = ' + total]
  }
  function sharing(s, show) {
    const { a, b, closed } = s,
      left = 12 - a - b
    const top = pile(350, 42, left, jade, 12, 48, 14)
    return scale(a, b, box(0, -10, a, !closed, 222), box(0, -10, b, !closed, 222), {
      top,
      l: closed ? '?' : show ? a : '',
      r: closed ? '?' : show ? b : '',
    })
  }
  function timeLine(s) {
    const values = [8 + 2 - s.received, 10, 8]
    const boxes = times(3, (k) => {
      const active = k === s.pos,
        c = active ? gold : '#758ca9',
        known = !!(s.seen & (1 << k))
      const items = known ? pile(0, 36, values[k], active ? gold : sky, 4, 35, 12) : label(0, 27, '?', violet, 68)
      return place(
        110 + 240 * k,
        189,
        seg(-89, -105, 178, 209, c, active ? '#302b29' : '#111f35', 21) +
          label(0, -64, ['처음', '받은 뒤', '건넨 뒤'][k], c, 29) +
          items +
          (known ? label(0, 88, values[k], c, 32) : '') +
          (active ? '<path d="M-14 126 H14 L0 143Z" fill="#ffda8c"/>' : ''),
      )
    })
    return (
      boxes +
      times(2, (k) => {
        const x = 230 + 240 * k,
          reverse = s.pos > k
        const cue = s.mark && s.pos === 2 && k === 1 ? seg(x - 32, 23, 64, 57, jade, '#183549', 18) : ''
        const op = k === 0 ? (reverse ? '−' : '+') + s.received : reverse ? '+2' : '−2'
        return cue + label(x, 66, op, k ? sky : jade, 37) + label(x, 202, reverse ? '←' : '→', k ? sky : jade, 38)
      })
    )
  }
  function board(n, s, playing) {
    const show = playing || !!s.formula
    if (n === 42 || n === 43) return mixed(n, s, show)
    if (n === 46 || n === 50) return hidden(n, s, show)
    if (n === 48) return [sharing(s, show)]
    if (n === 49) return [timeLine(s)]
    return [ordinary(s, show, show && n !== 41)]
  }
  function scene(n, i) {
    const [s, q, , seed] = lessons[n][i]
    const view = board(n, { ...seed, received: 3 }, false)[0]
    return {
      s,
      q,
      pic: `<div class="diagram balance-scene"><svg viewBox="0 0 700 404" role="img" aria-label="${s}">${scope(defs + view, 'rest')}</svg></div>`,
    }
  }

  // Other than the story's own Next button, none of these actions change
  // lesson, progress, or the selected scene. A trial can always be reversed.
  function activity(n, i, free = false) {
    const [, , hint, seed] = lessons[n][i]
    const s = free ? { a: 4, b: 3, pairs: true } : { ...seed, received: 3 }
    const toggleKey = (k, off, on) => [s[k] ? on : off, toggle(s, k), !!s[k]]
    let gesture, feedback, controls
    const alt = free ? 0 : n
    if ([0, 41, 44, 45, 47].includes(alt)) {
      const crossing = alt === 47
      const adjust = (d) => both(s, d)
      gesture = (x, y, p) => {
        const from = side(p.x)
        if (crossing) {
          if (!p.moved || side(x) !== from) transfer(s, from)
        } else if (p.moved && side(x) !== from) transfer(s, from)
        else {
          const d = s.take ? -1 : 1
          if (Math.abs(x - 350) < 52) adjust(d)
          else move(s, from, d)
        }
      }
      feedback = () => {
        const diff = Math.abs(s.a - s.b)
        if (crossing) {
          const count = Math.abs(s.a - seed.a)
          return [
            `${s.a}개와 ${s.b}개 · 차이 ${diff}개`,
            !diff
              ? count
                ? `여섯씩 만났어. 처음보다 ${count}개가 자리를 바꿨어.`
                : '양쪽 모두 여섯이야. 한 번 더 건네 볼까?'
              : `빛은 모두 열둘이야. ${diff}개가 짝을 기다려.`,
          ]
        }
        const equation = alt === 41 ? `왼쪽 ${s.a}개 · 오른쪽 ${s.b}개` : `${s.a} ${compare(s.a, s.b)} ${s.b}`
        if (!diff)
          return [
            equation,
            !s.a
              ? '빈 접시도 같아. 양쪽에 하나씩 얹어 봐.'
              : s.a === 12
                ? '양쪽 가득 열둘씩이야. 한 쌍씩 덜어 봐.'
                : alt === 45
                  ? '나란해졌어. 양쪽에서 하나씩 더 덜면?'
                  : alt === 44
                    ? '한 쌍 더 올려도 계속 같을까?'
                    : '나란해졌어! 다른 수로도 맞춰 봐.',
          ]
        const tip =
          alt === 44 && i === 5
            ? '양쪽에 하나씩 더해도 차이가 남을까?'
            : s.take
              ? '많은 쪽에서 덜어 봐.'
              : '적은 쪽에 더 놓아 봐.'
        return [equation, words(s.a, s.b) + ' ' + tip]
      }
      controls = () =>
        crossing
          ? [
              ['← 하나 건네기', () => transfer(s, 'b'), undefined, !s.b],
              ['하나 건네기 →', () => transfer(s, 'a'), undefined, !s.a],
              toggleKey('pairs', '짝 찾기', '표시 지우기'),
            ]
          : [
              [
                '하나 놓기',
                () => {
                  s.take = false
                },
                !s.take,
              ],
              [
                '하나 덜기',
                () => {
                  s.take = true
                },
                !!s.take,
              ],
              [
                s.take ? '양쪽 −1' : '양쪽 +1',
                () => adjust(s.take ? -1 : 1),
                undefined,
                s.take ? !s.a || !s.b : Math.max(s.a, s.b) === 12,
              ],
              alt === 41 || free ? toggleKey('pairs', '짝 찾기', '짝 표시 끄기') : ['양쪽 바꾸기', () => swap(s)],
            ]
    } else if (n === 42 || n === 43) {
      const total = () => s.total
      const key = (x) => (x < 350 !== !!s.swap ? 'l' : 'r')
      const cut = (k, d) => {
        if (n === 42 && k === 'l') {
          s.swap = !s.swap
          return
        }
        move(s, k, d, total())
      }
      gesture = (x, y, p) => {
        if (p.x < 350 !== x < 350) s.swap = !s.swap
        else {
          const k = key(x)
          const d = p.moved ? (y > p.y ? 1 : -1) : s[k] === total() ? -1 : s[k] === 0 ? 1 : y < 188 ? 1 : -1
          cut(k, d)
        }
      }
      feedback = () => [
        mixed(n, s, true)[1],
        n === 42
          ? '두 무리가 있는 접시를 눌러 봐. 양쪽을 바꿔도 같을까?'
          : s.l === s.r
            ? '지금은 색 배치도 같아. 한쪽에서만 나누는 곳을 바꿔 봐.'
            : '무리의 크기가 달라도 양쪽에 일곱씩이야.',
      ]
      controls = () => [
        ['노랑으로 하나', () => cut('r', 1), undefined, s.r === s.total],
        ['파랑으로 하나', () => cut('r', -1), undefined, !s.r],
        ['양쪽 바꾸기', toggle(s, 'swap')],
      ]
    } else if (n === 46 || n === 50) {
      const double = n === 50
      s.split = s.split || 0
      const take = () => move(s, 'loose', -1)
      const limit = double ? 2 : 3
      const restore = () => move(s, 'loose', 1, limit)
      const divide = () => move(s, 'split', 1, s.secret)
      gesture = (x) => {
        if (x < 350 && (double ? x < 236 : x < 174)) {
          s.open = !s.open
          return
        }
        if (s.loose) take()
        else if (double && s.split < s.secret) divide()
        else s.open = !s.open
      }
      feedback = () => {
        const equation = hidden(n, s, true)[1]
        if (s.open)
          return [
            equation,
            double
              ? s.loose === seed.loose && i === 0
                ? '같은 두 묶음과 낱개를 합쳐 확인했어.'
                : '한 주머니에 ' + s.secret + '개야. 다시 낱개도 놓아 봐.'
              : '상자 안은 ' + s.secret + '개야. 양쪽에 하나씩 돌려놓아 봐.',
          ]
        if (s.loose) return [equation, '보이는 낱개가 ' + s.loose + '개야. 양쪽에서 하나씩 덜어 봐.']
        if (!double) return [equation, '상자만 남았어. 안에 몇 개일지 말하고 열어 봐.']
        if (s.split === s.secret) return [equation, '한 줄이 한 주머니 몫이야. 열어서 확인해 봐.']
        if (!s.split) return [equation, '오른쪽 빛을 눌러 두 줄에 하나씩 놓아 봐.']
        return [equation, `한 줄에 ${s.split}개씩이야. 오른쪽 빛을 눌러 하나씩 나눠 봐.`]
      }
      controls = () => [
        [
          double && !s.loose ? (s.split === s.secret ? '다시 모으기' : '두 줄로 나누기') : '양쪽 −1',
          () => {
            if (s.loose) take()
            else if (double) {
              if (s.split === s.secret) s.split = 0
              else divide()
            }
          },
          undefined,
          !double && !s.loose,
        ],
        ['양쪽 +1', restore, undefined, s.loose === limit],
        toggleKey('open', double ? '주머니 열기' : '상자 열기', double ? '주머니 닫기' : '상자 닫기'),
      ]
    } else if (n === 48) {
      const left = () => 12 - s.a - s.b
      const pair = (d) => {
        if (d === 1 && left() < 2) return
        s.closed = false
        both(s, d)
      }
      const put = (k) => {
        s.closed = false
        if (left()) s[k]++
        else transfer(s, k)
      }
      gesture = (x, y, p) => {
        if (s.closed) {
          s.closed = false
          return
        }
        const from = side(p.x)
        if (p.y < 91) {
          if (p.moved && y > 91) put(side(x))
          else pair(1)
        } else if (p.moved && y < 91) move(s, from, -1)
        else if (p.moved && side(x) !== from) transfer(s, from)
        else put(from)
      }
      feedback = () => [
        s.closed ? '상자 밖에 ' + left() + '개가 남았어.' : `왼쪽 ${s.a}개 · 오른쪽 ${s.b}개 · 밖에 ${left()}개`,
        s.closed
          ? '무게를 보며 안에 든 빛을 떠올려 봐.'
          : s.a === 6 && s.b === 6
            ? '열둘을 여섯씩 나눴어. 다시 한 쌍씩 꺼내 볼까?'
            : s.a === s.b
              ? '접시가 나란해. 남은 빛도 하나씩 나눠 담아 봐.'
              : left()
                ? '두 상자가 같아지도록 담아 봐.'
                : '많은 쪽에서 적은 쪽으로 하나씩 끌어 봐.',
      ]
      controls = () => [
        ['하나씩 담기', () => pair(1), undefined, left() < 2],
        ['하나씩 꺼내기', () => pair(-1), undefined, !s.a || !s.b],
        toggleKey('closed', '상자 닫기', '상자 열기'),
      ]
    } else if (n === 49) {
      const go = (k) => {
        const dest = clamp(k, 0, 2)
        if (dest === s.pos) return
        s.backwards = dest < s.pos
        s.pos = dest
        s.seen |= 1 << s.pos
      }
      gesture = (x, y, p) => go(p.moved ? s.pos + (x > p.x ? 1 : -1) : Math.floor(x / 234))
      feedback = () => {
        const first = 10 - s.received
        if (s.pos === 0)
          return [
            s.backwards ? `10 − ${s.received} = ${first}` : `처음에는 ${first}개였어.`,
            `다시 ${s.received}개를 받으면 어떻게 될까?`,
          ]
        const back = s.backwards ?? !!(s.seen & 4)
        if (s.pos === 1)
          return [
            back ? '8 + 2 = 10' : `${first} + ${s.received} = 10`,
            back ? `받은 ${s.received}개를 돌려보내면 처음으로 돌아가.` : '이제 둘을 건네 봐.',
          ]
        return [s.seen & 2 ? '10 − 2 = 8' : '마지막에 여덟이 남았어.', '둘을 준 일을 거꾸로 돌리면 어떻게 될까?']
      }
      controls = () => [
        ['← 되감기', () => go(s.pos - 1), undefined, s.pos === 0],
        ['앞으로 →', () => go(s.pos + 1), undefined, s.pos === 2],
        [
          '다른 이야기',
          () => {
            s.received = (s.received % 5) + 1
            s.seen = 4
            s.pos = 2
          },
        ],
      ]
    }
    function paint(playing = true) {
      const [view] = board(alt, s, playing)
      const [summary, ask] = feedback()
      return [scope(defs + view, free ? 'free' : 'touch'), summary, ask, controls()]
    }
    return { s, hint: free ? '접시를 누르거나 빛을 건너편으로 끌어 봐' : hint, paint, gesture }
  }
  // Multiple illustrations can be open at once during a review.
  function scope(svg, id) {
    return svg.replaceAll('id="', 'id="' + id + '-').replaceAll('url(#', 'url(#' + id + '-')
  }
  function animate(root, previousAngle) {
    const now = root.querySelector('.scale')?.dataset.angle
    if (
      now == null ||
      previousAngle == null ||
      now === previousAngle ||
      !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches
    )
      return
    const delta = Number(previousAngle) - Number(now)
    const h = shift(previousAngle) - shift(now)
    const dx = 184 * (Math.cos((previousAngle * Math.PI) / 180) - Math.cos((now * Math.PI) / 180))
    const swing = (node, transform) =>
      node?.animate?.(
        [1, -0.09, 0].map((k) => ({ transform: transform(k) })),
        { duration: 450, easing: 'ease-out' },
      )
    swing(root.querySelector('.rock'), (k) => 'rotate(' + k * delta + 'deg)')
    for (const [tray, sign] of [
      ['a', -1],
      ['b', 1],
    ])
      swing(
        root.querySelector('.tray-' + tray + ' .swing'),
        (k) => `translate(${k * dx * sign}px,${k * h * sign}px)`,
      )
  }
  function open() {
    map.innerHTML = `<div class="row top"><h2 id="map-title">자유 저울</h2><button class="icon" aria-label="닫기" onclick="map.close()">×</button></div>
      <p class="tip">접시를 누르거나 빛을 반대편으로 끌어 봐. 가운데를 누르면 양쪽이 함께 바뀌어.</p>
      ${touchStory.layout('<div class="diagram"></div>', '', '')}
      <div class="row"><button class="btn" onclick="map.close()">수업으로</button></div>`
    touchStory.mount(state.n, rec().step, map)
    if (!map.open) map.showModal()
    map.scrollTop = 0
  }
  return { includes, scene, activity, animate, open }
})()
