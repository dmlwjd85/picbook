import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { afterEach, expect, it } from 'vitest'

const source = (name) => readFileSync(new URL('../../hosting/number/' + name, import.meta.url), 'utf8')
const lesson = source('index.html').replace(
  '<script src="/number/touch.js"></script>',
  () => '<script>' + source('touch.js') + '</script>',
)
let dom

function start(n) {
  dom = new JSDOM(lesson, {
    url: 'https://bichum.net/number/?lesson=' + n,
    runScripts: 'dangerously',
    beforeParse(win) {
      win.scrollTo = () => {}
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
