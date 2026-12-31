import { afterAll, beforeAll, expect, it, vi } from 'vitest'

const years = {
  isDay: (s) => /^\d{4}-\d\d-\d\d$/.test(s) && new Date(s).toISOString().slice(0, 10) === s,
  year: (s) => Number(s.slice(0, 4)) - Number(Number(s.slice(5, 7)) < 3),
}
let ledger, ink
beforeAll(async () => {
  vi.stubGlobal('window', {})
  await import('../../hosting/diary/fund.js')
  await import('../../hosting/diary/pen.js')
  ledger = window.jamFund(years)
  ink = window.jamPen({})
})
afterAll(() => vi.unstubAllGlobals())
const funds = [{ name: '독서 교육', base: 1000000, memo: '', deadline: '' }]
const row = {
  idx: 0,
  name: '도서',
  type: 'pay',
  value: 300000,
  date: '2027-03-01',
  where: '',
  method: '',
  proof: '',
  memo: '',
  approved: false,
  checked: false,
}
it('본예산과 증감, 환불, 품의 대기를 분리한다', () => {
  const rows = [
    row,
    { ...row, type: 'add', value: 100000 },
    { ...row, type: 'less', value: 50000 },
    { ...row, type: 'refund', value: 10000 },
    { ...row, type: 'plan', value: 90000 },
  ]
  expect(ledger.totals(funds, rows)).toEqual({
    base: 1000000,
    total: 1050000,
    delta: 50000,
    paid: 290000,
    left: 760000,
    planned: 90000,
    free: 670000,
  })
  rows[4].type = 'pay'
  expect(ledger.totals(funds, rows)).toMatchObject({ left: 670000, planned: 0, free: 670000 })
  rows.splice(0, 1)
  expect(ledger.totals(funds, rows)).toMatchObject({ left: 970000 })
})
it('음수 잔액을 숨기지 않는다', () => {
  expect(ledger.totals(funds, [{ ...row, value: 1030000 }]).left).toBe(-30000)
})
it('3월부터 이듬해 2월 말까지의 거래만 같은 학년도에 둔다', () => {
  const ok = (changes) => ledger.valid({ funds, rows: [{ ...row, ...changes }] }, 2027)
  expect(ok({})).toBe(true)
  expect(ok({ date: '2028-02-29' })).toBe(true)
  for (const change of [
    { date: '2027-02-28' },
    { date: '2028-03-01' },
    { date: '2028-02-30' },
    { idx: 1 },
    { value: 0 },
    { value: 1.5 },
    { value: -10 },
    { value: NaN },
    { type: 'unknown' },
  ])
    expect(ok(change)).toBe(false)
})
it('기존 펜과 새 펜의 백업을 읽되 임의의 스타일이나 깨진 스티커는 거부한다', () => {
  expect(ink.valid({ c: '#204b76' })).toBe(true)
  for (const k of ['brush', 'pencil', 'high', 'rub', 'box'])
    expect(ink.valid({ k, c: '#398046', base: 832 })).toBe(true)
  expect(ink.valid({ k: 'brush', c: 'url(bad)' })).toBe(false)
  expect(ink.validSticker(12)).toBe(true)
  expect(ink.validSticker('label9')).toBe(true)
  expect(ink.validSticker('label999999')).toBe(false)
})
it('그림 문자 스티커는 코드로 기억하고, 글자나 깨진 코드는 받지 않는다', async () => {
  for (const id of ['u1f353', 'u2764_fe0f', 'u1f468_200d_1f3eb', 'ua9'])
    expect(ink.validSticker(id)).toBe(true)
  for (const id of [
    'u61',
    'ud800',
    'u110000',
    'u1f353_',
    'uzz',
    'u',
    'u1f353_1f353_1f353_1f353_1f353_1f353_1f353_1f353_1f353',
  ])
    expect(ink.validSticker(id)).toBe(false)
  expect([
    ink.size('u1f353', false),
    ink.size('u1f353', true),
    ink.size(3, false),
    ink.size('label2', true),
  ]).toEqual([10, 5, 20, 11])
  await import('../../hosting/diary/emoji.js')
  const ids = window.jamEmoji.flatMap(([, list]) =>
    list.split('|').map((t) => {
      const ch = t.slice(0, t.indexOf(' '))
      expect(t.slice(t.indexOf(' ') + 1).trim()).not.toBe('')
      return 'u' + Array.from(ch, (c) => c.codePointAt(0).toString(16)).join('_')
    }),
  )
  expect(ids.length).toBeGreaterThanOrEqual(300)
  expect(new Set(ids).size).toBe(ids.length)
  for (const id of ids) expect(ink.validSticker(id)).toBe(true)
})
it('오늘 한눈에: 주간 계획이 먼저, 없으면 평소 시간표, 쉬는 날과 방학에는 비운다', async () => {
  vi.stubGlobal('document', { addEventListener() {} })
  await import('../../hosting/diary/subject.js')
  await import('../../hosting/diary/notebook.js')
  const pad = (n) => String(n).padStart(2, '0')
  const date = (t) => new Date(t + 'T12:00:00')
  const key = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
  const books = {}
  const page = (id, f) =>
    (books['book:2027:' + id] = { text: '', pen: [], decals: [], choice: null, stamp: null, f })
  const planner = window.jamNotebook({
    ...years,
    date,
    key,
    dayAdd: (t, n) => {
      const d = date(t)
      d.setDate(d.getDate() + n)
      return key(d)
    },
    today: () => '2027-06-10',
    md: (t) => +t.slice(5, 7) + '월 ' + +t.slice(8) + '일',
    getDay: () => '2027-06-10',
    getBooks: () => books,
    profile: {},
  })
  page('timetable:0', { p0_3: '영어', p1_3: '국어', p5_3: '실과' })
  page('timetable:1', { p0_0: '도덕' })
  page('term:0', { dates5: '2027-07-21', dates6: '2027-05-26' })
  page('term:1', { dates0: '2027-08-17', dates3: '2027-12-24' })
  // 2027-06-10 is a Thursday in the 19th week of the planner year.
  let g = planner.glance('2027-06-10')
  expect(g.links.week).toBe('nb:week:18')
  expect([g.usual, g.rest, g.lessons.map((v) => v.text)]).toEqual([
    true,
    '',
    ['영어', '국어', '', '', '실과'],
  ])
  expect(g.links).toMatchObject({
    timetable: 'nb:timetable:0',
    monthly: 'nb:monthly:4',
    att: 'nb:att:3',
  })
  expect(g.soon.map((v) => [v.name, v.left])).toEqual([
    ['여름방학식', 41],
    ['2학기 개학식', 68],
    ['겨울방학식', 197],
  ])
  page('week:18', {
    class0_3: '영어 평가',
    tt0_3: true,
    class3_3: '체육',
    s0_3: '독서록',
    s2_3: ' ',
    w: '주간학습안내',
    x1: '금요일 공문',
  })
  page('monthly:4', { day9: '학부모 공개수업 다음 날' })
  g = planner.glance('2027-06-10')
  expect(g.usual).toBe(false)
  expect(g.lessons).toEqual([
    { text: '영어 평가', away: true },
    { text: '국어', away: false },
    { text: '', away: false },
    { text: '체육', away: false },
    { text: '실과', away: false },
  ])
  expect([g.notes, g.todo, g.due, g.event]).toEqual([
    [['알림장', '독서록']],
    '주간학습안내',
    '금요일 공문',
    '학부모 공개수업 다음 날',
  ])
  // days off never borrow the usual timetable
  expect(planner.glance('2027-08-03')).toMatchObject({ rest: '방학', lessons: [] })
  expect(planner.glance('2027-09-15')).toMatchObject({ rest: '추석', holiday: '추석', lessons: [] })
  expect(planner.glance('2027-07-19')).toMatchObject({ rest: '대체공휴일', lessons: [] })
  expect(planner.glance('2028-01-10')).toMatchObject({ rest: '방학', lessons: [] })
  expect(planner.glance('2027-06-12').lessons).toEqual([])
  // the second term has its own timetable, and February still belongs to this school year
  expect(planner.glance('2027-08-23').lessons.map((v) => v.text)).toEqual(['도덕'])
  expect(planner.glance('2028-02-07').links).toMatchObject({
    timetable: 'nb:timetable:1',
    monthly: 'nb:monthly:12',
    att: 'nb:att:11',
  })
})

// A pen as Safari reports it: whole px only, many times a second.
const stairs = (at, n) => {
  const raw = []
  for (let i = 0; i <= n; i++) {
    const [u, v] = at(i / n),
      x = Math.round(u),
      y = Math.round(v),
      last = raw.at(-1)
    if (last && last.x === x && last.y === y) continue
    raw.push({ x, y, f: 0.4, lean: 0, a: last ? last.a + Math.hypot(x - last.x, y - last.y) : 0 })
  }
  return raw
}
it('1픽셀 단위로 들어온 동그라미를 매끄러운 동그라미로 되돌린다', () => {
  const at = (t) => [40 + 9 * Math.cos(t * 6.1), 40 + 9 * Math.sin(t * 6.1)]
  const raw = stairs(at, 90),
    off = (q) => Math.abs(Math.hypot(q.x - 40, q.y - 40) - 9)
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length
  const line = raw.map((_, i) => ink.line.steady(raw, i, 11, 0.52))
  expect(mean(line.map(off))).toBeLessThan(mean(raw.map(off)) * 0.6)
  expect(Math.max(...line.map(off))).toBeLessThan(0.75)
})
it('다듬어도 ㄱ의 모서리는 뭉개지지 않는다', () => {
  const at = (t) => (t < 0.5 ? [10 + t * 60, 10] : [40, 10 + (t - 0.5) * 60])
  const raw = stairs(at, 160)
  const line = raw.map((_, i) => ink.line.steady(raw, i, 11, 0.52))
  expect(Math.min(...line.map((q) => Math.hypot(q.x - 40, q.y - 10)))).toBeLessThan(1.2)
  // The line never swings past the corner.
  expect(Math.max(...line.map((q) => q.x))).toBeLessThan(40.7)
  expect(Math.min(...line.map((q) => q.y))).toBeGreaterThan(9.3)
})
it('점을 솎아도 선의 모양과 굵기 변화가 남는다', () => {
  const n = 240,
    q = { x: [], y: [], f: [] }
  for (let i = 0; i < n; i++) {
    q.x.push(20 + i * 0.35)
    q.y.push(50 + 12 * Math.sin(i / 21))
    q.f.push(0.3 + 0.3 * Math.sin(i / 40))
  }
  const kept = ink.line.thin(q, 0.1, 0.08)
  expect(kept[0]).toBe(0)
  expect(kept.at(-1)).toBe(n - 1)
  expect(kept.length).toBeLessThan(n / 5)
  for (let k = 1; k < kept.length; k++) {
    const [a, b] = [kept[k - 1], kept[k]]
    expect(Math.hypot(q.x[b] - q.x[a], q.y[b] - q.y[a])).toBeLessThan(9.5)
    for (let i = a + 1; i < b; i++) {
      const t = (q.x[i] - q.x[a]) / (q.x[b] - q.x[a])
      expect(Math.abs(q.y[i] - q.y[a] - t * (q.y[b] - q.y[a]))).toBeLessThan(0.15)
      expect(Math.abs(q.f[i] - q.f[a] - t * (q.f[b] - q.f[a]))).toBeLessThan(0.1)
    }
  }
})
