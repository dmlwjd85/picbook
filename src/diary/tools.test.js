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
