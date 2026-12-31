import { expect, it } from 'vitest'
import { pack, unpack, reconcile } from './sync'

const first = {
  k: 'pencil',
  c: '#224466',
  w: 1,
  p: [
    [0.3, 0.5, 0.9, 0.4],
    [0.4, 0.6, 0.1, 0.2],
  ],
}
const next = { ...first, c: '#446688' }
const blank = { text: '', pen: [], decals: [], stamp: null, choice: null }
const book = { ...blank, f: {} }
it('컴퓨터 글과 태블릿 필기를 덮어쓰지 않고 합친다', () => {
  const local = { ...blank, text: '학급 회의' }
  const remote = { ...blank, pen: [first], stamp: 3 }
  const a = reconcile(blank, local, remote)
  expect(a.conflicts).toHaveLength(0)
  expect(a.page).toEqual({ ...remote, text: local.text })
  expect(a.page).toEqual(reconcile(blank, remote, local).page)
  a.page.pen[0].c = 'test'
  expect(remote.pen[0].c).toBe('#224466')
})
it('두 기기의 기존 기록과 동시에 입력한 서로 다른 칸을 보존한다', () => {
  const a = { ...book, f: { r0_1: '교실', ok0: false }, pen: [first] }
  const b = { ...book, f: { r0_2: '기록' }, pen: [next] }
  expect(reconcile(null, a, b)).toEqual({
    page: { ...book, pen: [next, first], f: { ...a.f, ...b.f } },
    conflicts: [],
  })
})
it('같은 칸에서 충돌한 경우 선택하지 않은 칸도 보존한다', () => {
  const a = { ...book, f: { memo0: '발표', memo1: '독서' } }
  const b = { ...book, f: { memo0: '상담' }, pen: [first] }
  const r = reconcile(book, a, b, true)
  expect(r.conflicts).toEqual([{ name: 'memo0', here: '발표', there: '상담' }])
  expect(r.page).toEqual({ ...b, f: { memo0: '상담', memo1: '독서' } })
})
it('다른 기기에서 지운 획은 복원하지 않고 복제된 획은 개별로 센다', () => {
  const a = { ...blank, pen: [first, first] }
  expect(
    reconcile(a, { ...blank, pen: [first] }, { ...a, pen: [first, first, next] }).page.pen,
  ).toEqual([first, next])
  expect(reconcile(a, blank, { ...a, text: '인쇄' }).page.pen).toEqual([])
})
it('서로 다른 거래의 추가는 합치고 업무 재정렬은 확인한다', () => {
  const initial = { ...book, funds: [{ name: '책' }], rows: [] }
  const a = { ...initial, rows: [{ idx: 0, value: 10200 }] }
  const b = { ...initial, rows: [{ idx: 0, value: 32000 }] }
  expect(reconcile(initial, a, b).page.rows).toEqual([...b.rows, ...a.rows])
  expect(reconcile(initial, a, { ...initial, funds: [] }).conflicts).toHaveLength(1)
})
it('작은 페이지와 큰 필기 모두 정확히 복원한다', async () => {
  for (const value of [blank, { ...blank, pen: Array(5600).fill(first) }])
    expect(JSON.stringify(await unpack(await pack(value)))).toBe(JSON.stringify(value))
})
it('한 문서 크기를 넘는 기록도 분할해 복원한다', async () => {
  let state = 0
  const data = Array.from(
    { length: 270000 },
    () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0),
  )
  const parts = await pack(data)
  expect(parts.length).toBeGreaterThan(1)
  expect(JSON.stringify(await unpack(parts))).toBe(JSON.stringify(data))
})
