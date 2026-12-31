import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest'

// 2027-06-10 is a Thursday. Weeks count from Monday, June 7 is week 18 of the notebook.
const pages = {}
let subject, now, holidays
const pad = (n) => String(n).padStart(2, '0')
const date = (t) => new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8), 12)
const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
const dayAdd = (t, n) => {
  const d = date(t)
  d.setDate(d.getDate() + n)
  return key(d)
}
const code = (i, n) => i + ':' + n
const field = (i, n, k) => pages[code(i, n)]?.f[k] ?? ''
const ensure = (i, n) => (pages[code(i, n)] ??= { f: {} })
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
beforeAll(async () => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('document', { body: { dataset: { view: 'diary' } } })
  await import('../../hosting/diary/subject.js')
  subject = window.jamSubject({
    $: () => null,
    btn: (cmd, text, cls = '', tip = '', more = '') =>
      `<button data-go="${cmd}" class="${cls}" ${more}>${text}</button>`,
    esc,
    show: () => {},
    closeModal: () => {},
    msg: () => {},
    today: () => now,
    dayAdd,
    date,
    md: (t) => +t.slice(5, 7) + '월 ' + +t.slice(8) + '일',
    profile: {},
    getDay: () => now,
    persist: () => {},
    side: () => {},
    redraw: () => {},
    parts: (t) => (Array.isArray(t) ? t : t.split('|')),
    list: (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''),
    field,
    ensure,
    code,
    jump: (i, t = i) => `<a>${t}</a>`,
    weekN: (t) => Math.floor((date(t) - date('2027-02-01')) / 604800000 + 0.01),
    monday: () => '2027-02-01',
    off: (t) => holidays[t] || '',
  })
})
afterAll(() => vi.unstubAllGlobals())
beforeEach(() => {
  for (const k of Object.keys(pages)) delete pages[k]
  now = '2027-06-10'
  holidays = {}
  ensure('spClass', 0).f = { on: true, s0: '과학', c0: '6-1', c1: '6-2', c2: '사랑반' }
  // 6-1: Tuesday 1st, Thursday 2nd and 5th. 6-2: Thursday 1st.
  ensure('spTime', 0).f = { t0_1: '0', t1_3: '0', t4_3: '0', t0_3: '1' }
  ensure('spUnit', 0).f = {
    grade: '6',
    name: '빛',
    test: '2027-06-24',
    l0: '가',
    l1: '나',
    l2: '다',
    l3: '라',
    l4: '마',
  }
  ensure('spUnit', 1).f = { grade: '6', name: '전기', size: '3' }
})
const names = (t) =>
  subject
    .plan(t)
    .map((v) => (v.c ? v.c.name + ' ' + (v.first ? v.first.u.name + (v.first.l + 1) : '') : '-'))

it('같은 날 두 번 든 반은 차시가 이어지고 앞날의 차시도 내다본다', () => {
  expect(names('2027-06-10')).toEqual(['6-2 빛1', '6-1 빛1', '-', '-', '6-1 빛2'])
  // Tuesday 15 and Thursday 17: two lessons today come first.
  expect(names('2027-06-15')).toEqual(['6-1 빛3'])
  expect(names('2027-06-17')).toEqual(['6-2 빛2', '6-1 빛4', '-', '-', '6-1 빛5'])
})
it('여기까지를 누르면 그 교시에 남고 다음 차시로 넘어가며 취소하면 되돌아온다', () => {
  subject.act(['done', '2027-06-10', '1'])
  expect(pages['spRun:0'].f).toEqual({ d0_0: '2027-06-10', p0_0: '1' })
  expect(names('2027-06-10')[4]).toBe('6-1 빛2')
  // Pressing twice does not skip a lesson.
  subject.act(['done', '2027-06-10', '1'])
  expect(Object.keys(pages['spRun:0'].f)).toHaveLength(2)
  subject.act(['undo', '2027-06-10', '1'])
  expect(pages['spRun:0'].f).toEqual({})
})
it('쉬는 날은 수업으로 세지 않고, 그날 넣은 보강은 센다', () => {
  holidays['2027-06-17'] = '재량휴업일'
  expect(names('2027-06-17')).toEqual([])
  expect(names('2027-06-22')).toEqual(['6-1 빛4'])
  ensure('spWeek', 19).f = { x2_3: '1' }
  expect(names('2027-06-17')).toEqual(['-', '-', '6-2 빛2'])
})
it('평가까지 모자란 시간을 센다', () => {
  // 6-1 has 6/10 twice, 6/15, 6/17 twice, 6/22 = 6 periods for 5 lessons; 6-2 has 2 for 5.
  const html = subject.board(true)
  expect(html).toContain('여유 1')
  expect(html).toContain('3 모자람')
  expect(html).toContain('보강이 3시간 필요해요')
  subject.act(['done', '2027-06-10', '1'])
  // One lesson fewer and one period fewer: still one to spare.
  expect(subject.board(true)).toContain('여유 1')
})
it('담임으로 바꿔도 전담 기록은 남고, 다시 켜면 그대로 보인다', () => {
  subject.act(['done', '2027-06-10', '1'])
  subject.act(['off'])
  expect(subject.on()).toBe(false)
  expect(subject.title()).toBe('')
  subject.act(['on'])
  expect(subject.title()).toBe('과학 전담')
  expect(pages['spRun:0'].f.d0_0).toBe('2027-06-10')
})
it('이름에 든 기호는 화면에서 글자로만 보인다', () => {
  ensure('spClass', 0).f.c0 = '6-<img src=x>'
  ensure('spUnit', 0).f.l0 = '<script>'
  ensure('spNote', 0).f = { r0_0: '7', r0_1: '<b>활동지</b>' }
  const { html } = subject.dayPage('2027-06-10')
  expect(html).not.toMatch(/<img|<script|<b>활동지/)
  expect(html).toContain('7번 &lt;b>활동지')
})
