// 전담교사: one or two subjects taught to many classes. Everything here is kept
// on ordinary notebook pages, so saving, backup and sync work as they do for the
// rest of the notebook. A class is known by its row on 맡은 반, a lesson by the
// page of its unit and its place there.
window.jamSubject = function (kit) {
  const {
    $,
    btn,
    esc,
    show,
    closeModal,
    msg,
    today,
    dayAdd,
    date,
    md,
    profile,
    getDay,
    persist,
    side,
    redraw,
    book,
    list,
    parts,
    field,
    ensure,
    code,
    input,
    jump,
    links,
    box,
    grid,
    check,
    row,
    table,
    tr,
    note,
    hint,
    fieldBox,
    weekN,
    monday,
    off,
  } = kit
  const CLASSES = 24,
    UNITS = 24,
    LESSONS = 20,
    COLUMNS = 8,
    PERIODS = 7
  const inks = parts(
    '#d9463b|#d2691e|#a87b00|#4e8a36|#23877a|#3474b5|#6f57b5|#bd4a82|#99502f|#6b7826|#2f7f96|#8b4f87',
  )
  const subjects = parts('과학|체육|음악|미술|영어|실과|도덕|사회|국어|수학|창체|정보|보건|그 밖')
  // Columns to start an evaluation page with. Every name and kind can be changed.
  const kinds = parts('3단계|확인|숫자|글')
  const columns = {
    과학: '실험 보고서:확인|탐구 활동:3단계|실험 태도:3단계|단원 평가:숫자|한 줄:글',
    체육: '심폐지구력:숫자|유연성:숫자|근력·근지구력:숫자|순발력:숫자|참여 태도:3단계|모둠 협력:3단계|한 줄:글',
    음악: '가창:3단계|기악 1:3단계|기악 2:3단계|장단:3단계|감상:확인|한 줄:글',
    미술: '작품 1:확인|작품 2:확인|작품 3:확인|표현:3단계|감상:3단계|돌려줌:확인|한 줄:글',
    영어: '듣기:3단계|말하기:3단계|읽기:3단계|쓰기:3단계|발표 횟수:숫자|도움 필요:확인|한 줄:글',
    '': '평가 1:3단계|평가 2:3단계|평가 3:3단계|낸 것:확인|점수:숫자|한 줄:글',
  }
  const perClass = ['spRun', 'spRoster', 'spNote']
  const half = (t) => (+t.slice(5, 7) >= 3 && +t.slice(5, 7) <= 7 ? 0 : 1)
  const weekday = (t) => (date(t).getDay() + 6) % 7
  const own = (n, k) => String(field('spClass', n, k) || '').trim()

  // On for this school year? The choice belongs to the year, so a homeroom
  // teacher who takes a subject next March keeps this year's pages as they are.
  function on() {
    const v = field('spClass', 0, 'on')
    return v === '' ? profile.role === 'subject' : v === true
  }
  const taught = () =>
    [0, 1]
      .map((k) => (own(0, 's' + k) === '그 밖' ? own(0, 'x' + k) || '그 밖' : own(0, 's' + k)))
      .filter(Boolean)
  const title = () =>
    on() ? (taught().join('·') || '전담') + (taught().length ? ' 전담' : '') : ''
  function classes() {
    const subs = taught(),
      out = []
    for (let i = 0; i < CLASSES; i++) {
      const name = own(0, 'c' + i)
      if (!name) continue
      out.push({
        i,
        name,
        grade: /^[1-6]/.exec(name)?.[0] || '',
        size: Math.min(45, Math.max(1, parseInt(own(0, 'n' + i)) || 30)),
        sub: (subs.length > 1 && own(0, 'u' + i)) || subs[0] || '',
        ink: inks[i % inks.length],
      })
    }
    return out
  }
  function units() {
    const subs = taught(),
      out = []
    for (let n = 0; n < UNITS; n++) {
      const get = (k) => String(field('spUnit', n, k) || '').trim()
      const lessons = []
      for (let j = 0; j < LESSONS; j++)
        lessons.push({ title: get('l' + j), need: get('k' + j), care: get('w' + j) })
      while (lessons.length && !lessons.at(-1).title) lessons.pop()
      const count = Math.min(LESSONS, parseInt(get('size')) || 0)
      while (lessons.length < count) lessons.push({ title: '', need: '', care: '' })
      if (!get('name') && !lessons.length) continue
      out.push({
        n,
        name: get('name') || '이름 없는 단원',
        grade: get('grade'),
        sub: (subs.length > 1 && get('sub')) || subs[0] || '',
        test: get('test'),
        lessons,
      })
    }
    return out
  }
  // Every class with the lessons ahead of it, in the order of the unit pages.
  function load() {
    const all = units()
    const rooms = classes().map((c) => {
      const seq = all
        .filter((u) => (!u.grade || u.grade === c.grade) && u.sub === c.sub)
        .flatMap((u) =>
          u.lessons.map((v, l) => ({
            ...v,
            u,
            l,
            on: String(field('spRun', c.i, `d${u.n}_${l}`) || ''),
            p: String(field('spRun', c.i, `p${u.n}_${l}`) || ''),
          })),
        )
      const next = seq.findIndex((v) => !v.on)
      return { ...c, seq, next: next < 0 ? seq.length : next }
    })
    return { all, rooms, by: Object.fromEntries(rooms.map((c) => [c.i, c])) }
  }
  // Which class sits in period p of day t: a change for that one day first,
  // then the timetable, but not on a holiday.
  function slot(t, p, rest) {
    const d = weekday(t)
    if (d > 4) return ''
    const once = String(field('spWeek', weekN(t), `x${p}_${d}`) || '')
    if (once) return once === '-' ? '' : once
    return (rest ?? off(t)) ? '' : String(field('spTime', half(t), `t${p}_${d}`) || '')
  }
  const marked = (c, t, p) => c.seq.filter((v) => v.on === t && v.p === String(p))
  // Lessons of this class still to come before period p of day t.
  function before(c, t, p = 0) {
    let n = 0
    for (let d = today(), k = 0; d <= t && k < 380; d = dayAdd(d, 1), k++) {
      if (weekday(d) > 4) continue
      const rest = off(d)
      for (let q = 0; q < PERIODS; q++) {
        if (d === t && q >= p) return n
        if (+slot(d, q, rest) === c.i && slot(d, q, rest) !== '' && !marked(c, d, q).length) n++
      }
    }
    return n
  }
  const clock = (p, end) => {
    const v = String(field('owner', 0, `p${p < 4 ? p + 1 : p + 2}_${end ? 1 : 0}`) || '').trim(),
      m = /^(\d{1,2})[:시.]\s?(\d{2})?/.exec(v)
    return m ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : ''
  }
  function plan(t, data = load()) {
    const rest = off(t),
      out = []
    for (let p = 0; p < PERIODS; p++) {
      const c = data.by[slot(t, p, rest)]
      if (!c) {
        out.push({ p, start: clock(p) })
        continue
      }
      const done = marked(c, t, p),
        first = done[0] || (t >= today() ? c.seq[c.next + before(c, t, p)] : c.seq[c.next])
      out.push({
        p,
        c,
        done,
        first,
        start: clock(p),
        end: clock(p, true),
        last: c.seq.filter((v) => v.on && (v.on < t || (v.on === t && +v.p < p))).at(-1),
        due: reminders(c.i),
        late: t < today() && !done.length,
      })
    }
    while (out.length && !out.at(-1).c) out.pop()
    return out
  }
  function reminders(c) {
    const out = []
    for (let j = 0; j < 14; j++) {
      const text = String(field('spNote', c, `r${j}_1`) || '').trim()
      if (!text || field('spNote', c, `r${j}_2`)) continue
      const who = String(field('spNote', c, `r${j}_0`) || '').trim()
      out.push((who ? (/^\d+$/.test(who) ? who + '번 ' : who + ' ') : '') + text)
    }
    return out
  }
  const chip = (c, cmd = '', tip = '') =>
    cmd
      ? btn(cmd, esc(c.name), 'spChip', tip || c.name, `style="--c:${c.ink}"`)
      : `<span class="spChip" style="--c:${c.ink}">${esc(c.name)}</span>`
  const lessonName = (v) => `${v.u.name} ${v.l + 1}차시${v.title ? ' · ' + v.title : ''}`

  // ── The right page of a day ──────────────────────────────────────────────
  const steps = () => {
    const ready = [
      classes().length > 0,
      [0, 1].some((s) => list35((p, d) => field('spTime', s, `t${p}_${d}`)).some((v) => v !== '')),
      units().length > 0,
    ]
    return ready
  }
  const list35 = (f) => Array.from({ length: PERIODS * 5 }, (_, i) => f(Math.floor(i / 5), i % 5))
  function guide() {
    const ready = steps(),
      rows = [
        [
          'spClass',
          '맡은 반',
          '과목을 고르고 반 이름을 넣어요. 학년과 반 수만 고르면 한 번에 채워져요.',
        ],
        ['spTime', '전담 시간표', '요일과 교시마다 반을 골라요. 색으로 구분돼요.'],
        [
          'spUnit',
          '단원·차시',
          '차시 제목을 한 줄에 하나씩 붙여 넣어요. 준비물도 같이 넣을 수 있어요.',
        ],
      ]
    return `<div class="spGuide"><p>세 가지를 채우면 날마다 여기에 오늘 수업이 나와요.</p><ol>${rows
      .map(
        ([id, name, text], j) =>
          `<li class="${ready[j] ? 'done' : ''}"><b>${ready[j] ? '✓' : j + 1}</b><span><strong>${name}</strong>${text}</span>${jump(id, ready[j] ? '고치기' : '채우기')}</li>`,
      )
      .join('')}</ol></div>`
  }
  function dayPage(t, event) {
    const data = load(),
      rows = plan(t, data),
      hours = rows.filter((v) => v.c).length,
      now = new Date(),
      hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
    const live = (v) =>
      t === today() && v.start && v.start <= hm && hm < (v.end || clock(v.p + 1) || '23:59')
    const line = (v) => {
      const head = `<div class="spAt"><b>${v.p + 1}</b>${v.start}</div>`
      if (!v.c)
        return `<li class="none">${head}<span class="spNone">빈 교시</span>${btn('nb:sp:slot:' + t + ':' + v.p, '반 넣기', 'spMore')}</li>`
      const { c, first, done, last, due } = v
      const what = first
          ? lessonName(first) + (done.length > 1 ? ` 외 ${done.length - 1}차시` : '')
          : c.seq.length
            ? '계획한 차시를 모두 마쳤어요'
            : '단원을 적으면 차시가 보여요',
        sub = [
          first?.care && !done.length ? `<em>${esc(first.care)}</em>` : '',
          due.length
            ? `<mark>${esc(due[0])}${due.length > 1 ? ` 외 ${due.length - 1}` : ''}</mark>`
            : '',
          last ? '지난 시간 ' + esc(last.title || lessonName(last)) + ' · ' + md(last.on) : '',
        ].filter(Boolean)
      const act = done.length
        ? btn('nb:sp:slot:' + t + ':' + v.p, '✓ 마침', 'spDone on', '고치기')
        : t > today()
          ? btn('nb:sp:slot:' + t + ':' + v.p, '바꾸기', 'spMore')
          : first
            ? btn('nb:sp:done:' + t + ':' + v.p, '여기까지', 'spDone', '이 차시까지 했어요')
            : c.seq.length
              ? ''
              : jump('spUnit', '단원 쓰기')
      return `<li class="${live(v) ? 'now' : ''} ${v.late ? 'late' : ''}" style="--c:${c.ink}">${head}${chip(c, 'nb:sp:slot:' + t + ':' + v.p, c.name + ' 메모와 바꾸기')}<button type="button" class="spWhat" data-go="nb:sp:slot:${t}:${v.p}"><b>${esc(what)}</b><small>${sub.join(' · ') || (v.late ? '아직 진도를 적지 않았어요' : '&nbsp;')}</small></button>${act}</li>`
    }
    const needs = new Map()
    for (const v of rows)
      for (const one of (v.done?.length ? v.done : v.first ? [v.first] : []).flatMap((x) =>
        x.need.split(/\s*,\s*/).filter(Boolean),
      ))
        needs.set(one, (needs.get(one) || new Set()).add(v.c.name))
    const body =
      !steps().every(Boolean) && !hours
        ? guide()
        : hours
          ? `<ol class="spDay">${rows.map(line).join('')}</ol>${
              needs.size
                ? `<div class="spNeeds"><b>${t === today() ? '오늘 ' : ''}준비물</b>${Array.from(needs, ([k, v]) => `<span title="${esc(Array.from(v).join(', '))}">${esc(k)}</span>`).join('')}</div>`
                : ''
            }`
          : `<p class="gnone">${off(t) || weekday(t) > 4 ? '쉬는 날이에요.' : '이날은 전담 수업이 없어요.'} ${btn('nb:sp:slot:' + t + ':0', '보강 넣기', 'soft')}</p>`
    return {
      pill: title() + (data.rooms.length ? ` · ${data.rooms.length}개 반` : ''),
      title: hours
        ? `${t === today() ? '오늘' : md(t)} 수업 ${hours}시간`
        : t === today()
          ? '오늘 수업'
          : md(t),
      html: `<div class="glance spSide">${event ? `<p class="gday">${esc(event)}</p>` : ''}${body}</div>
 <div class="glinks">${jump('spWeek', '이번 주 준비', weekN(t), 'soft') + jump('spMark', '평가', undefined, 'soft') + jump('spNote', '반 메모', undefined, 'soft') + jump('spUnit', '단원', undefined, 'soft')}</div>`,
    }
  }

  // ── Progress of all classes ──────────────────────────────────────────────
  // One table per grade and subject. `tight` is the version beside the day.
  function board(tight) {
    const data = load(),
      teams = new Map()
    for (const c of data.rooms) {
      const k = c.sub + '|' + c.grade
      teams.set(k, [...(teams.get(k) || []), c])
    }
    if (!data.rooms.length || !data.all.length) return guide()
    const alerts = [],
      several = taught().length > 1
    const html = Array.from(teams.values(), (team) => {
      const mine = data.all.filter((u) => team[0].seq.some((v) => v.u.n === u.n))
      if (!mine.length)
        return `<p class="helper">${esc(team.map((c) => c.name).join(', '))}: 이 학년 단원이 아직 없어요. ${jump('spUnit', '단원 쓰기')}</p>`
      // Beside the day there is room for one unit: the first one not finished by all.
      const open = mine.find((u) => team.some((c) => c.seq.some((v) => v.u.n === u.n && !v.on)))
      return (tight ? [open || mine.at(-1)] : mine)
        .map((u) => unitTable(u, team, tight, several, alerts))
        .join('')
    }).join('')
    const warn = alerts
      .sort((a, b) => a.gap - b.gap)
      .slice(0, tight ? 1 : 6)
      .map((v) => `<p class="spWarn">${v.text}</p>`)
      .join('')
    return `<div class="spPlan ${tight ? 'tight' : ''}">${tight ? html + warn : warn + html}</div>`
  }
  function unitTable(u, team, tight, several, alerts) {
    const total = u.lessons.length,
      wide = tight ? 9 : LESSONS
    const parted = team.map((c) => c.seq.filter((v) => v.u.n === u.n)),
      nexts = parted.map((s) => {
        const j = s.findIndex((v) => !v.on)
        return j < 0 ? total : j
      })
    // A long unit shows the stretch the classes are in.
    const from = Math.max(0, Math.min(Math.min(...nexts) - 2, total - wide)),
      to = Math.min(total, from + wide)
    const front = Math.max(...nexts)
    const lines = team.map((c, k) => {
      const left = parted[k].filter((v) => !v.on).length
      let gap = '',
        cls = ''
      if (!left) gap = '끝'
      else if (u.test && u.test >= today()) {
        const room =
            before(c, u.test) -
            Math.max(0, c.seq.findIndex((v) => v.u.n === u.n) + nexts[k] - c.next),
          diff = room - left
        gap = diff > 0 ? '여유 ' + diff : diff ? -diff + ' 모자람' : '딱 맞음'
        if (diff < 0) {
          cls = 'late'
          alerts.push({
            gap: diff,
            text: `<b>${esc(c.name)}</b> ${esc(u.name)}: 남은 차시 ${left}개, ${md(u.test)} 평가까지 수업 ${Math.max(0, room)}시간이에요. 차시를 묶거나 보강이 ${-diff}시간 필요해요.`,
          })
        }
      }
      if (cls === '' && front - nexts[k] >= 3)
        alerts.push({
          gap: (nexts[k] - front) / 10,
          text: `<b>${esc(c.name)}</b> ${esc(u.name)}: 가장 앞선 반보다 ${front - nexts[k]}차시 늦어요.`,
        })
      const cells = parted[k]
        .slice(from, to)
        .map((v, j) => {
          const at = from + j,
            state = v.on ? 'on' : at === nexts[k] ? 'due' : ''
          return `<td>${btn(`nb:sp:cell:${c.i}:${u.n}:${at}`, v.on ? md(v.on).replace('월 ', '/').replace('일', '') : state ? '다음' : '', state, `${c.name} ${at + 1}차시`)}</td>`
        })
        .join('')
      return `<tr style="--c:${c.ink}"><th>${chip(c, 'nb:spRun:' + c.i, c.name + ' 진도 기록')}</th>${cells}<td class="gap ${cls}">${gap}</td></tr>`
    })
    return `<section><h3>${several ? esc(u.sub) + ' ' : ''}${u.grade ? esc(u.grade) + '학년 ' : ''}${esc(u.name)}${u.test ? `<small>평가 ${md(u.test)}</small>` : ''}${from ? `<small>${from + 1}차시부터</small>` : ''}</h3><div class="spScroll"><table><thead><tr><th></th>${u.lessons
      .slice(from, to)
      .map(
        (v, j) =>
          `<th title="${esc(v.title)}"><b>${from + j + 1}</b><span>${esc(v.title)}</span></th>`,
      )
      .join(
        '',
      )}<th>${u.test ? '평가까지' : ''}</th></tr></thead><tbody>${lines.join('')}</tbody></table></div></section>`
  }

  // ── Notebook pages ───────────────────────────────────────────────────────
  const pick = (i, n, k, value, options, label, style = '') =>
    `<select data-cell="${i}:${n}:${k}" aria-label="${esc(label)}" ${style}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
  const choose = (k, value, options, label) => {
    // Keep a value from another year or device even if it is not on the list.
    const all = [['', '—'], ...options.map((v) => [v, v])]
    if (value && !options.includes(value)) all.push([value, value])
    return pick('spClass', 0, k, value, all, label)
  }
  // Pages of one class are numbered by the class, and shown in the order of the list.
  const length = (i) =>
    perClass.includes(i)
      ? Math.max(1, ...classes().map((c) => c.i + 1))
      : i === 'spMark'
        ? Math.max(2, ...classes().map((c) => c.i * 2 + 2))
        : undefined
  function label(i, n) {
    const c = classes().find((v) => v.i === (i === 'spMark' ? n >> 1 : n))
    if (perClass.includes(i)) return c ? c.name : n + 1 + '번째 반 (비어 있음)'
    if (i === 'spMark')
      return (c ? c.name : (n >> 1) + 1 + '번째 반') + ' · ' + ((n % 2) + 1) + '학기'
    if (i === 'spUnit') {
      const name = String(field('spUnit', n, 'name') || ''),
        grade = String(field('spUnit', n, 'grade') || '')
      return n + 1 + (name ? ' · ' + (grade ? grade + '학년 ' : '') + name : '')
    }
  }
  function first(i) {
    const c = classes()[0]?.i ?? 0
    if (i === 'spMark') return c * 2 + half(today())
    if (perClass.includes(i)) return c
    if (i === 'spTime') return half(getDay())
    return 0
  }
  const tabs = (i, page) => {
    const rooms = classes()
    if (!rooms.length)
      return `<p class="helper">먼저 ${jump('spClass', '맡은 반')}을 채워 주세요.</p>`
    const here = i === 'spMark' ? page >> 1 : page
    return `<div class="spTabs">${rooms.map((c) => btn(`nb:${i}:${i === 'spMark' ? c.i * 2 + (page % 2) : c.i}`, esc(c.name), 'spChip ' + (c.i === here ? 'here' : ''), c.name, `style="--c:${c.ink}"`)).join('')}</div>`
  }
  const wrong = '<p class="helper">이 칸에는 아직 반이 없어요. 위에서 반을 골라 주세요.</p>'
  function pages(id, page) {
    const rooms = classes(),
      c = rooms.find((v) => v.i === (id === 'spMark' ? page >> 1 : page))
    switch (id) {
      // The day's right page has no room on a phone or an upright tablet.
      case 'spToday': {
        const t = getDay(),
          d = dayPage(t, off(t))
        return `<div class="spOne"><p class="helper">${md(t)} ${'월화수목금토일'[weekday(t)]}요일 · ${esc(d.pill)}</p><h2>${esc(d.title)}</h2>${d.html}<h2>반별 진도판</h2>${board(true)}</div>`
      }
      case 'spClass':
        return setup(rooms)
      case 'spTime':
        return timetable(page, rooms)
      case 'spWeek':
        return week(page, rooms)
      case 'spUnit':
        return unit(page)
      case 'spBoard':
        return (
          hint('반을 누르면 그 반의 진도 기록이, 칸을 누르면 날짜 고치기가 열려요.') +
          board(false) +
          links('spUnit|spTime')
        )
      case 'spRun':
        return tabs(id, page) + (c ? run(c) : wrong)
      case 'spMark':
        return tabs(id, page) + (c ? marks(c, page) : wrong)
      case 'spRoster':
        return (
          tabs(id, page) +
          (c
            ? hint('번호와 별명으로 적어 주세요. 실명과 연락처는 적지 않는 것이 안전해요.') +
              `<div class="bookLinks">${btn('nb:sp:names:' + c.i, '여러 명 한꺼번에 붙여 넣기', 'linkPage')}</div>` +
              table(
                '번호|별명|모둠|메모',
                list(c.size, (i) =>
                  tr([
                    i + 1,
                    input('a' + i, '별명'),
                    input('g' + i, '모둠'),
                    input('b' + i, '메모'),
                  ]),
                ),
              )
            : wrong)
        )
      case 'spNote':
        return (
          tabs(id, page) +
          (c
            ? hint('챙기지 않은 줄은 그 반 수업이 있는 날 오른쪽 쪽에 노란 글씨로 나와요.') +
              row('번호|챙길 것|!챙겼어요', 14) +
              note(c.name + ' 메모')
            : wrong)
        )
      case 'spStock':
        return (
          hint('모자란 것은 ‘살 것’에 표시해 두면 예산 품의 때 찾기 쉬워요.') +
          row('이름|있는 수|필요한 수|두는 곳|!살 것|메모', 18)
        )
      case 'spSafe':
        return safety()
    }
  }
  function setup(rooms) {
    const subs = taught(),
      ready = steps()
    return (
      `<div class="spMode"><div><b>${on() ? '전담으로 쓰는 중' : '담임으로 쓰는 중'}</b><span>${book().Y}학년도에만 적용돼요. 바꿔도 담임용 서식과 지난 기록은 지워지지 않아요.</span></div>${btn('nb:sp:' + (on() ? 'off' : 'on'), on() ? '담임으로 바꾸기' : '전담으로 쓰기', on() ? 'soft' : 'primary')}</div>` +
      grid(
        box(
          '과목',
          `<div class="spSubs">${[0, 1]
            .map(
              (k) =>
                `<label><span>${k ? '두 번째 과목 (있을 때만)' : '과목'}</span>${choose('s' + k, own(0, 's' + k), subjects, k ? '두 번째 과목' : '과목')}</label>${own(0, 's' + k) === '그 밖' ? fieldBox('x' + k, '과목 이름') : ''}`,
            )
            .join('')}</div>`,
        ) +
          box(
            '반 한꺼번에 넣기',
            `<div class="spFill"><label>학년<select id="spGrade">${list(6, (i) => `<option ${i === 4 ? 'selected' : ''}>${i + 1}</option>`)}</select></label><label>반 수<select id="spRooms">${list(15, (i) => `<option ${i === 3 ? 'selected' : ''}>${i + 1}</option>`)}</select></label><label>한 반 학생<select id="spSize">${list(40, (i) => `<option ${i === 25 ? 'selected' : ''}>${i + 1}</option>`)}</select></label>${btn('nb:sp:fill', '넣기', 'primary')}</div><p class="helper">예: 5학년, 4, 26을 고르고 넣기를 누르면 5-1부터 5-4까지 채워져요.</p>`,
          ),
      ) +
      table(
        subs.length > 1 ? '|반 이름|학생 수|과목' : '|반 이름|학생 수',
        list(Math.min(CLASSES, Math.max(8, (rooms.at(-1)?.i ?? 0) + 3)), (i) =>
          tr([
            `<i class="spDot" style="--c:${inks[i % inks.length]}"></i>`,
            input('c' + i, '반 이름'),
            input('n' + i, '학생 수'),
            ...(subs.length > 1 ? [choose('u' + i, own(0, 'u' + i), subs, '과목')] : []),
          ]),
        ),
        'spRooms',
      ) +
      `<div class="bookLinks">${jump('spTime', (ready[1] ? '✓ ' : '다음: ') + '전담 시간표') + jump('spUnit', (ready[2] ? '✓ ' : '') + '단원·차시') + jump('owner', '교시 시각')}</div>`
    )
  }
  const roomOptions = (rooms, blank = '') => [['', blank], ...rooms.map((c) => [c.i, c.name])]
  const tint = (rooms, v) =>
    `style="--c:${rooms.find((c) => String(c.i) === String(v))?.ink || 'transparent'}" class="${v === '' || v === '-' ? '' : 'spOn'}"`
  function timetable(page, rooms) {
    if (!rooms.length) return hint('먼저 맡은 반을 채워 주세요.') + links('spClass')
    const count = list35((p, d) => field('spTime', page, `t${p}_${d}`)).filter(
      (v) => v !== '',
    ).length
    return (
      hint(
        `교시마다 반을 고르세요. 지금 일주일에 <b id="spHours">${count}</b>시간이에요. 하루만 바뀌는 보강과 교체는 ‘이번 주 수업’에서 바꿔요.`,
      ) +
      table(
        ['교시', ...parts('월|화|수|목|금')],
        list(PERIODS, (p) =>
          tr([
            `${p + 1}교시<br><small>${clock(p)}</small>`,
            ...Array.from({ length: 5 }, (_, d) => {
              const v = field('spTime', page, `t${p}_${d}`)
              return pick(
                'spTime',
                page,
                `t${p}_${d}`,
                v,
                roomOptions(rooms),
                `${p + 1}교시`,
                tint(rooms, v),
              )
            }),
          ]),
        ),
        'spGrid',
      ) +
      `<div class="bookLinks">${page ? btn('nb:sp:copy', '1학기 시간표 가져오기', 'linkPage') : ''}${jump('spWeek', '이번 주 수업') + jump('owner', '교시 시각')}</div>`
    )
  }
  function week(page, rooms) {
    if (!rooms.length) return hint('먼저 맡은 반을 채워 주세요.') + links('spClass')
    const mon = dayAdd(monday(), page * 7),
      data = load(),
      days = Array.from({ length: 5 }, (_, d) => dayAdd(mon, d)),
      plans = days.map((t) => plan(t, data))
    const head = days.map(
      (t, d) => `${md(t)} ${'월화수목금'[d]}${off(t) ? `<br><small>${esc(off(t))}</small>` : ''}`,
    )
    const lessons = plans.flatMap((rows, d) => rows.filter((v) => v.c).map((v) => ({ ...v, d })))
    return (
      hint(
        '한 주만 바꾸는 시간표예요. 보강이나 교체가 있으면 그 칸만 바꾸세요. 테두리가 있는 칸이 바꾼 칸이에요.',
      ) +
      table(
        ['교시', ...head],
        list(PERIODS, (p) =>
          tr([
            p + 1 + '교시',
            ...days.map((t, d) => {
              const k = `x${p}_${d}`,
                once = String(field('spWeek', page, k) || ''),
                usual = off(t) ? '' : String(field('spTime', half(t), `t${p}_${d}`) || ''),
                name = rooms.find((c) => String(c.i) === usual)?.name
              return pick(
                'spWeek',
                page,
                k,
                once,
                [
                  ['', name ? name : '·'],
                  ['-', '수업 없음'],
                  ...rooms.map((c) => [c.i, '→ ' + c.name]),
                ],
                `${md(t)} ${p + 1}교시`,
                tint(rooms, once || usual).replace('class="', 'class="' + (once ? 'changed ' : '')),
              )
            }),
          ]),
        ),
        'spGrid',
      ) +
      box(
        '이번 주 수업 준비',
        lessons.length
          ? table(
              '언제|반|차시|준비물|조심할 것|!준비|!정리',
              lessons
                .map((v) => {
                  const w = v.done.length ? v.done[0] : v.first
                  return tr([
                    `${'월화수목금'[v.d]} ${v.p + 1}교시`,
                    chip(v.c),
                    w ? esc(lessonName(w)) + (v.done.length ? ' <b class="spOk">✓</b>' : '') : '—',
                    w ? esc(w.need) : '',
                    w?.care ? `<em class="spCare">${esc(w.care)}</em>` : '',
                    input(`r${v.p}_${v.d}`, '!준비'),
                    input(`z${v.p}_${v.d}`, '!정리'),
                  ])
                })
                .join(''),
              'spPrep',
            )
          : '<p class="helper">이번 주에는 수업이 없어요.</p>',
      ) +
      links('spBoard|spUnit|spStock')
    )
  }
  function unit(page) {
    const subs = taught(),
      name = String(field('spUnit', page, 'name') || '')
    return (
      hint(
        '한 쪽에 한 단원이에요. 앞쪽 단원부터 차례로 진도를 나가요. 제목 없이 차시 수만 적어도 진도를 셀 수 있어요.',
      ) +
      grid(
        fieldBox('grade', '학년?1/2/3/4/5/6') +
          (subs.length > 1 ? fieldBox('sub', '과목?' + subs.join('/')) : '') +
          fieldBox('name', '단원 이름') +
          fieldBox('test', '@단원 평가 날짜') +
          fieldBox('size', '%차시 수'),
        subs.length > 1 ? 5 : 4,
      ) +
      `<div class="bookLinks">${btn('nb:sp:paste:' + page, '차시 한꺼번에 붙여 넣기', 'linkPage')}</div>` +
      table(
        '차시|차시 제목|준비물 (쉼표로 나누기)|조심할 것',
        list(LESSONS, (j) =>
          tr([
            j + 1,
            input('l' + j, '차시 제목'),
            input('k' + j, '준비물'),
            input('w' + j, '조심할 것'),
          ]),
        ),
        'spUnits',
      ) +
      (name ? links('spBoard') : links('spClass|spTime'))
    )
  }
  function run(c) {
    if (!c) return wrong
    const room = load().by[c.i]
    if (!room.seq.length)
      return `<p class="helper">${esc(c.name)}에 맞는 단원이 아직 없어요. 단원 쪽에서 학년을 ${esc(c.grade || '비워')}${c.grade ? '학년으로 고르세요' : ' 두세요'}. ${jump('spUnit', '단원 쓰기')}</p>`
    const done = room.seq.filter((v) => v.on).length
    return (
      hint(
        `${room.seq.length}차시 가운데 <b id="spCount">${done}</b>차시를 했어요. 날짜를 지우면 하지 않은 차시로 돌아가요.`,
      ) +
      table(
        '단원|차시|한 날|한 일 · 다음에 할 것',
        room.seq
          .map(
            (v, k) =>
              `<tr class="${v.on ? 'spPast' : k === room.next ? 'spNext' : ''}"><td>${k && room.seq[k - 1].u.n === v.u.n ? '' : esc(v.u.name)}</td><td>${v.l + 1}. ${esc(v.title)}</td><td>${input(`d${v.u.n}_${v.l}`, '@한 날', 'spRun', c.i)}</td><td>${input(`m${v.u.n}_${v.l}`, '한 일', 'spRun', c.i)}</td></tr>`,
          )
          .join(''),
        'spRuns',
      )
    )
  }
  const column = (c, page, j) => {
    const [name = '', kind = '3단계'] = (parts(columns[c.sub] || columns[''])[j] || '').split(':'),
      h = field('spMark', page, 'h' + j),
      k = field('spMark', page, 'k' + j)
    return { name: h === '' ? name : String(h), kind: k || kind }
  }
  function marks(c, page) {
    const cols = Array.from({ length: COLUMNS }, (_, j) => ({ j, ...column(c, page, j) }))
    const cell = (i, { j, name, kind }) =>
      input(
        `v${i}_${j}`,
        kind === '확인'
          ? `!${i + 1}번 ${name}`
          : kind === '숫자'
            ? `%${name}`
            : kind === '글'
              ? name || '글'
              : `${name || '평가'}?잘함/보통/노력`,
      )
    return (
      hint(
        '칸 이름과 종류는 바꿀 수 있어요. 종류를 바꿔도 적은 값은 남아요. 공식 성적은 나이스에 입력해요.',
      ) +
      `<div id="spMissing">${missing(c, page)}</div>` +
      table(
        [
          '번호',
          ...cols.map(
            ({ j, name, kind }) =>
              `<div class="spCol"><textarea rows="1" data-cell="spMark:${page}:h${j}" aria-label="${j + 1}번째 칸 이름" spellcheck="false" placeholder="칸 이름">${esc(name)}</textarea>${pick(
                'spMark',
                page,
                'k' + j,
                kind,
                kinds.map((k) => [k, k]),
                `${j + 1}번째 칸 종류`,
              )}</div>`,
          ),
        ],
        list(c.size, (i) => {
          const nick = String(field('spRoster', c.i, 'a' + i) || '')
          return tr([`${i + 1}${nick ? ' ' + esc(nick) : ''}`, ...cols.map((v) => cell(i, v))])
        }),
        'spMarks',
      )
    )
  }
  // Who has nothing yet, for each column that has been started.
  function missing(c, page) {
    const out = []
    for (let j = 0; j < COLUMNS; j++) {
      const { name, kind } = column(c, page, j),
        empty = []
      if (kind === '글') continue
      for (let i = 0; i < c.size; i++) if (!field('spMark', page, `v${i}_${j}`)) empty.push(i + 1)
      if (empty.length && empty.length < c.size)
        out.push(
          `<b>${esc(name || j + 1 + '번째 칸')}</b> ${empty.length > 12 ? empty.length + '명 남음' : empty.join(', ') + '번'}`,
        )
    }
    return out.length
      ? '아직 안 한 학생　' + out.join('　')
      : '평가를 시작하면 아직 안 한 학생이 여기에 모여요.'
  }
  function safety() {
    return (
      hint(
        '과학실 안전점검은 한 달에 한 번 하는 학교가 많아요. 학교나 교육청 점검표가 있으면 그 양식이 먼저예요. 여기에는 확인한 내용을 적어 두세요.',
      ) +
      grid(fieldBox('date', '@점검한 날') + fieldBox('who', '점검한 사람')) +
      grid(
        box(
          '시설',
          check(
            '소화기 위치 · 압력|비상구 · 통로에 물건 없음|콘센트 · 전선 이상 없음|가스 · 수도 밸브 잠금|환기 장치 작동|세안 시설 · 구급함',
            'f',
          ),
        ) +
          box(
            '약품 · 기구',
            check(
              '약품장 잠금|이름표 · 유효 기한|폐수통 · 폐시약 나누어 보관|깨진 유리 기구 없음|가열 기구 이상 없음|정리 후 빈 용기 처리',
              'g',
            ),
          ) +
          box(
            '보호구 · 교육',
            check('보안경 · 장갑 · 실험복 수량|안전 수칙 붙어 있음|이달 안전교육 함', 'e'),
          ),
        3,
      ) +
      box('고칠 곳', row('무엇을|어디에 알렸나|@고친 날', 6)) +
      links('spStock|spWeek')
    )
  }

  // ── What the buttons do ──────────────────────────────────────────────────
  const put = (i, n, fields) => {
    const r = ensure(i, n)
    for (const [k, v] of Object.entries(fields)) {
      if (v === '') delete r.f[k]
      else r.f[k] = v
    }
    return persist([code(i, n)])
  }
  function after() {
    if (document.body.dataset.view === 'diary') side()
    else redraw()
  }
  // Period and class of one line on the day page.
  function lineAt(t, p) {
    const data = load(),
      v = plan(t, data)[p] || { p }
    return { data, v }
  }
  function finish(t, p, more = false) {
    const { v } = lineAt(t, p),
      next = v.c?.seq[v.c.next]
    if (!v.c) return
    if (!next) return msg('계획한 차시를 모두 마쳤어요. 단원을 더 적어 주세요.')
    if (v.done.length && !more) return
    put('spRun', v.c.i, { [`d${next.u.n}_${next.l}`]: t, [`p${next.u.n}_${next.l}`]: String(p) })
    msg(`${v.c.name} ${next.u.name} ${next.l + 1}차시까지 적었어요.`)
  }
  function sheet(t, p) {
    const { data, v } = lineAt(t, p),
      wk = weekN(t),
      d = weekday(t)
    if (d > 4) return msg('주말에는 수업을 넣을 수 없어요.')
    const once = String(field('spWeek', wk, `x${p}_${d}`) || ''),
      c = v.c
    const last = v.done?.at(-1),
      about = last || v.first
    show(
      `${md(t)} ${p + 1}교시${c ? ' · ' + esc(c.name) : ''}`,
      `<div class="spSheet">${
        about
          ? `<p><b>${esc(lessonName(about))}</b>${last ? ' <span class="spOk">✓ 마침</span>' : ''}</p>${last ? `<label class="papField"><span>한 일 · 다음에 할 것</span>${input(`m${last.u.n}_${last.l}`, '~한 일', 'spRun', c.i)}</label><div class="bottomActions">${btn(`nb:sp:undo:${t}:${p}`, '마침 취소', 'action')}${btn(`nb:sp:more:${t}:${p}`, '한 차시 더 했어요', 'action')}</div>` : ''}`
          : ''
      }${
        c
          ? `<h3>${esc(c.name)} 챙길 것</h3>${v.due?.length ? `<ul>${v.due.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div class="spAdd"><input type="text" id="spWho" inputmode="numeric" placeholder="번호" aria-label="학생 번호"><input type="text" id="spWhat" placeholder="예) 활동지 챙기기" aria-label="챙길 것">${btn('nb:sp:remind:' + c.i, '적기', 'action')}</div>`
          : ''
      }<h3>이날만 바꾸기</h3><p class="helper">보강이나 교체가 있을 때 이날 이 교시만 바꿔요.</p>${pick(
        'spWeek',
        wk,
        `x${p}_${d}`,
        once,
        [['', '시간표대로'], ['-', '수업 없음'], ...data.rooms.map((r) => [r.i, r.name])],
        '이날만 바꾸기',
      )}<div class="bookLinks">${c ? jump('spRun', c.name + ' 진도', c.i) + jump('spMark', '평가', c.i * 2 + half(t)) + jump('spNote', '반 메모', c.i) + jump('spRoster', '명렬', c.i) : jump('spClass', '맡은 반')}</div><div class="bottomActions">${btn('nb:sp:close', '완료', 'primary')}</div></div>`,
    )
  }
  function cellSheet(c, u, l) {
    const room = load().by[c],
      v = room?.seq.find((x) => x.u.n === u && x.l === l)
    if (!v) return
    show(
      `${esc(room.name)} · ${l + 1}차시`,
      `<div class="spSheet"><p><b>${esc(lessonName(v))}</b></p><label class="papField"><span>한 날</span>${input(`d${u}_${l}`, '@한 날', 'spRun', c)}</label><label class="papField"><span>한 일 · 다음에 할 것</span>${input(`m${u}_${l}`, '~한 일', 'spRun', c)}</label><div class="bottomActions">${v.on ? btn(`nb:sp:clear:${c}:${u}:${l}`, '안 한 차시로', 'action') : btn(`nb:sp:upto:${c}:${u}:${l}`, '여기까지 모두 했어요', 'action')}${btn('nb:sp:close', '완료', 'primary')}</div></div>`,
    )
  }
  const lines = (text) =>
    text
      .replace(/\r/g, '')
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean)
  function act([what, a, b, c]) {
    if (what === 'on' || what === 'off') {
      put('spClass', 0, { on: what === 'on' })
      msg(
        what === 'on'
          ? '전담으로 쓸게요. 과목과 반을 채워 주세요.'
          : '담임으로 쓸게요. 전담 기록은 그대로 남아 있어요.',
      )
      return after()
    }
    if (what === 'fill') {
      const grade = $('#spGrade').value,
        n = +$('#spRooms').value,
        size = $('#spSize').value,
        have = new Set(classes().map((v) => v.name)),
        add = {}
      let i = 0,
        put1 = 0
      for (let k = 1; k <= n; k++) {
        const name = grade + '-' + k
        if (have.has(name)) continue
        while (i < CLASSES && (own(0, 'c' + i) || add['c' + i])) i++
        if (i >= CLASSES) break
        add['c' + i] = name
        add['n' + i] = size
        put1++
      }
      if (!put1)
        return msg(
          classes().length >= CLASSES ? '반은 24개까지 넣을 수 있어요.' : '이미 넣은 반이에요.',
        )
      put('spClass', 0, add)
      msg(`${grade}학년 ${put1}개 반을 넣었어요.`)
      return after()
    }
    if (what === 'copy') {
      const from = {}
      list35((p, d) => (from[`t${p}_${d}`] = String(field('spTime', 0, `t${p}_${d}`) || '')))
      put('spTime', 1, from)
      msg('1학기 시간표를 가져왔어요.')
      return after()
    }
    if (what === 'done') {
      finish(a, +b)
      return after()
    }
    if (what === 'more') {
      finish(a, +b, true)
      sheet(a, +b)
      return after()
    }
    if (what === 'undo') {
      const { v } = lineAt(a, +b),
        gone = {}
      for (const x of v.done || []) {
        gone[`d${x.u.n}_${x.l}`] = ''
        gone[`p${x.u.n}_${x.l}`] = ''
      }
      if (v.c) put('spRun', v.c.i, gone)
      closeModal()
      msg('마침을 취소했어요.')
      return after()
    }
    if (what === 'slot') return sheet(a, +b)
    if (what === 'cell') return cellSheet(+a, +b, +c)
    if (what === 'clear') {
      put('spRun', +a, { [`d${b}_${c}`]: '', [`p${b}_${c}`]: '' })
      closeModal()
      return after()
    }
    if (what === 'upto') {
      // Start in the middle of a term: everything up to here counts as taught.
      const room = load().by[+a],
        end = room.seq.findIndex((v) => v.u.n === +b && v.l === +c),
        add = {}
      room.seq.slice(0, end + 1).forEach((v) => {
        if (!v.on) add[`d${v.u.n}_${v.l}`] = today()
      })
      put('spRun', +a, add)
      closeModal()
      msg(`${room.name} ${+c + 1}차시까지 한 것으로 적었어요.`)
      return after()
    }
    if (what === 'remind') {
      const text = $('#spWhat').value.trim(),
        who = $('#spWho').value.trim()
      if (!text) return msg('챙길 것을 적어 주세요.')
      const j = Array.from({ length: 14 }, (_, i) => i).find(
        (i) =>
          !String(field('spNote', +a, `r${i}_1`) || '').trim() || field('spNote', +a, `r${i}_2`),
      )
      if (j === undefined) return msg('반 메모가 가득 찼어요. 챙긴 것을 표시해 주세요.')
      put('spNote', +a, { [`r${j}_0`]: who, [`r${j}_1`]: text, [`r${j}_2`]: '' })
      closeModal()
      msg('다음 수업 때까지 오른쪽 쪽에 보여 줄게요.')
      return after()
    }
    if (what === 'paste')
      return show(
        '차시 한꺼번에 넣기',
        `<div class="spSheet"><p>한 줄에 한 차시씩 붙여 넣으세요. 준비물과 조심할 것은 | 로 나누거나, 엑셀에서 세 칸을 그대로 복사해도 돼요. 이 쪽의 차시를 새로 채워요.</p><textarea id="spText" rows="10" placeholder="빛의 직진&#10;볼록 렌즈로 빛 모으기 | 볼록 렌즈, 검은 종이 | 눈에 비추지 않기"></textarea><div class="bottomActions">${btn('nb:sp:lessons:' + a, '넣기', 'primary')}</div></div>`,
      )
    if (what === 'lessons') {
      const rows = lines($('#spText').value).slice(0, LESSONS)
      if (!rows.length) return msg('차시를 한 줄에 하나씩 적어 주세요.')
      const add = {}
      for (let j = 0; j < LESSONS; j++) {
        const [t = '', k = '', w = ''] = (rows[j] || '').split(/\t|\|/).map((v) => v.trim())
        add['l' + j] = t.replace(/^\d+\s*(차시|[.)])\s*/, '')
        add['k' + j] = k
        add['w' + j] = w
      }
      put('spUnit', +a, add)
      closeModal()
      msg(`${rows.length}차시를 넣었어요.`)
      return after()
    }
    if (what === 'names')
      return show(
        '별명 한꺼번에 넣기',
        `<div class="spSheet"><p>1번부터 한 줄에 한 명씩 붙여 넣으세요. 실명 대신 별명을 권해요.</p><textarea id="spText" rows="10"></textarea><div class="bottomActions">${btn('nb:sp:roster:' + a, '넣기', 'primary')}</div></div>`,
      )
    if (what === 'roster') {
      const rows = lines($('#spText').value).slice(0, 45)
      if (!rows.length) return msg('한 줄에 한 명씩 적어 주세요.')
      put(
        'spRoster',
        +a,
        Object.fromEntries(rows.map((v, i) => ['a' + i, v.replace(/^\d+\s*[.)번]?\s*/, '')])),
      )
      closeModal()
      return after()
    }
    if (what === 'close') {
      closeModal()
      return after()
    }
  }
  // A cell was changed by hand. Only what depends on it is drawn again.
  function changed(i, n, k, cell) {
    if (!i.startsWith('sp')) return
    const inPopup = !!cell.closest('#pop')
    if (i === 'spRun' && /^d/.test(k) && !cell.value) {
      delete ensure(i, n).f['p' + k.slice(1)]
    }
    if (inPopup) return document.body.dataset.view === 'diary' ? side() : undefined
    if (i === 'spRun' && /^d/.test(k)) {
      // Only the count and the colours: drawing again would end typing the date.
      const room = load().by[n],
        rows = $('.spRuns tbody')?.rows || []
      if (!room || rows.length !== room.seq.length) return
      $('#spCount').textContent = room.seq.filter((v) => v.on).length
      room.seq.forEach(
        (v, j) => (rows[j].className = v.on ? 'spPast' : j === room.next ? 'spNext' : ''),
      )
      return
    }
    if (i === 'spMark') {
      if (/^k/.test(k)) return redraw()
      const c = classes().find((v) => v.i === n >> 1),
        el = $('#spMissing')
      if (c && el) el.innerHTML = missing(c, n)
      return
    }
    if (i === 'spClass' && /^(s|x|u)\d/.test(k) && cell.tagName === 'SELECT') return redraw()
    if ((i === 'spTime' || i === 'spWeek') && cell.tagName === 'SELECT') {
      if (i === 'spWeek') return redraw()
      const room = classes().find((c) => String(c.i) === cell.value)
      cell.style.setProperty('--c', room?.ink || 'transparent')
      cell.classList.toggle('spOn', !!room)
      const hours = $('#spHours')
      if (hours)
        hours.textContent = list35((p, d) => field('spTime', n, `t${p}_${d}`)).filter(
          (v) => v !== '',
        ).length
    }
  }
  return {
    on,
    title,
    taught,
    pages,
    dayPage,
    board,
    act,
    changed,
    label,
    length,
    first,
    load,
    plan,
  }
}
