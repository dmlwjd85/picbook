import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { afterEach, expect, it } from 'vitest'

const source = (name) => readFileSync(new URL('../../hosting/number/' + name, import.meta.url), 'utf8')
const lesson = source('index.html').replace(
  /<script src="\/number\/(balance|touch)\.js"><\/script>/g,
  (_, script) => '<script>' + source(script + '.js') + '</script>',
)
let dom

function start(n, prior) {
  dom = new JSDOM(lesson, {
    url: 'https://bichum.net/number/?lesson=' + n,
    runScripts: 'dangerously',
    beforeParse(win) {
      win.scrollTo = () => {}
      if (prior) win.localStorage.setItem('bichum-volume-2-v1', JSON.stringify(prior))
    },
  })
  const { document, localStorage } = dom.window
  const find = (selector) => document.querySelector(selector)
  const click = (selector) => find(selector).click()
  const save = () => localStorage.getItem('bichum-volume-2-v1')
  return { find, click, save }
}
afterEach(() => dom?.window.close())

it('그림을 여러 번 만져도 놀이와 진도 이동은 별개다', () => {
  const { find, click, save } = start(1)
  const progress = save()
  expect(find('.paper')).toBeTruthy()
  for (let j = 0; j < 12; j++) click('.paper')
  expect(find('.objects').querySelectorAll('.spark')).toHaveLength(1)
  expect(find('.experiment').hidden).toBe(false)
  expect(save()).toBe(progress)
  const next = () =>
    find('.scene-nav .primary').dispatchEvent(
      new dom.window.MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }),
    )
  next()
  next()
  expect(JSON.parse(save()).record[1].step).toBe(1)
})

it('빛을 가리고 다시 꺼내거나 한 번 되돌려도 원래 그림에 돌아갈 수 있다', () => {
  const { find, click, save } = start(5)
  const initial = save()
  click('.touch-hint')
  const before = find('.objects').innerHTML
  click('.paper')
  const after = find('.objects').innerHTML
  expect(after).not.toBe(before)
  click('.mask-toggle')
  expect(find('.paper').classList.contains('covered')).toBe(true)
  click('.paper')
  expect(find('.objects').innerHTML).toBe(after)
  click('.rewind')
  expect(find('.objects').innerHTML).toBe(before)
  click('.restore')
  expect(find('.reading').hidden).toBe(false)
  expect(save()).toBe(initial)
})

it('마지막 장면에서도 열을 묶고 풀 수 있고, 수수께끼는 직접 선택할 때 열린다', () => {
  const { find, click, save } = start(25)
  click('.steps button:last-child')
  const progress = save()
  click('.touch-hint')
  const act = (name) =>
    Array.from(find('.play-tools').children)
      .find((el) => el.textContent === name)
      .click()
  act('봉투 열기')
  act('봉투 열기')
  expect(find('.insight').textContent).toContain('낱개 25개 · 모두 45개')
  act('열 개 묶기')
  expect(find('.insight').textContent).toContain('낱개 15개 · 모두 45개')
  expect(save()).toBe(progress)
  click('.scene-nav .primary')
  expect(JSON.parse(save()).mode).toBe('quiz')
})

it('같음과 균형은 강마다 다른 여섯 장면이고 그림과 조작의 시작점이 같다', () => {
  start(41)
  const results = dom.window.eval(`
    Array.from({length:10},(_,j)=>{
      const n=j+41, questions=new Set()
      for(let i=0;i<count(n);i++){
        const {q,pic}=scene(n,i)
        const [live]=balance.activity(n,i).paint(false)
        if(!pic.includes(live.replaceAll('touch-','rest-')))return false
        questions.add(q)
      }
      return questions.size
    })
  `)
  expect(results).toEqual(Array(10).fill(6))
})

it('빛 하나를 건네면 전체는 열둘이고, 짝을 못 만난 빛은 둘씩 줄어든다', () => {
  const { find, click, save } = start(47)
  const progress = save()
  click('.touch-hint')
  const balanceCounts = () =>
    Array.from(
      find('.objects').querySelectorAll('.tray-a, .tray-b'),
      (el) => el.querySelectorAll('.weight').length,
    )
  expect(balanceCounts()).toEqual([8, 4])
  const give = '.play-tools button:nth-child(2)'
  click(give)
  expect(balanceCounts()).toEqual([7, 5])
  expect(find('.insight').textContent).toContain('차이 2개')
  click(give)
  expect(balanceCounts()).toEqual([6, 6])
  expect(find('.objects .scale').dataset.angle).toBe('0')
  click('.rewind')
  expect(balanceCounts()).toEqual([7, 5])
  expect(save()).toBe(progress)
})

it('주머니를 열기 전에 양쪽에서 둘을 덜고 남은 열을 두 줄로 나눈다', () => {
  const { find, click, save } = start(50)
  const progress = save()
  click('.touch-hint')
  const act = () => click('.play-tools button:first-child')
  const summary = () => find('.insight').textContent
  expect(summary()).toBe('? + ? + 2 = 12')
  act()
  act()
  expect(summary()).toBe('? + ? = 10')
  for (let i = 0; i < 5; i++) act()
  expect(find('.objects .tray-b').querySelectorAll('.weight')).toHaveLength(10)
  expect(find('.invitation').textContent).toContain('한 줄이 한 주머니 몫')
  click('.play-tools button:last-child')
  expect(summary()).toBe('5 + 5 = 10')
  for (let i = 0; i < 2; i++) click('.play-tools button:nth-child(2)')
  expect(summary()).toBe('5 + 5 + 2 = 12')
  expect(save()).toBe(progress)
})

it('저장했던 세 장면의 진도를 한 번만 옮기고 스스로 푼 기록을 남긴다', () => {
  const { save } = start(41, {
    n: 41,
    mode: 'story',
    version: 3,
    route: 0,
    lengthEdition: 1,
    record: {
      41: { step: 1, solved: true },
      50: { step: 2, read: true },
      51: { step: 2 },
    },
  })
  expect(JSON.parse(save())).toMatchObject({
    balanceEdition: 1,
    record: { 41: { step: 2, solved: true }, 50: { step: 5, read: true }, 51: { step: 2 } },
  })
  const migrated = JSON.parse(save())
  dom.window.close()
  const again = start(41, migrated)
  expect(JSON.parse(again.save()).record[41].step).toBe(2)
})
