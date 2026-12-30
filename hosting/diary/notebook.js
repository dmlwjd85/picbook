window.jamNotebook = function (api) {
  const {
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
    getDay,
    goDay,
    getBooks,
    getDays,
    persist,
    blank,
    enter,
    mount,
    palette,
    flip,
  } = api
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const parts = (t) => (Array.isArray(t) ? t : t.split('|'))
  const band = '학습|생활|관계|자율·자치|동아리|진로|봉사|건강|칭찬'.split('|')
  const tags =
    '누가기록 · 관찰|결석 · 지각 · 서류|교과 성취 · 특기|자율 · 자치 · 동아리|진로활동|행동특성 · 종합의견|학생 상담|보호자 상담 · 연락|생활지도|학교폭력 관련|건강 · 투약 · 응급|안전사고 · 교육|민원 · 교육활동 침해|수업 아이디어 · 성찰|평가 계획 · 결과|기초학력 · 보정|공문 · 제출 마감|회의 결정 · 할 일|행사 · 체험학습|예산 · 품의 · 구입|연수 · 출장|개인 일정 · 마음'.split(
      '|',
    )
  const sections = {
    '학년 준비':
      'owner 나의_정보·교시_시각,prep 새_학년_준비,first 개학과_첫_주,resolve 올해_다짐,guide 사용_안내',
    '쨈 메모': 'jam 발라_두기 10,sticky 줄_메모·붙임_메모 5,quick 급히_할_일,later 언젠가_할_일 2',
    '연간·월간': 'annual 한_해_한눈에,term 학사_일정 2,monthly 월간_달력 13,goals 이달_한눈에 13',
    '주간·하루':
      'weeks 주간_목차,week 주간_계획 57,extra 이날_더_쓰기 394,events 특별한_하루_목록,special 특별한_하루 30',
    학급: 'timetable 시간표 2,rooms 전담·특별실,seat 자리_배치 4,teams 모둠 2,role 1인_1역,rules 우리_반_약속,classEvents 학급_행사,goods 준비물·게시,reply 회신_확인 2,grad 6학년_졸업_준비,classFund 학급운영비',
    학생: 'find 학생_찾기,roster 명렬표 2,survey 기초조사,health 건강·알레르기,card 학생_카드 32,log 누가기록 32,behave 행발_관찰 32,subject 교과_관찰 32,creative 창체_관찰 32,final 학기_말_종합 32,watch 관찰_메모 6,even 골고루_적었나_보기,birth 생일,praise 칭찬_기록,summary 관찰_요약,studentNote 학생_메모,privacy 개인정보_안내',
    '출결·과제':
      'att 출결 12,attYear 연간_출결_합계,proof 출결_기호·서류,homework 이달_과제 12,submit 제출물_체크,letter 통신문_회신,material 준비물_체크,homeCheck 과제_체크',
    상담: 'talk 학생_상담 32,parent 학부모_상담 32,consult 상담주간 2,talktime 상담_시간표 2,family 보호자_상담_기록 24,freeTalk 자유_상담 16,call 학부모_연락 2,life 생활지도_기록 8,talklog 상담_일지_목록 2',
    '수업·평가':
      'teach 내_수업,progress 월별_진도표 12,fortnight 2주_진도표 4,course 과목별_진도표 24,plan 평가_계획 4,eval 평가_기록 20,check 체크리스트 12,grade 점수표 6,lesson 수업_기록 28,open 수업_공개_준비,visit 수업_참관',
    업무: 'duty 올해_업무,job 업무별_연간_계획 4,colleague 함께_일하는_사람,due 업무_마감 13,monthTasks 이달_할_일 13,todo 업무_할_일 6,long 오래_걸리는_일 8,meetings 회의록_목록,meeting 회의록 24,training 연수_목록 3,learn 연수_기록 7,docs 공문_처리 8,ledger 예산_한눈에,purchase 품의·구입_기록 4,contacts 연락처 2,neis NEIS_진행표 2',
    '기록·태그': 'collect 기록_모아_두기 9,polish 문장_다듬기 6,legend 태그_범례,tag 태그_색인 22',
    공책: 'ruled 줄_공책 6,wide 넓은_줄 2,square 모눈_공책 4,dots 점_공책 4,plain 무지_공책 2,cornell 코넬_노트 2,double 2단_공책 2,checknote 할_일_공책 2',
    '칠판·스티커':
      'black 칠판,white 화이트보드,grid 모눈_판,board 오늘의_칠판,boardplan 판서_계획 4,stickers 스티커_서랍',
    '학년 마무리':
      'end 학기_마무리_체크,review 한_해_돌아보기 2,letterEnd 전하고_싶은_말 2,nextYear 다음_학년_준비,notes 자유_메모,thanks 마침표',
    // For a teacher of one subject. Shown only in a school year set to 전담.
    전담: 'spToday 오늘_수업,spClass 맡은_반,spTime 전담_시간표 2,spUnit 단원·차시 24,spWeek 이번_주_수업 57,spBoard 반별_진도판,spRun 진도_기록 24,spMark 반별_평가 48,spRoster 반별_명렬 24,spNote 반_메모 24,spStock 교구·약품 4,spSafe 과학실_안전점검 12',
  }
  const groups = Object.keys(sections),
    catalog = {}
  for (const [g, t] of Object.entries(sections))
    for (const s of t.split(',')) {
      const [id, label, n = 1] = s.split(' ')
      catalog[id] = { label: label.replaceAll('_', ' '), g, n: +n }
    }
  const studentIds = parts('card|talk|behave|subject|creative|final|log|parent')
  const monthsIds = parts('monthly|goals|due|monthTasks')
  const schoolMonths = parts('att|homework|progress|spSafe')
  const sessionIds = parts('term|timetable|reply|consult|talktime|neis|review|spTime')
  const weekdays = Array.from('월화수목금토일')
  let Y = year(getDay()),
    id = 'home',
    page = 0,
    current,
    route = '',
    group = -1,
    back = [],
    focusMode = false
  const code = (i, p = 0, y = Y) => 'book:' + y + ':' + i + ':' + p
  const read = (i, p = 0) => getBooks()[code(i, p)]
  const ensure = (i, p = 0) => (getBooks()[code(i, p)] ??= { ...blank(), f: {} })
  const field = (i, n, k) => read(i, n)?.f?.[k] ?? ''
  const get = (k) => field(id, page, k)
  const activeKey = () => code(id, page)
  const format = (i) => catalog[i]?.label || '교무수첩'
  const start = () => Y + '-02-01'
  const dayN = (t) => Math.round((date(t) - date(start())) / 86400000)
  const full = () => dayN(Y + 1 + '-03-01')
  const monday = () => dayAdd(start(), -(date(start()).getDay() + 6) % 7)
  const weekN = (t) => Math.floor((dayN(t) - dayN(monday())) / 7)
  const length = (i) =>
    i === 'extra'
      ? full()
      : i === 'week' || i === 'spWeek'
        ? weekN(dayAdd(start(), full() - 1)) + 1
        : (subject.length(i) ?? (catalog[i]?.n || 1))
  const mon = (n) => key(new Date(Y, 1 + n, 1, 12)).slice(0, 7)
  const mlabel = (n) => mon(n).replace('-', '년 ') + '월'
  const dayOf = (n, d) => key(new Date(Y, 1 + n, d, 12))
  const count = (n) => new Date(Y, 2 + n, 0).getDate()
  const suggestedMonth = () => (year(getDay()) === Y ? ((+getDay().slice(5, 7) + 9) % 12) + 1 : 1)
  const defaultPage = (i) =>
    monthsIds.includes(i)
      ? suggestedMonth()
      : schoolMonths.includes(i)
        ? suggestedMonth() - 1
        : i === 'extra'
          ? Math.max(0, dayN(getDay()))
          : i === 'week' || i === 'spWeek'
            ? Math.max(0, weekN(getDay()))
            : catalog[i]?.g === '전담'
              ? subject.first(i)
              : 0
  function label(i, n) {
    if (monthsIds.includes(i)) return mlabel(n)
    if (schoolMonths.includes(i)) return mlabel(n + 1)
    if (i === 'week' || i === 'spWeek') return n + 1 + '주 · ' + md(dayAdd(monday(), n * 7))
    if (i === 'extra') return dayAdd(start(), n)
    if (i === 'tag') return '# ' + tags[n]
    if (i === 'collect') return band[n]
    if (i === 'contacts') return ['학교 안', '기관 · 업체'][n]
    if (i === 'letterEnd') return ['우리 반 아이들에게', '내년의 나에게'][n]
    if (i === 'roster') return ['가 묶음', '나 묶음'][n]
    if (sessionIds.includes(i)) return n + 1 + '학기'
    if (catalog[i]?.g === '전담') return subject.label(i, n) ?? n + 1 + ' / ' + length(i)
    if (studentIds.includes(i)) return n + 1 + '번 ' + field('card', n, 'name')
    if (i === 'job') return '업무 ' + (n + 1) + ' · ' + field('job', n, 'name')
    return n + 1 + ' / ' + length(i)
  }
  const jump = (i, t = format(i), n = defaultPage(i), c = 'linkPage') =>
    btn('nb:' + i + ':' + n, esc(t), c)
  const links = (a, n) =>
    `<div class="bookLinks">${parts(a)
      .map((i) => jump(i, format(i), n))
      .join('')}</div>`
  const grid = (s, n = 2) => `<div class="paperGrid" style="--cols:${n}">${s}</div>`
  const box = (name, text, c = '') =>
    `<section class="paperBox ${c}"><h3>${esc(name)}</h3>${text}</section>`
  const hint = (t) => `<p class="helper">${t}</p>`
  const countTag = (i) => (length(i) > 1 ? `<small>${length(i)}</small>` : '')
  const used = (v) =>
    !!v &&
    (!!v.photo ||
      !!v.pen?.length ||
      !!v.decals?.length ||
      !!v.funds?.length ||
      !!v.rows?.length ||
      Object.values(v.f || {}).some(Boolean))
  const yearList = () =>
    list(
      9,
      (i) =>
        `<option ${Y === year(today()) + i - 4 ? 'selected' : ''} value="${year(today()) + i - 4}">${year(today()) + i - 4}학년도</option>`,
    )
  function directory(g = -1) {
    const groupsShown = g < 0 ? shelf(true) : [groups[g]]
    return groupsShown
      .map(
        (name) =>
          `<section class="indexGroup" style="--tint:${hue(name)}"><h3>${name}</h3><div>${Object.entries(
            catalog,
          )
            .filter(([i, v]) => v.g === name && fits(i))
            .map(([i, v]) =>
              btn('nb:' + i + ':' + defaultPage(i), v.label + countTag(i), 'indexEntry'),
            )
            .join('')}</div></section>`,
      )
      .join('')
  }
  function hue(g) {
    return (
      [349, 22, 159, 208, 263, 327, 166, 30, 216, 346, 150, 275, 28, 179, 188][groups.indexOf(g)] ||
      350
    )
  }
  // 전담 comes first in a year set to it and is out of sight in any other. The
  // forms for one's own class then stand at the end of the contents.
  const homeroom = parts('학급|학생|출결·과제|상담')
  function shelf(all = false) {
    const own = groups.filter((g) => g !== '전담')
    if (!subject.on()) return own
    return [
      '전담',
      ...own.filter((g) => !homeroom.includes(g)),
      ...(all ? own.filter((g) => homeroom.includes(g)) : []),
    ]
  }
  const fits = (i) => i !== 'spSafe' || subject.taught().includes('과학')
  const who = () => subject.title() || `${profile.grade}학년 ${profile.room}반`
  const yearbar = () => `<select class="bookYear" aria-label="학년도">${yearList()}</select>`
  function home() {
    const cover =
      profile.theme === 1
        ? 'forest'
        : profile.theme === 2
          ? 'ink'
          : ['spring', 'day5', 'day7', 'day10'][Math.floor((suggestedMonth() - 1) / 3)]
    const task = Array.from({ length: 10 }, (_, p) =>
      Array.from({ length: 7 }, (_, j) => +!!field('jam', p, 'ok' + j)).reduce((a, b) => a + b, 0),
    ).reduce((a, b) => a + b, 0)
    // In February the closing year and the coming year are both in use.
    const now = today(),
      other =
        +now.slice(5, 7) === 2 && [year(now), year(now) + 1].includes(Y) ? 2 * year(now) + 1 - Y : 0
    return `${other ? `<p class="helper twoYears">2월에는 두 학년도 수첩을 함께 써요. 지금은 <b>${Y}학년도</b> ${Y === year(now) ? '마무리' : '준비'} 수첩이에요. ${btn('nb:year:' + other, other + '학년도 ' + (other > Y ? '준비' : '마무리') + ' 수첩 열기', 'soft')}</p>` : ''}<div class="indexTop"><div><small>${esc(profile.name)} 선생님 · ${esc(who())}</small><h2>쨈 교무수첩</h2>${input('target', '올해 우리 반 한 줄 목표', 'home', 0)}</div><aside>${image(cover)}</aside><div class="bookLinks">${jump('jam', '쨈 메모 · ' + task + '/70') + (subject.on() ? jump('spWeek') + jump('spBoard') + jump('spMark') : jump('week', '이번 주') + jump('find') + jump('att')) + jump('todo') + jump('black', '수업 모드')}</div></div>
 <div class="monthsRow">${list(13, (n) => jump('monthly', (n === 0 || n === 12 ? String(Y + (n === 12 ? 1 : 0)).slice(2) + '.' : '') + Number(mon(n).slice(5)) + '월', n, n === suggestedMonth() ? 'selMonth' : ''))}</div>
 <div class="indexHeading"><h3>전체 목차</h3><input type="search" id="findPage" placeholder="서식 이름으로 찾기" aria-label="서식 찾기"></div>
 <div class="indexGroups">${directory()}</div>`
  }
  function input(k, title, i = id, n = page, aux = '') {
    const name = title.replace(/^[!@~%]/, '').split('?')[0],
      value = field(i, n, k)
    const attr = `data-cell="${i}:${n}:${k}" aria-label="${esc(name)}" ${aux}`
    if (title.startsWith('!')) return `<input type="checkbox" ${attr} ${value ? 'checked' : ''}>`
    if (title.includes('?'))
      return `<select ${attr}><option value="">—</option>${title
        .split('?')[1]
        .split('/')
        .map((t) => `<option ${value === t ? 'selected' : ''}>${esc(t)}</option>`)
        .join('')}</select>`
    if (title.startsWith('@')) return `<input type="date" ${attr} value="${esc(value)}">`
    if (title.startsWith('%'))
      return `<input type="number" step="any" ${attr} value="${esc(value)}">`
    return `<textarea rows="${title.startsWith('~') ? 4 : 1}" ${attr} spellcheck="false" placeholder="${i === 'home' ? esc(title) : ''}">${esc(value)}</textarea>`
  }
  const clean = (t) => t.replace(/^[!@~%]/, '').split('?')[0]
  const fieldBox = (key, t, i, n) =>
    `<label class="papField ${t[0] === '!' ? 'checkField' : ''}"><span>${clean(t)}</span>${input(key, t, i, n)}</label>`
  const form = (items, prefix = 'a', cols = 2) =>
    grid(
      parts(items)
        .map((t, j) => fieldBox(prefix + j, t))
        .join(''),
      cols,
    )
  const check = (items, prefix = 'c') =>
    `<div class="checks">${parts(items)
      .map((t, j) => fieldBox(prefix + j, '!' + t))
      .join('')}</div>`
  function table(head, rows, c = '') {
    return `<table class="workTable ${c}"><thead><tr>${parts(head)
      .map(
        (t) =>
          `<th class="${t[0] === '!' ? 'tiny' : t[0] === '@' ? 'datecol' : ''}">${clean(t)}</th>`,
      )
      .join('')}</tr></thead><tbody>${rows}</tbody></table>`
  }
  const tr = (cells) => '<tr>' + cells.map((x) => '<td>' + x + '</td>').join('') + '</tr>'
  const row = (items, n = 12, p = 'r', labels = null) =>
    table(
      [labels ? '구분' : '번호', ...parts(items)],
      list(n, (i) =>
        tr([labels ? labels[i] : i + 1, ...parts(items).map((t, j) => input(p + i + '_' + j, t))]),
      ),
    )
  const students = (titles, fn, c = '') =>
    table(
      ['번호 · 이름', ...parts(titles)],
      list(32, (i) =>
        tr([jump('card', i + 1 + ' ' + field('card', i, 'name'), i, 'studentLink'), ...fn(i)]),
      ),
      c,
    )
  const studentRows = (titles, p = 'n') =>
    students(titles, (i) => parts(titles).map((t, j) => input(p + i + '_' + j, t)))
  const note = (t, p = 'memo', c = '') =>
    `<div class="longnote ${c}"><h3>${t}</h3>${input(p, '~' + t)}</div>`
  const checkTable = (n = 8) =>
    students(
      Array.from({ length: n }, (_, j) => input('topic' + j, '항목 ' + (j + 1))),
      (i) =>
        Array.from({ length: n }, (_, j) =>
          input('c' + i + '_' + j, '!' + (i + 1) + '번 ' + (j + 1) + '번 항목'),
        ),
      'checkTable',
    )
  const subjectDays = '월|화|수|목|금'
  const periods = parts('아침|1교시|2교시|3교시|4교시|점심|5교시|6교시|7교시|방과후')
  const moods = '오늘의 마음?신나요/좋아요/그냥요/지쳐요/속상해요'
  const holidays = {
    '01-01': '새해 첫날',
    '03-01': '삼일절',
    '05-01': '노동절',
    '05-05': '어린이날',
    '06-06': '현충일',
    '07-17': '제헌절',
    '08-15': '광복절',
    '10-03': '개천절',
    '10-09': '한글날',
    '12-25': '성탄절',
  }
  const specialDays = {
    '2027-02-06': '설 연휴',
    '2027-02-07': '설날',
    '2027-02-08': '설 연휴',
    '2027-02-09': '대체공휴일',
    '2027-05-01': '노동절',
    '2027-05-03': '대체공휴일',
    '2027-05-13': '부처님오신날',
    '2027-07-17': '제헌절',
    '2027-07-19': '대체공휴일',
    '2027-08-16': '대체공휴일',
    '2027-09-14': '추석 연휴',
    '2027-09-15': '추석',
    '2027-09-16': '추석 연휴',
    '2027-10-04': '대체공휴일',
    '2027-10-11': '대체공휴일',
    '2027-12-27': '대체공휴일',
    '2028-01-26': '설 연휴',
    '2028-01-27': '설날',
    '2028-01-28': '설 연휴',
  }
  const holiday = (t) => specialDays[t] || holidays[t.slice(5)] || ''
  const schoolDates = [
    '시업식 · 입학식|학부모 총회|1학기 상담주간|현장체험학습|재량휴업일|여름방학식|수학여행|졸업앨범 단체 촬영|진로 체험 · 중학교 탐방',
    '2학기 개학식|2학기 상담주간|학예회 · 발표회|겨울방학식|종업식|재량휴업일|중학교 배정 원서|졸업앨범 개인 촬영|중학교 배정 발표|졸업식',
  ].map(parts)
  function calendar(n, mini = false) {
    const first = (date(dayOf(n, 1)).getDay() + 6) % 7
    return `<div class="monthGrid ${mini ? 'miniMonth' : ''}">${weekdays.map((d) => '<b>' + d + '</b>').join('')}${'<div></div>'.repeat(first)}${list(
      count(n),
      (i) => {
        const t = dayOf(n, i + 1),
          s = holiday(t)
        return `<div class="${s ? 'holiday' : ''} ${t === today() ? 'now' : ''}">${jump('extra', i + 1, dayN(t), 'dateLink')}${mini ? '' : `<small>${s}</small>${input('day' + i, t, 'monthly', n)}`}</div>`
      },
    )}</div>`
  }
  const yearGrid = () =>
    grid(
      list(13, (n) => box(mlabel(n), calendar(n, true) + jump('monthly', '월간 열기', n))),
      4,
    )
  const datedLinks = (n) =>
    `<div class="bookLinks">${
      list(length('week'), (i) => {
        const a = dayAdd(monday(), i * 7),
          b = dayAdd(a, 6)
        return a.startsWith(mon(n)) || b.startsWith(mon(n)) ? jump('week', i + 1 + '주', i) : ''
      }) +
      jump('monthly', '달력', n) +
      jump('goals', '목표', n) +
      jump('due', '업무 마감', n) +
      (n ? jump('att', '출결', n - 1) + jump('progress', '진도표', n - 1) : '') +
      jump('jam', '쨈 메모')
    }</div>`
  const monthNames = (from, n) => Array.from({ length: n }, (_, i) => mlabel(from + i))
  function planner() {
    switch (id) {
      case 'owner':
        return (
          form('학교|학년 · 반|이름|교무실 전화|메일|나의 업무', 'a', 3) +
          row('시작|종료|메모', 10, 'p', periods)
        )
      case 'guide':
        return grid(
          box(
            '처음에는',
            '학년도를 확인하고 나의 정보와 시간표를 채워요. 탭 이름을 누르면 관련 서식을 볼 수 있어요.' +
              links('owner|timetable'),
          ) +
            box(
              '기록하는 법',
              '칸을 눌러 키보드로 쓰거나 펜을 바로 대세요. 펜 아이콘으로 굵기와 색을 고르고, 영역 선택으로 필기를 옮기세요. 읽기 상태에서는 양쪽 가장자리를 쓸어 넘겨요.',
            ) +
            box(
              '쨈 메모',
              '발라 두기에 기록하고 대상과 옮기기를 선택하세요. 같은 쪽의 글과 손글씨는 # 색인으로 다시 찾아볼 수 있어요.' +
                links('jam|legend'),
            ) +
            box(
              '보관과 수업',
              '실명 대신 번호를 쓰고 민감한 내용은 적지 마세요. 설정에서 백업하고 큰 화면에는 칠판만 띄우세요.' +
                links('privacy|black'),
            ),
        )
      case 'prep':
        return (
          grid(
            box('새 학년을 준비하는 2월', calendar(0, true)) +
              box(
                '2월에 챙길 것',
                check(
                  '업무 분장 · 학년 배정|교육과정 · 학년 협의 날짜|교실 위치 · 열쇠 · 비품|명렬표 · 반 편성 자료|전 담임 인수인계|시간표 · 전담 시간|첫날 안내장 · 가정통신문|학급 규칙 초안|전입 · 전출 확인',
                ),
              ),
          ) +
          note('인수인계 메모') +
          links('first|roster|timetable')
        )
      case 'first':
        return (
          grid(
            box(
              '개학 전',
              check(
                '교실 청소 · 환기|이름표 · 사물함 번호|자리 배치|첫날 할 말 정리|교과서 수량|급식 · 하교 동선',
              ),
            ) +
              box(
                '첫날',
                check(
                  '출석 · 연락처|자기소개 · 선생님 소개|학급 약속 정하기|가정통신문 배부|알레르기 · 건강 확인|하교 지도',
                  'd',
                ),
              ) +
              box(
                '첫 주',
                check(
                  '기초조사서|1인 1역 정하기|시간표 안내|학부모 연락 채널|상담 신청|첫 주 돌아보기',
                  'w',
                ),
              ),
            3,
          ) + note('첫 주 돌아보기')
        )
      case 'resolve':
        return form(
          '~올해 꼭 해 보고 싶은 것|~우리 반이 이런 반이면 좋겠어요|~나를 위한 작은 약속',
          'a',
          1,
        )
      case 'annual':
        return links('term|monthly|weeks|duty') + yearGrid()
      case 'term':
        return (
          row(
            '학교 행사|평가 · 업무|쉬는 날 · 방학|!학교 확인',
            page ? 6 : 7,
            'r',
            monthNames(page ? 7 : 0, page ? 6 : 7),
          ) +
          box(
            '학교에서 확인할 날',
            form(
              schoolDates[page ? 1 : 0].map((t) => '@' + t),
              'dates',
              3,
            ),
          ) +
          links('grad')
        )
      case 'monthly':
        return (
          datedLinks(page) +
          calendar(page) +
          form('학교 행사|평가|업무 마감|이달 쨈 비우기', 'm', 4)
        )
      case 'goals':
        return (
          datedLinks(page) +
          hint(
            '쉬는 날　' +
              (list(count(page), (i) =>
                holiday(dayOf(page, i + 1))
                  ? i + 1 + '일 ' + holiday(dayOf(page, i + 1)) + '　'
                  : '',
              ) || '학교 달력에서 확인해 주세요.'),
          ) +
          form('이달의 목표 1|이달의 목표 2|~이달에 챙길 것|~쉬는 날 · 재량휴업') +
          row('할 일|기한|!완료', 8) +
          (page === 12 ? note('이번 달, 오래 기억할 장면') : '')
        )
      case 'weeks':
        return grid(
          list(13, (n) => box(mlabel(n), datedLinks(n))),
          3,
        )
      case 'week': {
        const monDay = dayAdd(monday(), page * 7)
        const dates = Array.from({ length: 7 }, (_, n) => dayAdd(monDay, n))
        const days = dates.map(
          (t, i) =>
            (dayN(t) < 0 || dayN(t) >= full()
              ? md(t)
              : jump('extra', md(t) + ' ' + weekdays[i], dayN(t))) +
            ' ' +
            holiday(t),
        )
        return (
          links('weeks|events|jam') +
          table(
            ['교시', ...days.slice(0, 5)],
            list(7, (j) =>
              tr([
                j + 1 + '교시',
                ...dates
                  .slice(0, 5)
                  .map(
                    (t, d) =>
                      input('class' + j + '_' + d, md(t) + ' ' + (j + 1) + '교시') +
                      `<label class="smallCheck">${input('tt' + j + '_' + d, '!전담')}전담</label>`,
                  ),
              ]),
            ) +
              ['알림장', '전달', '준비물', '숙제', '!가정통신문', '마음']
                .map((v, j) =>
                  tr([clean(v), ...dates.slice(0, 5).map((t, d) => input('s' + j + '_' + d, v))]),
                )
                .join(''),
            'weekly',
          ) +
          grid(
            box('토요일', days[5] + input('sat', '~토요일')) +
              box('일요일', days[6] + input('sun', '~일요일')) +
              box('이번 주 할 일', check('주간학습안내') + input('w', '~할 일')),
            3,
          ) +
          form(
            '주간학습안내|업무 마감 · D-day|우리 반 챙길 것|이번 주 나에게|쨈 미니|다음 주 준비',
            'x',
            3,
          )
        )
      }
      case 'extra': {
        const d = dayAdd(start(), page)
        return (
          `<div class="bookLinks">${btn('rec-' + d, '이날의 교실', 'linkPage') + jump('week', '이 주간으로', weekN(d)) + jump('monthly', '월간', (+d.slice(0, 4) - Y) * 12 + +d.slice(5, 7) - 2) + jump('events') + jump('log')}</div>` +
          hint(
            '학생은 번호로 기록해 주세요. 오늘의 기록　' +
              esc((getDays()[d]?.text || '').slice(0, 140)),
          ) +
          note('상담과 생활 메모') +
          form('학생 번호|@다시 볼 날짜|나에게 남길 한 줄', 'a', 3) +
          btn('nb:sendlog', '학생 누가기록에 추가', 'soft')
        )
      }
      case 'events':
      case 'meetings': {
        const i = id === 'events' ? 'special' : 'meeting'
        return table(
          ['쪽', '날짜', id === 'events' ? '어떤 날' : '회의 이름'],
          list(length(i), (p) =>
            tr([jump(i, p + 1, p), input('date', '@날짜', i, p), input('title', '제목', i, p)]),
          ),
        )
      }
      case 'special':
        return (
          links('events|jam') +
          grid(fieldBox('date', '@날짜') + fieldBox('title', '어떤 날 · 요일')) +
          grid(
            row('시각|순서|준비할 것|메모', 13, 'r', ['등교', ...periods, '업무 시간', '마무리']) +
              box(
                '오늘의 흐름',
                form(
                  '결석|지각|조퇴|결과|~오늘 할 일|~알림장|' +
                    moods +
                    '|쨈 미니|~내일 챙길 것|~출결 메모',
                ),
              ),
          )
        )
    }
  }

  function schoolForms() {
    switch (id) {
      case 'timetable':
        return (
          row(subjectDays, 8, 'p', periods.slice(1, 9)) +
          box(
            '장소 · 전담',
            row(
              subjectDays,
              7,
              'd',
              Array.from({ length: 7 }, (_, j) => j + 1 + '교시'),
            ),
          ) +
          form('전담 선생님|시정표|변경 시간 · 특별실|과목 색') +
          links('owner|rooms')
        )
      case 'rooms':
        return row('특별실 · 전담|' + subjectDays + '|메모', 12)
      case 'seat':
        return (
          form('@바꾼 날|@다음에 바꿀 날|기간|짝 정하는 법|살펴볼 것', 'a', 5) +
          box(
            '앞문　　　　　　　칠판 · 교탁　　　　　　　뒷문',
            `<div class="seats">${list(32, (i) => input('seat' + i, '자리 ' + (i + 1)))}</div>`,
          ) +
          note('배치 메모')
        )
      case 'teams':
        return grid(
          list(8, (j) => box(page * 8 + j + 1 + '모둠', input('group' + j, '~모둠원'))),
          4,
        )
      case 'role':
        return studentRows('1학기 역할|2학기 역할|!확인')
      case 'rules':
        return (
          row('우리 반 약속|정한 날', 10) +
          form('~약속을 지키면|~다시 이야기할 것|~우리 반 규칙|~함께 정한 것')
        )
      case 'classEvents':
        return row('@날짜|행사|준비|!확인')
      case 'goods':
        return grid(note('학급 준비물 · 살 것', 'buy') + note('교실 환경 · 게시판', 'post'))
      case 'reply':
      case 'letter':
      case 'submit':
      case 'material':
      case 'homeCheck':
      case 'check':
        return hint('표 맨 위 칸에 항목을 적고 번호별로 체크하세요.') + checkTable(10)
      case 'grad':
        return grid(
          ['수학여행', '졸업앨범', '중학교 배정', '졸업식']
            .map((t, j) =>
              box(
                t,
                fieldBox('date' + j, '@날짜') +
                  check(
                    [
                      '장소 · 일정|사전 답사 · 안전 점검|보호자 동의서|안전교육|방 배정 · 버스 명단',
                      '업체 · 일정|단체 촬영|개인 촬영|원고 · 교정|배부',
                      '원서 안내|원서 확인|배정 발표일|통지서 배부|예비소집 안내',
                      '졸업 사정회|졸업장 · 상장 명단|순서 · 리허설|꽃 · 사진 안내|졸업식 당일',
                    ][j],
                    'g' + j,
                  ) +
                  fieldBox('note' + j, '메모'),
              ),
            )
            .join(''),
        )
      case 'find':
        return (
          links('roster|survey|health|even|watch|privacy') +
          `<div class="studentGrid">${list(32, (i) => jump('card', i + 1 + '번 ' + field('card', i, 'name'), i))}</div>` +
          hint('번호를 누르면 상담, 행발, 교과, 창체 및 학기 말 기록을 모아 볼 수 있어요.')
        )
      case 'roster':
        return page
          ? studentRows('이름 · 별명|성별|생일|보호자 연락처|전입 · 전출|메모')
          : table(
              '번호|이름 · 별명|성별|생일|보호자 연락처|전입 · 전출|메모',
              list(32, (i) =>
                tr([
                  jump('card', i + 1, i),
                  ...['name', 'gender', 'birthday', 'tel', 'moved', 'note'].map((k, j) =>
                    input(
                      k,
                      ['이름 · 별명', '성별', '@생일', '보호자 연락처', '이동?전입/전출', '메모'][
                        j
                      ],
                      'card',
                      i,
                    ),
                  ),
                ]),
              ),
            )
      case 'survey':
        return students('가족 · 형제|좋아하는 것|잘하는 것|꿈 · 진로|살펴볼 것', (i) =>
          ['family', 'like', 'skill', 'dream', 'watch'].map((k) => input(k, k, 'card', i)),
        )
      case 'health':
        return students('알레르기|질환 · 투약|응급 연락', (i) =>
          ['allergy', 'med', 'urgent'].map((k) => input(k, k, 'card', i)),
        )
      case 'card':
        return (
          grid(
            `<div class="photoSlot">${current.photo ? `<img src="${current.photo}" alt="학생 카드 사진">${btn('nb:unphoto', '사진 지우기', 'soft')}` : '<label>＋ 사진 붙이기<input id="studentPhoto" type="file" accept="image/png,image/jpeg,image/webp"></label>'}</div>` +
              grid(
                [
                  ['name', '이름 · 별명'],
                  ['birthday', '@생일'],
                  ['tel', '보호자 연락처'],
                  ['family', '가족 · 형제자매'],
                  ['transport', '통학 · 하교'],
                  ['care', '방과후 · 돌봄'],
                  ['home', '사는 곳'],
                  ['urgent', '응급 연락'],
                ]
                  .map(([k, v]) => fieldBox(k, v))
                  .join(''),
              ),
          ) +
          grid(
            [
              ['allergy', '알레르기 · 건강'],
              ['med', '질환 · 투약'],
              ['like', '좋아하는 것'],
              ['skill', '잘하는 것'],
              ['dream', '꿈 · 진로'],
              ['watch', '함께 살펴볼 것'],
            ]
              .map(([k, v]) => fieldBox(k, v))
              .join(''),
            3,
          ) +
          form(
            '친구 관계 · 마음 날씨|이 아이의 반짝임|1학기 한 줄 기록|2학기 한 줄 기록|~작년 담임에게 들은 것|~다음 담임에게 전할 것',
          )
        )
      case 'log':
        return row('@날짜|영역 · #|있었던 일 · 관찰|어디서 왔나', 24)
      case 'behave':
      case 'subject':
      case 'creative':
        return (
          row(
            '@날짜|' +
              (id === 'subject'
                ? '과목'
                : id === 'behave'
                  ? '영역?생활/관계/건강/칭찬'
                  : '영역?자율·자치/동아리/진로/봉사') +
              '|본 그대로 · 사실|판단 · 지도|이어서 볼 것',
            10,
          ) +
          form(
            id === 'subject'
              ? '~과목별 세특 초안'
              : id === 'behave'
                ? '~강점 · 사실 근거|~변화 가능성과 지도|~행동특성 초안 메모|~다음 해 담임 선생님께'
                : '~자율·자치|~동아리|~진로|~봉사',
          )
        )
      case 'final':
        return (
          form(
            '~1학기 돌아보기|~2학기 돌아보기|@4번째 상담 날짜|상담 이어 쓰기|~이 학생에게 해 줄 한마디|~상담 정리',
          ) + box('생활기록부에 옮겼나요?', check('행발|교과|창체|출결|상담 정리'))
        )
      case 'watch':
        return grid(
          list(6, (i) =>
            box(
              '관찰 ' + (i + 1),
              form('번호 · 이름|@날짜', 'w' + i) + input('note' + i, '~관찰 사실'),
            ),
          ),
          3,
        )
      case 'even':
        return students(
          monthNames(0, 13).map((x) => x.slice(6)),
          (i) =>
            Array.from({ length: 13 }, (_, m) => {
              const marked = ['log', 'behave', 'subject', 'creative', 'talk', 'parent'].some((k) =>
                Object.values(read(k, i)?.f || {}).some((t) => String(t).startsWith(mon(m) + '-')),
              )
              return marked ? jump('card', '●', i) : input('ev' + i + '_' + m, '!기록 확인')
            }),
          'checkTable',
        )
      case 'birth':
        return grid(
          list(12, (i) =>
            box(
              i + 1 + '월 생일',
              list(32, (j) =>
                +field('card', j, 'birthday').slice(5, 7) === i + 1
                  ? jump('card', j + 1 + '번 · ' + field('card', j, 'birthday').slice(-2) + '일', j)
                  : '',
              ) + input('bd' + i, '생일 메모'),
            ),
          ),
          4,
        )
      case 'praise':
        return studentRows('칭찬한 일|@날짜')
      case 'summary':
        return students('1학기|2학기', (i) => [
          input('a2', '1학기', 'card', i),
          input('a3', '2학기', 'card', i),
        ])
      case 'privacy':
        return (
          box(
            '기록을 보호해요',
            '학생 번호와 별명을 쓰세요. 실명, 건강, 연락처, 사진 등 개인정보는 입력하지 마세요. 동기화를 켜면 비춤 계정에도 저장됩니다. 학교 지침을 확인하고 화면을 공유하기 전에는 칠판을 여세요. 백업에도 학생 정보가 들어갑니다.',
          ) + check('기기 잠금|수업 화면 가리기|백업 안전하게 보관|학년 말 자료 정리')
        )
      case 'studentNote':
        return note('학생 메모')
      case 'proof':
        return (
          form('출석 ○|결석 ／|지각 ×|조퇴 ◎|결과 △', 'sign', 5) +
          row('@날짜|학생 번호|서류|!받음', 18)
        )
      case 'att':
        return attendance()
      case 'attYear':
        return students('질병 결석|기타 결석|미인정 결석|인정 결석|지각|조퇴|결과|메모', (i) => {
          const tally = Array(7).fill(0)
          for (let n = 0; n < 12; n++)
            for (let j = 1; j <= count(n + 1); j++) {
              let v = field('att', n, 'd' + i + '_' + j)
              if (v) tally[+v - 1]++
            }
          return [...tally, input('sum' + i, '메모')]
        })
      case 'homework':
        return (
          fieldBox('title', '이달 과제') +
          studentRows(
            '과제 1?냄/안 냄/이번 주 안에/이번 달 안에|과제 2?냄/안 냄/이번 주 안에/이번 달 안에|과제 3?냄/안 냄/이번 주 안에/이번 달 안에|과제 4?냄/안 냄/이번 주 안에/이번 달 안에|메모',
          )
        )
      case 'talk':
      case 'parent': {
        const parent = id === 'parent'
        return (
          form(
            parent
              ? '보호자 이름 · 관계|연락처|연락 좋은 시간|연락 방법?전화/문자/알림장 앱|보호자 요청'
              : '상담 이유|함께 본 사람|마음 온도?추움/쌀쌀/보통/포근/따뜻',
            'a',
            3,
          ) +
          grid(
            list(3, (i) =>
              box(
                i + 1 + '번째 상담',
                form(
                  '@날짜|방법?대면/전화/문자/글|' +
                    (parent
                      ? '요청한 사람|~이야기한 내용|요청 사항|!학교에서 지켜보기|!다시 연락드리기'
                      : '계기 · 주제|기분 스티커|~이야기한 내용|이어서 할 일|!지켜보기|!다시 이야기하기|!보호자에게 알리기') +
                    '|@다음 약속',
                  'm' + i + '_',
                  1,
                ),
              ),
            ),
            3,
          )
        )
      }
      case 'consult':
        return studentRows('날짜 · 시간|방법|주제|!완료')
      case 'talktime':
        return form('@시작일|@끝나는 날') + row('시간|월|화|수|목|금', 14)
      case 'family':
        return grid(
          list(2, (i) =>
            box(
              '학부모 상담 ' + (i + 1),
              form('@날짜|학생|보호자|~보호자가 궁금한 것|~나눈 이야기 · 약속', 'f' + i, 1),
            ),
          ),
        )
      case 'freeTalk':
        return form('누구와|@날짜|주제?교우/학습/진로/생활/그 밖|기타 주제') + note('나눈 이야기')
      case 'call':
        return row('@날짜|번|방법|나눈 이야기|다시', 14)
      case 'life':
        return grid(
          list(2, (i) =>
            box(
              '생활지도 ' + (i + 1),
              form(
                '날짜 · 시간|장소|관련 학생 번호|보호자 연락|~있었던 일|~지도 · 조치|@다시 볼 날',
                'l' + i,
              ),
            ),
          ),
        )
      case 'talklog':
        return row('@날짜|번호 · 이름|대상?학생/학부모|방법|한 줄 요약|쪽', 18)
    }
  }
  const attendanceLabels = [
    '',
    '질병 결석',
    '기타 결석',
    '미인정 결석',
    '인정 결석',
    '지각',
    '조퇴',
    '결과',
  ]
  function attendance() {
    const n = count(page + 1)
    const symbols = [
      '·',
      ...Array(4).fill(field('proof', 0, 'sign1') || '／'),
      field('proof', 0, 'sign2') || '×',
      field('proof', 0, 'sign3') || '◎',
      field('proof', 0, 'sign4') || '△',
    ]
    const days = Array.from({ length: n }, (_, j) => j + 1)
    return (
      links('proof|attYear|homework') +
      hint('빈칸은 정상 출석이에요. 칸마다 결석 사유, 지각, 조퇴, 결과를 선택하세요.') +
      students(
        [
          ...days.map((j) => j + '<br>' + weekdays[(date(dayOf(page + 1, j)).getDay() + 6) % 7]),
          '결석',
          '지각',
          '조퇴',
          '결과',
        ],
        (i) => {
          const counts = [0, 0, 0, 0]
          const cells = days.map((j) => {
            const k = 'd' + i + '_' + j,
              v = +get(k) || 0
            if (v) counts[Math.max(v - 4, 0)]++
            return `<select data-cell="att:${page}:${k}" aria-label="${i + 1}번 ${j}일" class="att${v}" title="${attendanceLabels[v] || '출석'}">${symbols.map((s, a) => `<option value="${a || ''}" ${a === v ? 'selected' : ''}>${esc(s)} ${attendanceLabels[a] || '출석'}</option>`).join('')}</select>`
          })
          return [...cells, ...counts]
        },
        'attTable',
      ) +
      form('!월말 NEIS · 출석부 대조|@확인일|확인', 'att', 3)
    )
  }
  function work() {
    switch (id) {
      case 'teach':
        return row('학급 · 반|과목|주당 시간|교실') + note('올해 수업에서 지키고 싶은 것')
      case 'progress': {
        let starts = []
        for (let d = 1; d <= count(page + 1); d++) {
          let t = dayOf(page + 1, d)
          if (date(t).getDay() === 4) starts.push(md(dayAdd(t, -3)) + ' ~ ' + md(dayAdd(t, 1)))
        }
        return (
          datedLinks(page + 1) +
          row(['교과', ...starts], 14) +
          hint('목요일이 있는 달에 해당 주 진도를 기록해요.')
        )
      }
      case 'fortnight':
        return form('@시작일|@종료일') + row('교과|' + subjectDays + '|' + subjectDays)
      case 'course':
        return form('과목|학급') + row('@날짜|교시|단원 · 차시|한 일 · 다음 시간|!끝', 16)
      case 'plan':
        return form('학기|교과') + row('영역 · 성취기준|평가 내용 · 방법|시기|반영|안내', 14)
      case 'eval':
        return form('교과|단원|성취기준|@날짜', 'a', 4) + studentRows('평가?잘함/보통/노력|메모')
      case 'grade':
        return students(
          [...Array.from({ length: 8 }, (_, j) => input('name' + j, '평가 ' + (j + 1))), '합계'],
          (i) => [
            ...Array.from({ length: 8 }, (_, j) => input('p' + i + '_' + j, '%점수')),
            `<output data-total="${i}"></output>`,
          ],
        )
      case 'lesson':
        return form('단원|@날짜|배울 것|열기|~펼치기|~닫기|~돌아보기 · 다음엔|~준비물')
      case 'open':
        return grid(note('수업 공개 준비', 'plan') + note('받은 이야기 · 고칠 점', 'fix'))
      case 'visit':
        return (
          fieldBox('class', '참관한 수업') +
          grid(note('좋았던 점') + note('내 수업에 가져올 것', 'keep'))
        )
      case 'duty':
        return (
          grid(
            list(4, (i) =>
              box(
                '업무 ' + (i + 1),
                fieldBox('name', '업무 이름', 'job', i) +
                  jump('job', '연간 열기', i) +
                  btn('nb:task:' + i, '예산 열기', 'linkPage'),
              ),
            ),
            4,
          ) +
          grid(
            list(13, (i) =>
              box(
                mlabel(i),
                input('month' + i, '한 줄 현황') +
                  jump('due', '마감', i) +
                  jump('monthTasks', '할 일', i),
              ),
            ),
            5,
          ) +
          fieldBox('news', '이번 달에 생긴 일') +
          links('long|meetings|training|docs|colleague|ledger')
        )
      case 'job':
        return (
          fieldBox('name', '업무 이름') +
          btn('nb:task:' + page, '이 업무의 예산 열기', 'soft') +
          row('계획|추진 내용|확인할 것', 13, 'm', monthNames(0, 13))
        )
      case 'colleague':
        return fieldBox('work', '올해 내 업무') + row('누구|맡은 일|연락처')
      case 'due':
        return (
          datedLinks(page) +
          grid(
            calendar(page, true) +
              box(
                '이달의 마감',
                jump('monthTasks', '이달 할 일', page) + input('note', '~마감 메모'),
              ),
          ) +
          row('@마감|할 일|보낼 곳|!끝', 16)
        )
      case 'monthTasks':
        return datedLinks(page) + row('할 일|맡은 사람|@마감|@끝낸 날', 18)
      case 'todo':
        return row('할 일|@마감|!완료', 28)
      case 'long':
        return form('큰 일|기간') + row('단계|할 일|맡은 사람|@마감|!끝')
      case 'meeting':
        return (
          links('meetings|todo') +
          grid(fieldBox('title', '회의 이름') + fieldBox('date', '@날짜')) +
          form(
            '시간|장소|회의 종류?교직원회의/학년협의회/기타|함께한 사람|안건|정한 것|~나눈 이야기|~내가 할 일',
          ) +
          form('@마감 1|@마감 2|@마감 3', 'd', 3) +
          btn('nb:sendtodo', '내가 할 일을 업무 목록에 추가', 'soft')
        )
      case 'training':
        return (
          `<div id="hours"></div>` +
          row('@날짜|연수 이름|기간|%시간|기관|구분?직무/자율|!이수|한 줄 느낌', 14) +
          fieldBox('want', '다음에 듣고 싶은 것') +
          links('learn')
        )
      case 'learn':
        return (
          fieldBox('name', '연수') +
          grid(note('새로 알게 된 것') + note('교실에서 해 볼 것', 'more'))
        )
      case 'docs':
        return row('@받은 날|제목|@기한|!처리', 16)
      case 'purchase':
        return (
          hint(
            '품의·구입 기록은 준비용이에요. 실제 예산 잔액은 업무 예산 장부에 등록한 거래로만 계산해요.',
          ) +
          jump('ledger', '예산 장부로') +
          row('@날짜|품명|%금액|업체|!품의|!검수|!지출', 16)
        )
      case 'contacts':
        return row('이름 · 부서|연락처|메모', 24)
      case 'neis':
        return studentRows('!교과|!세특|!창체|!행특|!출결|!확인')
      case 'collect':
        return (
          links('polish|legend') +
          students(['사실 · 관찰', '변화 · 다음 지도', '관련 기록'], (i) => {
            const k = page === 0 ? 'subject' : page >= 3 && page <= 6 ? 'creative' : 'behave'
            return [
              input('fact' + i, '사실'),
              input('next' + i, '다음 지도'),
              jump(k, format(k), i),
            ]
          })
        )
      case 'polish':
        return (
          form('학생 번호|영역') + grid(note('본 그대로 · 사실') + note('다듬은 문장', 'draft'))
        )
      case 'legend':
        return grid(tags.map((t, i) => jump('tag', '# ' + t, i)).join(''), 3)
      case 'tag':
        return (
          `<div class="bookLinks">${Object.keys(getBooks())
            .filter((k) => k.startsWith('book:' + Y + ':') && getBooks()[k].f?.['tag' + page])
            .map((k) => {
              const [, , i, n] = k.split(':')
              return jump(i, format(i) + ' · ' + label(i, +n), +n)
            })
            .join('')}</div>` + row('@날짜|쪽|번호 · 대상|한 줄|!확인', 18)
        )
      case 'end':
        return (
          grid(
            box(
              '1학기',
              check(
                '출결 마감 · 확인|성적 처리 · 확인|생활기록부 점검|가정 안내문 · 통지|교실 · 사물함 정리|방학 생활 안내|다음 학기 시간표',
              ),
            ) +
              box(
                '2학기 · 학년 마무리',
                check(
                  '출결 · 성적 최종 확인|생활기록부 마감|졸업 · 진급 처리|학급 물품 반납|학생 정보 정리|다음 담임 인수인계|앱 기록 백업',
                  'z',
                ),
              ),
          ) + links('neis|nextYear|review')
        )
      case 'review':
        return form('~잘한 것|~아쉬웠던 것 · 다음엔|~기억하고 싶은 장면', 'a', 1)
      case 'nextYear':
        return (
          grid(
            calendar(12, true) +
              box(
                '다음 학년 준비',
                check(
                  '업무 희망 · 학년 희망|인수인계 메모|교실 짐 · 공용 물품|기록 백업|학생 정보 정리|새 수첩 준비',
                ),
              ),
          ) + note('다음 담임께')
        )
      case 'letterEnd':
        return note(label(id, page))
      case 'thanks':
        return box(
          '한 해 동안 수고 많았어요',
          image('t6') + fieldBox('gift', '~고마운 사람들과 나에게 한마디'),
          'closing',
        )
      case 'cornell':
        return grid(note('질문 · 열쇠말') + note('기록', 'write')) + fieldBox('sum', '~정리')
      case 'double':
        return grid(note('왼쪽') + note('오른쪽', 'two'))
      case 'checknote':
        return row('할 일|!완료', 18)
      case 'board':
        return (
          grid(note('오늘 할 일') + note('준비물', 'ready')) +
          row(
            '%모둠 점수',
            6,
            'r',
            Array.from({ length: 6 }, (_, i) => i + 1 + '모둠'),
          )
        )
      case 'boardplan':
        return form('@날짜|단원') + note('판서 계획')
      case 'black':
      case 'white':
      case 'grid':
      case 'ruled':
      case 'wide':
      case 'square':
      case 'dots':
      case 'plain':
      case 'notes':
        return note('내용', 'memo', id)
    }
  }

  const destinations = ['급히 할 일', '언젠가 할 일', '업무', '수업', '학생', '일정']
  const mapped = ['quick', 'later', 'todo', 'lesson', 'log', 'due']
  function memos() {
    switch (id) {
      case 'jam':
        return (
          links('quick|later|todo|lesson|log|due') +
          grid(
            list(7, (i) =>
              box(
                '쨈 메모 ' + (page * 7 + i + 1),
                input('memo' + i, '~발라 두기') +
                  input('target' + i, '옮길 곳?' + destinations.join('/')) +
                  btn('nb:send:' + i, '옮기기', 'linkPage') +
                  fieldBox('ok' + i, '!꺼내 먹음'),
              ),
            ),
            3,
          )
        )
      case 'sticky':
        return (
          links('talk|parent|log|watch|meeting|todo|due|progress|roster|legend') +
          grid(
            row('줄 메모|옮길 곳|!옮김', 14) +
              grid(
                ['학부모 연락', '공문 · 마감', '학생 관찰', '아이디어']
                  .map((t, j) => box(t, input('n' + j, '~' + t) + fieldBox('d' + j, '!옮겼어요')))
                  .join(''),
              ),
          )
        )
      case 'quick':
      case 'later':
        return row(id === 'quick' ? '할 일|언제까지|!완료' : '할 일|언제쯤|!완료', 18)
    }
  }
  function send(i, which) {
    const text = which === 'jam' ? get('memo' + i) : which === 'meeting' ? get('a7') : get('memo')
    if (!String(text).trim()) return msg('먼저 옮길 내용을 입력하세요.')
    let to =
      which === 'meeting'
        ? 'todo'
        : which === 'extra'
          ? 'log'
          : mapped[destinations.indexOf(get('target' + i))]
    if (!to) return msg('옮길 곳을 골라 주세요.')
    const put = (n) => {
      if (to === 'log' && (!Number.isInteger(n) || n < 0 || n > 31))
        return msg('학생 번호를 확인하세요.')
      let j = 0,
        r = ensure(to, n)
      if (to === 'lesson') {
        while (used(r) && n < length(to) - 1) r = ensure(to, ++n)
        if (used(r)) return msg('빈 수업 기록이 없어요.')
        r.f.a2 = text
      } else {
        const max = { quick: 18, later: 18, todo: 28, log: 24, due: 16 }[to]
        const col = to === 'log' ? 2 : to === 'due' ? 1 : 0
        while (j < max && r.f['r' + j + '_' + col]) j++
        if (j >= max) return msg('이 쪽이 가득 찼어요. 다음 쪽에 기록하세요.')
        r.f['r' + j + '_' + col] = text
        if (to === 'log') {
          r.f['r' + j + '_0'] = which === 'extra' ? dayAdd(start(), page) : today()
          r.f['r' + j + '_3'] = format(id)
        }
        if (which === 'meeting') r.f['r' + j + '_1'] = get('d0')
      }
      if (which === 'jam') current.f['ok' + i] = true
      persist([activeKey(), code(to, n)])
      closeModal()
      open(to, n)
      msg('옮겼어요. 원래 쪽에도 내용이 남아 있어요.')
    }
    if (to === 'log' && !Number(get('a0'))) {
      show(
        '학생 번호 선택',
        `<div class="studentGrid">${list(32, (i) => `<button data-num="${i}">${i + 1}번</button>`)}</div>`,
      )
      $$('#popup [data-num]').forEach((b) => (b.onclick = () => put(+b.dataset.num)))
    } else put(to === 'log' ? Number(get('a0')) - 1 : defaultPage(to))
  }
  function totals() {
    if (id === 'grade')
      $$('[data-total]', $('#leaves')).forEach((el) => {
        let x = 0
        for (let i = 0; i < 8; i++) x += Number(get('p' + el.dataset.total + '_' + i)) || 0
        el.textContent = Math.round(x * 100) / 100
      })
    if (id === 'training') {
      let a = 0,
        b = 0
      for (let n = 0; n < 3; n++)
        for (let j = 0; j < 14; j++) {
          const v = (k) => field('training', n, 'r' + j + '_' + k)
          if (!v(6)) continue
          if (v(5) === '자율') b += Number(v(3)) || 0
          else a += Number(v(3)) || 0
        }
      $('#hours').textContent =
        '올해 이수 시간　직무 ' + a + ' · 자율 ' + b + ' · 합계 ' + (a + b) + '시간'
    }
  }
  function updateCell(e) {
    const cell = e.target.closest('[data-cell]')
    if (!cell) return
    const [i, p, k] = cell.dataset.cell.split(':')
    const v = cell.type === 'checkbox' ? cell.checked : cell.value
    ensure(i, +p).f[k] = v
    persist([code(i, +p)])
    if (i.startsWith('sp')) subject.changed(i, +p, k, cell)
    if (cell.nodeName === 'TEXTAREA') fit(cell)
    if (i === 'att' && k.startsWith('d')) {
      // Only this cell's look and this student's four totals change. Building
      // the whole month again for one mark makes a tablet wait a second.
      const mark = +v || 0,
        row = cell.closest('tr'),
        counts = [0, 0, 0, 0]
      cell.className = 'att' + mark
      cell.title = attendanceLabels[mark] || '출석'
      for (const el of $$('select[data-cell]', row))
        if (+el.value) counts[Math.max(+el.value - 4, 0)]++
      counts.forEach((n, j) => (row.children[row.children.length - 4 + j].textContent = n))
    }
    totals()
  }
  function fit(el) {
    let size = el.rows === 1 ? 17 : 19
    el.style.fontSize = size + 'px'
    if (el.rows === 1) el.style.lineHeight = '28px'
    while (
      size > 12 &&
      (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 3)
    ) {
      size--
      el.style.fontSize = size + 'px'
      if (el.rows === 1 && size <= 14) el.style.lineHeight = '14px'
    }
  }
  const store = () => persist([activeKey()])
  const money = window.jamFund({
    ...api,
    save: store,
    draw: () => draw(),
    book: (i) => field('job', i, 'name'),
  })
  // Days without lessons: public holidays, vacations and the school's own days off.
  function off(t) {
    const on = (p, j) => (isDay(field('term', p, 'dates' + j)) ? field('term', p, 'dates' + j) : '')
    const [summer, autumn, winter] = [on(0, 5), on(1, 0), on(1, 3)]
    if (holiday(t)) return holiday(t)
    if ((summer && autumn && t > summer && t < autumn) || (winter && t > winter)) return '방학'
    return t === on(0, 4) || t === on(1, 5) ? '재량휴업일' : ''
  }
  const subject = window.jamSubject({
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
    side: api.side,
    redraw: () => {
      const wrap = $('.scrollPaper'),
        x = wrap?.scrollLeft || 0,
        y = wrap?.scrollTop || 0
      draw()
      $('.scrollPaper')?.scrollTo(x, y)
    },
    book: () => ({ Y, id, page }),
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
  })
  // The right page of a day for a teacher of one subject, or nothing for a homeroom.
  function lessonsOf(t, which) {
    const keep = Y
    Y = year(t)
    try {
      if (!subject.on()) return null
      const month = (+t.slice(0, 4) - Y) * 12 + +t.slice(5, 7) - 2,
        event = String(field('monthly', month, 'day' + (+t.slice(8) - 1)) || '').trim()
      return which === 'board'
        ? {
            pill: who(),
            title: '반별 진도판',
            html: `<div class="glance spSide">${subject.board(true)}</div>`,
          }
        : subject.dayPage(t, [holiday(t), event].filter(Boolean).join(' · '))
    } finally {
      Y = keep
    }
  }
  const whoOn = (t) => {
    const keep = Y
    Y = year(t)
    try {
      return who()
    } finally {
      Y = keep
    }
  }
  function validate(books, dayOk) {
    if (!books || Array.isArray(books) || typeof books !== 'object') return false
    return Object.entries(books).every(([k, v]) => {
      const [, y, i, p] = k.split(':')
      if (
        !/^book:\d{4}:[a-zA-Z]+:\d{1,4}$/.test(k) ||
        !(Object.hasOwn(catalog, i) || ['home', 'budget'].includes(i)) ||
        !dayOk(v) ||
        !v.f ||
        typeof v.f !== 'object' ||
        Array.isArray(v.f)
      )
        return false
      if (
        !Object.entries(v.f).every(
          ([a, b]) => /^[a-zA-Z][\w]*$/.test(a) && ['string', 'boolean'].includes(typeof b),
        )
      )
        return false
      if (v.photo && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.photo)) return false
      return i !== 'budget' || money.valid(v, +y)
    })
  }
  function tabbar() {
    return `<div class="nbTabs">${
      btn('notebook', ic('book') + ' 목차', id === 'home' ? 'picked' : '') +
      shelf()
        .map((g) =>
          btn(
            'nb:group:' + groups.indexOf(g),
            g,
            catalog[id]?.g === g ? 'picked' : '',
            '',
            `style="--tint:${hue(g)}"`,
          ),
        )
        .join('')
    }</div>`
  }
  function bookbar() {
    const max = length(id)
    const nav =
      max === 1
        ? ''
        : `<div class="pager">${arrow('nb:previous', 'left', '이전 쪽', page === 0)}<select id="pickPage" aria-label="쪽 선택">${list(max, (n) => `<option value="${n}" ${page === n ? 'selected' : ''}>${esc(label(id, n))}</option>`)}</select>${arrow('nb:next', 'right', '다음 쪽', page >= max - 1)}</div>`
    return `<div class="paperBar"><div>${back.length ? arrow('nb:back', 'left', '이전 화면') : ''}${yearbar()}<h2>${id === 'budget' ? '업무 예산' : id === 'home' ? '전체 보기' : format(id)}</h2>${nav}</div>
 ${['budget', 'home'].includes(id) ? '' : `<div class="paperActions">${btn('nb:tagging', '#', 'icon', '태그 붙이기')}${btn('nb:focus', focusMode ? '나가기' : '집중', 'zoom', '집중 모드')}</div>`}</div>`
  }
  function draw(step = '') {
    const isBudget = id === 'budget'
    current = ensure(id, page)
    enter(isBudget ? 'budget' : 'notebook', activeKey())
    document.body.classList.toggle('jamFocus', focusMode)
    const leaf = $('#leaves')
    leaf.innerHTML =
      tabbar() +
      bookbar() +
      `<div class="scrollPaper">${
        isBudget
          ? '<div id="fund"></div>'
          : id === 'home'
            ? '<div class="indexBody">' + home() + '</div>'
            : `<article id="page" class="workPaper ${id}" style="--tint:${hue(catalog[id].g)}">
 <div class="paperContent">${
   studentIds.includes(id)
     ? links(
         ['find', ...studentIds].filter((t) => t !== id),
         page,
       )
     : ''
 }
 ${['card', 'talk', 'health', 'roster', 'parent'].includes(id) ? hint('학생은 번호와 별명으로 기록하세요. 민감한 정보는 입력하지 마세요.') : ''}
 ${planner() ?? schoolForms() ?? work() ?? memos() ?? subject.pages(id, page)}</div><canvas id="draw"></canvas><div id="decals"></div></article>`
      }</div>`
    leaf.querySelector('.bookYear').onchange = (e) => {
      Y = +e.target.value
      page = Math.min(page, length(id) - 1)
      draw('all')
    }
    const pg = leaf.querySelector('#pickPage')
    if (pg) pg.onchange = () => open(id, +pg.value)
    if (focusMode && id === 'black') leaf.classList.add('darkInk')
    else leaf.classList.remove('darkInk')
    const tab = leaf.querySelector('.nbTabs .picked')
    if (tab) tab.parentNode.scrollLeft = tab.offsetLeft - tab.parentNode.clientWidth / 2
    if (isBudget) {
      money.open(Y, current, step)
      return
    }
    if (id === 'home') {
      const s = $('#findPage')
      s.oninput = () => {
        $$('.indexGroup', leaf).forEach((el) => {
          let valid = false
          $$('button', el).forEach((b) => {
            b.hidden = !(el.querySelector('h3').textContent + b.textContent)
              .replaceAll(' ', '')
              .toLowerCase()
              .includes(s.value.trim().replaceAll(' ', '').toLowerCase())
            valid ||= !b.hidden
          })
          el.hidden = !valid
        })
      }
      return
    }
    totals()
    const photo = $('#studentPhoto', leaf)
    if (photo)
      photo.onchange = async () => {
        const file = photo.files[0]
        if (!file) return
        const k = activeKey(),
          target = current
        try {
          const img = await createImageBitmap(file),
            c = document.createElement('canvas'),
            s = Math.min(1, 480 / Math.max(img.width, img.height))
          c.width = img.width * s
          c.height = img.height * s
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
          img.close()
          target.photo = c.toDataURL('image/jpeg', 0.82)
          persist([k])
          if (activeKey() === k) draw()
        } catch {
          msg('이미지를 읽을 수 없어요.')
        }
      }
    mount()
    $$('textarea', leaf).forEach((el) => {
      if (el.value) fit(el)
    })
  }
  function open(i, n = 0, step = '', remember = true) {
    if (i === 'ledger' || i === 'classFund') {
      step = i === 'classFund' ? 'class' : 'all'
      i = 'budget'
    }
    if (i === 'stickers') {
      if (!$('#draw', $('#leaves'))) open('plain', 0)
      palette()
      return
    }
    if (!['home', 'budget'].includes(i) && !Object.hasOwn(catalog, i)) return
    const forward = i !== id || n >= page
    const previous = document.body.dataset.view
    if (previous === 'notebook' || previous === 'budget') {
      if (remember && (id !== i || page !== n)) {
        back.push([id, page, Y])
        if (back.length > 32) back.shift()
      }
    } else back = []
    if (i !== id) focusMode = ['black', 'white', 'grid', 'board', 'boardplan'].includes(i)
    if (
      catalog[i]?.g !== '칠판·스티커' &&
      (i !== id || n !== page || !['notebook', 'budget'].includes(previous))
    )
      flip(forward ? 1 : -1)
    id = i
    page = Math.max(0, Math.min(n, length(id) - 1))
    draw(step)
  }
  function go(cmd) {
    const [, i, v] = cmd.split(':')
    if (!['budget', 'notebook'].includes(document.body.dataset.view)) Y = year(getDay())
    if (cmd === 'notebook') return open('home')
    if (cmd === 'budget') return open('budget', 0, 'all')
    if (i === 'year') {
      if (/^\d{4}$/.test(v)) Y = +v
      return open('home', 0, '', false)
    }
    if (i === 'group') {
      group = +v
      return show(groups[group], directory(group), 'bookMenu')
    }
    if (i === 'back') {
      const [a, b, y] = back.pop() || ['home', 0, Y]
      Y = y
      return open(a, b, '', false)
    }
    if (i === 'task') return open('budget', 0, 'task' + v)
    if (i === 'tagging')
      return show(
        '태그 붙이기',
        `<div class="checks">${tags.map((t, j) => fieldBox('tag' + j, '!' + t)).join('')}</div>${jump('legend', '전체 태그 색인')} ${btn('close', '완료', 'primary')}`,
        'bookMenu',
      )
    if (i === 'next' || i === 'previous') {
      const n = page + (i === 'next' ? 1 : -1)
      if (n >= 0 && n < length(id)) open(id, n)
      return
    }
    if (i === 'focus') {
      focusMode = !focusMode
      const wrap = $('.scrollPaper'),
        x = wrap.scrollLeft,
        y = wrap.scrollTop
      draw()
      $('.scrollPaper').scrollTo(x, y)
      return
    }
    if (i === 'unphoto') {
      delete current.photo
      store()
      draw()
      return
    }
    if (i === 'send' || i === 'sendlog' || i === 'sendtodo') return send(+v, id)
    if (i === 'sp') return subject.act(cmd.split(':').slice(2))
    if (i === 'extra' && v === 'day') {
      Y = year(getDay())
      return open('extra', dayN(getDay()))
    }
    open(i, Number(v) || 0)
  }
  document.addEventListener('input', updateCell)
  let gesture
  const turn = (dir) => {
    if ($('#pop').open) return
    const v = document.body.dataset.view
    if (v === 'diary') goDay(dayAdd(getDay(), dir))
    if (v === 'notebook' && page + dir >= 0 && page + dir < length(id)) open(id, page + dir)
  }
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input,select,textarea,button') || $('#pop').open) return
    if (['PageDown', 'PageUp'].includes(e.key)) {
      e.preventDefault()
      turn(e.key === 'PageDown' ? 1 : -1)
    }
  })
  // Touch browsers can cancel the pointer stream when a textarea receives a pan.
  // Observe the completed touch instead, leaving native scroll and pinch intact.
  document.addEventListener(
    'touchstart',
    (e) => {
      gesture = null
      if (
        e.touches.length !== 1 ||
        e.target.closest('button,input,select,.sticker,dialog,#bichum-screen') ||
        !e.target.closest('#book') ||
        $('#draw.armed') ||
        $('#pop').open
      )
        return
      const finger = e.touches[0]
      const { clientX: x, clientY: y, touchType, identifier } = finger
      if (
        touchType === 'stylus' ||
        Math.max(finger.radiusX, finger.radiusY) > 25 ||
        window.visualViewport?.scale > 1.02
      )
        return
      const sheet = e.target.closest('.scrollPaper')
      if (sheet && sheet.scrollWidth > sheet.clientWidth + 2) return
      const field = e.target.closest('textarea')
      if (field && (!field.closest('.longnote') || field === document.activeElement)) return
      const edge = Math.min(56, innerWidth * 0.105)
      if (x < edge || x > innerWidth - edge || e.target.closest('.photo'))
        gesture = { x, y, identifier, started: performance.now(), sheet, scroll: sheet?.scrollTop }
    },
    { passive: true },
  )
  document.addEventListener('touchcancel', () => (gesture = null), { passive: true })
  document.addEventListener(
    'touchend',
    (e) => {
      const start = gesture
      gesture = null
      const finger = e.changedTouches[0]
      if (
        !start ||
        start.identifier !== finger.identifier ||
        e.touches.length ||
        $('#draw.armed') ||
        performance.now() - start.started > 800
      )
        return
      if (start.sheet && Math.abs(start.sheet.scrollTop - start.scroll) > 8) return
      const dx = finger.clientX - start.x,
        dy = finger.clientY - start.y
      if (Math.abs(dx) > 64 && Math.abs(dx) > 2.4 * Math.abs(dy)) turn(dx < 0 ? 1 : -1)
    },
    { passive: true },
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'pen') gesture = null
    },
    { capture: true },
  )
  // What the planner already holds about one day, for the daily page: typed
  // cells only, since handwriting cannot be read.
  function glance(t) {
    const keep = Y
    Y = year(t)
    try {
      const n = weekN(t),
        d = (date(t).getDay() + 6) % 7,
        half = +t.slice(5, 7) >= 3 && +t.slice(5, 7) <= 7 ? 0 : 1,
        month = (+t.slice(0, 4) - Y) * 12 + +t.slice(5, 7) - 2
      const week = (k) => String(field('week', n, k) || '').trim()
      // The usual timetable stands in for a week not yet planned, but not on
      // a public holiday or between a closing ceremony and the next opening.
      const on = (p, j) =>
        isDay(field('term', p, 'dates' + j)) ? field('term', p, 'dates' + j) : ''
      const [summer, autumn, winter] = [on(0, 5), on(1, 0), on(1, 3)]
      const rest =
        holiday(t) ||
        ((summer && autumn && t > summer && t < autumn) || (winter && t > winter) ? '방학' : '')
      const usual = (j) =>
        d < 5 && !rest
          ? String(field('timetable', half, 'p' + (j < 4 ? j : j + 1) + '_' + d) || '').trim()
          : ''
      let planned = false
      const lessons = Array.from({ length: 7 }, (_, j) => {
        const text = d < 5 ? week('class' + j + '_' + d) : ''
        planned ||= !!text
        return { text: text || usual(j), away: d < 5 && !!field('week', n, 'tt' + j + '_' + d) }
      })
      while (lessons.length && !lessons.at(-1).text && !lessons.at(-1).away) lessons.pop()
      const soon = []
      for (const p of [0, 1])
        schoolDates[p].forEach((name, j) => {
          const on = field('term', p, 'dates' + j)
          if (isDay(on) && on >= t)
            soon.push({ name, on, left: Math.round((date(on) - date(t)) / 86400000) })
        })
      soon.sort((a, b) => a.left - b.left)
      return {
        holiday: holiday(t),
        rest,
        usual: lessons.length > 0 && !planned,
        event: String(field('monthly', month, 'day' + (+t.slice(8) - 1)) || '').trim(),
        lessons,
        notes:
          d < 5
            ? ['알림장', '전달', '준비물', '숙제']
                .map((name, j) => [name, week('s' + j + '_' + d)])
                .filter((v) => v[1])
            : [['주말 메모', week(d === 5 ? 'sat' : 'sun')]].filter((v) => v[1]),
        todo: week('w'),
        due: week('x1'),
        soon: soon.slice(0, 3),
        links: {
          week: 'nb:week:' + n,
          timetable: 'nb:timetable:' + half,
          monthly: 'nb:monthly:' + month,
          term: 'nb:term:' + half,
          att: 'nb:att:' + Math.max(0, Math.min(11, month - 1)),
          todo: 'nb:todo:0',
        },
      }
    } finally {
      Y = keep
    }
  }
  function labelFor(key) {
    const [, y, i, n] = key.split(':')
    return y + '학년도 · ' + (i === 'budget' ? '업무 예산' : format(i)) + ' ' + (+n + 1) + '쪽'
  }
  function refresh(k, setField, photo) {
    if (
      k !== activeKey() &&
      !$$('#leaves [data-cell]').some((el) => {
        const [i, n] = el.dataset.cell.split(':')
        return code(i, +n) === k
      })
    )
      return
    if (id === 'budget' || id === 'att' || photo) {
      const old = $('.scrollPaper')
      const x = old.scrollLeft,
        y = old.scrollTop
      draw()
      $('.scrollPaper').scrollTo(x, y)
      return
    }
    for (const el of $$('#leaves [data-cell]')) {
      const [i, n, a] = el.dataset.cell.split(':')
      if (code(i, +n) !== k) continue
      const value = field(i, +n, a)
      if (el.type === 'checkbox') el.checked = !!value
      else if (el.value !== value) {
        setField(el, value)
        if (el.nodeName === 'TEXTAREA') fit(el)
      }
    }
    totals()
  }
  return { go, used, validate, refresh, labelFor, glance, lessonsOf, whoOn }
}
