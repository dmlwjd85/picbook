// 비춤 수학의 목소리. 화면의 글을 우리말 문장으로 바꾼 뒤, 녹음이 있으면 녹음을
// 들려주고 없으면 기기에 들어 있는 한국어 음성으로 읽는다.
// 녹음 목록은 voice/clips.js에 있다. 문장을 고치면 scripts/number-voice/record.py로 새 문장만 녹음한다.
const voice = (() => {
  // ── 수를 읽는 두 가지 방법 ────────────────────────────────
  const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
  const ones = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const tens = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']
  // 일, 이, 삼. 숫자만 있을 때와 식에서 쓴다.
  function sino(n) {
    if (!n) return '영'
    const h = Math.floor(n / 100),
      t = Math.floor((n % 100) / 10)
    return (h ? (h > 1 ? digits[h] : '') + '백' : '') + (t ? (t > 1 ? digits[t] : '') + '십' : '') + digits[n % 10]
  }
  // 하나, 둘, 셋. 셀 때 쓴다.
  function native(n) {
    if (!n || n > 99) return sino(n)
    return tens[Math.floor(n / 10)] + ones[n % 10]
  }
  // 한 개, 두 개, 세 개. 뒤에 세는 말이 올 때 모양이 바뀐다.
  function count(n) {
    return native(n)
      .replace(/하나$/, '한')
      .replace(/둘$/, '두')
      .replace(/셋$/, '세')
      .replace(/넷$/, '네')
      .replace(/^스물$/, '스무')
  }
  // 받침에 맞는 조사. josa('셋', '과', '와') → '셋과'
  function josa(word, closed, open) {
    const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28
    return word + (last && !(closed === '으로' && last === 8) ? closed : open)
  }

  // ── 식과 숫자를 우리말로 ──────────────────────────────────
  const operators = { '+': '더하기', '−': '빼기', '÷': '나누기', '×': '곱하기' }
  const counters =
    '개|칸|장|쌍|줄|걸음|번째|번|묶음|곳|배|봉투|상자|자리|가지|마디|무리|판|짝'
  const read = (n) => (n === '?' ? '어떤 수' : sino(Number(n)))
  const side = (text) =>
    text
      .trim()
      .split(/\s*([+−÷×])\s*/)
      .map((part) => operators[part] || read(part))
      .join(' ')
  const counted = (n, unit) =>
    unit === '번째' && Number(n) === 1 ? '첫 번째' : (Number(n) ? count(Number(n)) : '영') + ' ' + unit

  function equation(match, tail = '') {
    const parts = match.split(/\s*([=<>→])\s*/)
    let text = side(parts[0])
    if (parts.length === 1) return text + tail
    // 19 + 1 = 20이 돼 → 십구 더하기 일은 이십이 돼
    if (parts[1] === '=' && tail) {
      const middle = parts.slice(2, -2).filter((p) => p !== '=')
      const last = parts.at(-1)
      const unit = new RegExp('^(' + counters + ')(.*)$').exec(tail)
      const end = unit && /^\d+$/.test(last) ? counted(last, unit[1]) + unit[2] : side(last) + tail
      return [josa(text, '은', '는'), ...middle.map(side), end].join(' ')
    }
    if (parts[1] === '=') {
      const rest = parts.slice(2).filter((p) => p !== '=')
      text = josa(text, '은', '는')
      rest.forEach((p, i) => {
        const last = i === rest.length - 1
        text += (i ? ', ' : ' ') + josa(side(p), i ? '과도' : '과', i ? '와도' : '와') + (last ? ' 같아' : ' 같고')
      })
      return text
    }
    if (parts[1] === '→') return josa(text, '을', '를') + ' 넣으면 ' + side(parts[2]) + tail
    return josa(text, '은', '는') + ' ' + side(parts[2]) + '보다 ' + (parts[1] === '<' ? '작아' : '커')
  }
  const formula = /(?:\d+|\?)(?: ?[+−÷×=<>→] ?(?:\d+|\?))+/
  function spoken(text) {
    return text
      .replace(/[‘’“”]/g, '')
      .replace(/\s*[·]\s*/g, ', ')
      .replace(/[↔←]|→(?!\s*[\d?])/g, ' ')
      .replace(new RegExp('(' + formula.source + ')([가-힣]*)', 'g'), (_, eq, tail) => equation(eq, tail))
      .replace(new RegExp('(\\d+) ?(' + counters + ')', 'g'), (_, n, unit) => counted(n, unit))
      .replace(/\d+/g, (n) => sino(Number(n)))
      .replace(/−(?=[가-힣])/g, '빼기 ')
      .replace(/\s+/g, ' ')
      .replace(/ ([,.?!])/g, '$1')
      .trim()
      .replace(/([가-힣])$/, '$1.')
  }
  // 화면에 따로 놓인 글을 한 번에 읽을 때 이어 붙인다.
  const join = (...texts) =>
    texts
      .filter(Boolean)
      .map((text) => (/[.?!,]$/.test(text) ? text : text + '.'))
      .join(' ')
  const sentences = (text) =>
    spoken(text)
      .split(/(?<=[.?!])\s+/)
      .filter((s) => /[가-힣]/.test(s))

  // ── 들려주기 ────────────────────────────────────────────
  const key = 'bichum-number-voice'
  const folder = '/number/voice/'
  const silent =
    'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='
  const clips = () => (typeof voiceClips === 'object' ? voiceClips : {})
  let on = true
  try {
    on = localStorage.getItem(key) !== 'off'
  } catch {
    /* 저장할 수 없는 창에서도 소리는 난다. */
  }
  let player, turn, speech, waiting, unlocked, listed
  const listeners = new Set()
  const notify = () => listeners.forEach((f) => f())

  function stop() {
    turn = null
    waiting = null
    if (player) {
      player.onended = player.onerror = null
      player.pause()
    }
    if (speech) {
      speech.onerror = speech.onend = null
      speech = null
      window.speechSynthesis.cancel()
    }
  }
  const koreanVoice = () =>
    window.speechSynthesis && window.SpeechSynthesisUtterance
      ? window.speechSynthesis.getVoices().find((v) => v.localService && /^ko(-|_|$)/i.test(v.lang))
      : null
  function playClips(files, mine, text, done) {
    if (typeof Audio !== 'function') return
    player ??= new Audio()
    const urls = files.map((name) => folder + name + '.mp3')
    // 뒤 문장을 미리 받아 두어 문장 사이가 끊기지 않게 한다.
    for (const url of urls.slice(1)) window.fetch?.(url).catch(() => {})
    const step = (i) => {
      if (turn !== mine) return
      if (i === urls.length) {
        turn = null
        done?.()
        return
      }
      player.onended = () => step(i + 1)
      player.onerror = () => step(i + 1)
      player.src = urls[i]
      player.play()?.catch((e) => {
        // 화면을 한 번 만지기 전에는 소리를 낼 수 없다. 만지는 순간 들려준다.
        if (turn === mine && e.name === 'NotAllowedError') {
          turn = null
          unlocked = false
          waiting = { text, done }
        }
      })
    }
    step(0)
  }
  // report는 소리를 낼 수 없을 때 화면에 안내를 띄우는 함수다. 저절로 들려줄 때는 넘기지 않는다.
  function say(text, report, done) {
    stop()
    report?.('')
    const list = sentences(text)
    if (!list.length) return
    const files = list.map((s) => clips()[s])
    const mine = (turn = {})
    if (files.every(Boolean)) return playClips(files, mine, text, done)
    const ko = koreanVoice()
    if (!ko) {
      // 화면을 막 열었을 때는 기기 음성 목록이 아직 비어 있을 수 있다. 한 번만 기다린다.
      if (!listed && window.speechSynthesis && !window.speechSynthesis.getVoices().length) {
        listed = true
        setTimeout(() => turn === mine && say(text, report, done), 700)
        return
      }
      if (files.some(Boolean)) return playClips(files.filter(Boolean), mine, text, done)
      turn = null
      report?.('기기에 한국어 음성이 있으면 들을 수 있어. 지금은 함께 소리 내어 읽어 보자.')
      return
    }
    speech = new SpeechSynthesisUtterance(list.join(' '))
    speech.voice = ko
    speech.lang = 'ko-KR'
    speech.rate = 0.86
    speech.onend = () => {
      speech = null
      if (turn !== mine) return
      turn = null
      done?.()
    }
    speech.onerror = (e) => {
      if (turn !== mine) return
      turn = null
      if (e.error === 'not-allowed') {
        unlocked = false
        waiting = { text, done }
      } else if (!['interrupted', 'canceled'].includes(e.error)) {
        report?.('지금은 소리를 낼 수 없어. 함께 소리 내어 읽어 보자.')
      }
    }
    window.speechSynthesis.speak(speech)
  }
  const auto = (text, done) => {
    if (on && text && !document.hidden) say(text, null, done)
    else stop()
  }
  function unlock() {
    if (unlocked) return
    unlocked = true
    if (waiting) {
      const next = waiting
      say(next.text, null, next.done)
    } else if (typeof Audio === 'function' && !turn) {
      player ??= new Audio()
      player.src = silent
      player.play()?.catch(() => (unlocked = false))
    }
  }
  if (typeof document === 'object') {
    for (const type of ['pointerup', 'touchend', 'click', 'keydown'])
      document.addEventListener(type, unlock, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => document.hidden && stop())
    window.speechSynthesis?.getVoices()
  }

  // ── 내 목소리로 말하기 ───────────────────────────────────
  // 녹음은 이 화면이 열려 있는 동안만 기기 안에 두고, 저장하거나 보내지 않는다.
  function recorder(host) {
    const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
    const box = document.createElement('div')
    box.className = 'my-voice'
    box.innerHTML = `
      <button type="button" class="record"><i aria-hidden="true"></i><span>내 목소리로 말하기</span></button>
      <button type="button" class="replay" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8Z"/></svg><span>들어 보기</span></button>
      <p role="status" hidden></p>`
    host.append(box)
    const [record, replay] = box.querySelectorAll('button')
    const note = box.querySelector('p')
    let media, stream, url, timer, sound
    const say = (text) => {
      note.textContent = text
      note.hidden = !text
    }
    const label = (text) => (record.querySelector('span').textContent = text)
    const release = () => {
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      stream = null
      box.classList.remove('recording')
    }
    function leave() {
      if (media?.state === 'recording') {
        media.ondataavailable = media.onstop = null
        media.stop()
      }
      release()
      sound?.pause()
      if (url) URL.revokeObjectURL(url)
      url = null
      box.remove()
    }
    record.onclick = async () => {
      stop()
      sound?.pause()
      if (media?.state === 'recording') return media.stop()
      if (!canRecord) return say('이 기기에서는 녹음할 수 없어. 옆 사람에게 말해 줄래?')
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch {
        return say('마이크를 쓸 수 없어. 어른에게 마이크 허용을 부탁하거나, 옆 사람에게 말해 줄래?')
      }
      if (!box.isConnected) return release()
      const parts = []
      media = new MediaRecorder(stream)
      media.ondataavailable = (e) => e.data.size && parts.push(e.data)
      media.onstop = () => {
        release()
        if (url) URL.revokeObjectURL(url)
        url = URL.createObjectURL(new Blob(parts, { type: media.mimeType }))
        replay.hidden = false
        label('다시 말하기')
        say('')
        replay.focus({ preventScroll: true })
      }
      media.start()
      timer = setTimeout(() => media?.state === 'recording' && media.stop(), 20000)
      box.classList.add('recording')
      label('다 말했어')
      say('듣고 있어. 다 말하면 한 번 더 눌러 줘.')
    }
    replay.onclick = () => {
      stop()
      sound?.pause()
      sound = new Audio(url)
      sound.play().catch(() => say('들려줄 수 없어. 다시 말해 볼래?'))
    }
    return leave
  }

  return {
    sino,
    native,
    count,
    josa,
    spoken,
    join,
    sentences,
    say,
    auto,
    stop,
    recorder,
    get on() {
      return on
    },
    toggle() {
      on = !on
      try {
        localStorage.setItem(key, on ? 'on' : 'off')
      } catch {
        /* 이번 화면에서만 기억한다. */
      }
      if (!on) stop()
      notify()
      return on
    },
    onChange(f) {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    // 메뉴에 넣는 켜고 끄기 단추
    switch() {
      const button = document.createElement('button')
      button.type = 'button'
      const show = () => {
        button.textContent = on ? '저절로 들려주기 켜짐' : '저절로 들려주기 꺼짐'
        button.setAttribute('aria-pressed', String(on))
      }
      button.onclick = () => {
        voice.toggle()
        show()
      }
      show()
      return button
    },
  }
})()
