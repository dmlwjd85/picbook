import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { afterEach, expect, it } from 'vitest'

const source = (name) => readFileSync(new URL('../../hosting/number/' + name, import.meta.url), 'utf8')
const lesson = source('index.html').replace(
  /<script src="\/number\/(balance|touch|language-data|language|first-light|classroom|discovery)\.js(?:\?[^"]*)?"><\/script>/g,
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
function openBook(n) {
  const app = start(n)
  app.click('[data-mode="book"]')
  return app
}
afterEach(() => dom?.window.close())

it('그림을 여러 번 만져도 놀이와 진도 이동은 별개다', () => {
  const { find, click, save } = openBook(1)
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
  const { find, click, save } = openBook(5)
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
  const { find, click, save } = openBook(25)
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
  const { find, click, save } = openBook(47)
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
  const { find, click, save } = openBook(50)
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

it('첫 빛을 따라가며 먼저 상상하고 아이가 원할 때 이름을 연다', () => {
  const { find, click, save } = start(1)
  click('#light-menu')
  click('#light-words')
  expect(find('#say').textContent).toContain('깜깜하네')
  expect(find('.objects .spark')).toBeNull()
  const before = save()
  for (let i = 0; i < 12; i++) click('.paper')
  expect(save()).toBe(before)
  expect(find('.objects').querySelectorAll('.spark')).toHaveLength(1)
  click('#advance')
  click('#advance')
  expect(find('.objects .spark')).toBeNull()
  click('#advance')
  expect(find('.language.drawing')).toBeTruthy()
  expect(find('.paper').inert).toBe(true)
  click('#compare')
  expect(find('.paper').inert).toBe(false)
  click('.paper')
  expect(find('.objects .spark')).toBeTruthy()
  click('#advance')
  expect(find('#symbol').hidden).toBe(true)
  click('#giveName')
  expect(find('#symbol').hidden).toBe(false)
  expect(find('#symbol').textContent).toContain('하나')
  click('#advance')
  click('#advance')
  expect(JSON.parse(save())).toMatchObject({ n: 2, mode: 'story' })
})

it('그림을 유지한 채 말을 바꾸고 그림책과 새 수업의 위치를 따로 기억한다', () => {
  const { find, click, save } = start(5)
  click('.paper')
  const before = find('.objects').innerHTML
  expect(find('#say').textContent).toContain('둘을')
  click('#advance')
  expect(find('#say').textContent).toContain('둘만')
  expect(find('.objects').innerHTML).toBe(before)
  click('[data-mode="book"]')
  click('.steps button:nth-child(5)')
  click('[data-mode="story"]')
  expect(find('#say').textContent).toContain('둘만')
  expect(JSON.parse(save()).record[5]).toMatchObject({ part: 1, step: 4 })
})

it('내 이야기의 글을 진도에 남기지 않고 같은 페이지 안에서만 보관한다', () => {
  const { find, click, save } = start(60)
  click('.language-steps button:last-child')
  const draft = find('#draft')
  draft.value = '내가 찾아낸 이야기'
  draft.dispatchEvent(new dom.window.Event('input'))
  click('[data-mode="quiz"]')
  click('[data-mode="story"]')
  expect(find('#draft').value).toBe(draft.value)
  expect(save()).not.toContain(draft.value)
  const saved = JSON.parse(save())
  dom.window.close()
  const again = start(60, saved)
  expect(again.find('#own').hidden).toBe(false)
  expect(again.find('#draft').value).toBe('')
})

it('60강 모두 체험판의 문장과 교구, 예측, 수식과 이야기로 이어진다', () => {
  start(1)
  const result = dom.window.eval(`
   seq.map(n=>{
     go(n)
     if(n===1)stage.querySelector('#light-words').click()
     const info=languageData[n-1]
     const steps=stage.querySelectorAll('.language-steps button')
     const line=()=>stage.querySelector('#say').textContent
     if(line()!==info.a || !stage.querySelector('.paper') || steps.length!==mathLanguage.size(n))return n
     steps[1].click()
     if(line()!==info.b)return n
     steps[steps.length-3].click()
     if(line()!==info.ask || !stage.querySelector('.drawing'))return n
     steps[steps.length-2].click()
     if(n!==1&&line()!==info.model)return n
     steps[steps.length-1].click()
     if(line()!==info.make || stage.querySelector('#own').hidden)return n
     return 0
   }).filter(Boolean)
 `)
  expect(result).toEqual([])
}, 12000)
it('둘을 숨긴 그림을 먼저 만들고 둘만 보이게 할 때, 말과 안내가 함께 바뀐다', () => {
  const { find, click } = start(5)
  const paper = find('.paper')
  // Enter at the centre and at a neighbouring light.
  click('.paper')
  for (let j = 0; j < 4; j++) paper.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight' }))
  click('.paper')
  expect(find('#tip').textContent).toContain('둘이 숨었어')
  expect(find('#say mark').textContent).toBe('둘을')
  click('#advance')
  expect(find('#say mark').textContent).toBe('둘만')
  expect(find('#tip').textContent).toContain('서로 바꾸기')
  click('.play-tools button')
  expect(find('#tip').textContent).toContain('둘만 보이네')
  click('.rewind')
  expect(find('#tip').textContent).toContain('둘이 숨었어')
})

it('두 방향으로 변하는 이야기는 같은 처음에서 출발하고 서로 다른 되돌리기 기록을 가진다', () => {
  const { find, click, save } = start(60)
  const total = () => find('.insight').textContent
  const play = (k) => click('.play-tools button:nth-child(' + k + ')')
  const again = () => click('.language-steps button:first-child')
  for (let i = 0; i < 3; i++) play(1)
  play(4)
  expect(total()).toContain('30개')
  click('#advance')
  expect(total()).toContain('27개')
  expect(find('.rewind').disabled).toBe(true)
  const progress = save()
  for (let i = 0; i < 3; i++) play(2)
  expect(total()).toContain('24개')
  expect(save()).toBe(progress)
  again()
  expect(total()).toContain('30개')
  click('.rewind')
  expect(total()).toContain('낱개 10개')
  click('#advance')
  expect(total()).toContain('24개')
  click('.restore')
  expect(total()).toContain('27개')
  again()
  expect(total()).toContain('낱개 10개')
  expect(save()).not.toContain('history')
})

it('덜어 맞추는 저울로 다시 들어와도 덜기가 선택되고 한 번에 수평이 된다', () => {
  const { click, save } = start(41)
  click('#advance')
  const prior = JSON.parse(save())
  dom.window.close()
  const again = start(41, prior)
  expect(again.find('.play-tools button:nth-child(2)').getAttribute('aria-pressed')).toBe('true')
  const paper = again.find('.paper')
  for (let i = 0; i < 4; i++) paper.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  again.click('.paper')
  expect(again.find('#tip').textContent).toContain('3개씩')
  again.click('.restore')
  expect(again.find('#tip').textContent).toContain('덜어')
})

it('떠올리기에서 길을 되짚을 수 있게 같은 끝에 도착한 두 여정의 거리를 구분한다', () => {
  const { find, click } = start(58)
  const go = (k, times) => {
    for (let i = 0; i < times; i++) click('.play-tools button:nth-child(' + k + ')')
  }
  go(2, 4)
  go(1, 2)
  expect(find('.insight').textContent).toContain('6칸 걸어 지금은 9')
  const route = find('.objects').innerHTML
  click('#advance')
  go(2, 2)
  expect(find('.insight').textContent).toContain('2칸 걸어 지금은 9')
  expect(find('.objects').innerHTML).not.toEqual(route)
  click('#prev')
  expect(find('.objects').innerHTML).toEqual(route)
})

it('중간부터 시작해도 주어진 사건이 보이고, 수업마다 두 문장의 중요한 말이 실제로 표시된다', () => {
  const { click, find } = start(54)
  click('#advance')
  expect(find('.insight').textContent).toContain('지금은 14')
  click('.play-tools button')
  expect(find('#tip').textContent).toContain('물음표')
  expect(find('#tip').textContent).not.toContain('10')
  const missing = dom.window.eval(`
    seq.slice(1).filter(n=>{
      go(n)
      return [0,1].some(i=>{
        stage.querySelectorAll('.language-steps button')[i].click()
        return stage.querySelector('#say mark')?.textContent!==languageData[n-1].emphasis[i] ||
          !stage.querySelector('#tip').textContent
      })
    })`)
  expect(missing).toEqual([])
})
it('1강은 수업 글과 교구 메뉴 없이 빛 하나로 시작하고 필요한 때 수업 지도를 연다', () => {
  const { find, click, save } = start(1)
  expect(find('body').classList.contains('first-night')).toBe(true)
  expect(find('#first-light').dataset.phase).toBe('meet')
  expect(find('#stage').querySelectorAll('#sunbeam')).toHaveLength(1)
  expect(find('#stage .language-steps, #stage #say, #stage .play-tools')).toBeNull()
  expect(find('#night-tools').hidden).toBe(true)
  expect(find('#light-next').hidden).toBe(true)
  const map = find('#map')
  map.showModal = () => {
    map.open = true
  }
  map.close = () => {
    map.open = false
  }
  click('#light-menu')
  expect(find('#night-tools').hidden).toBe(false)
  click('#light-map')
  expect(map.open).toBe(true)
  click('#map .lessons button:nth-child(5)')
  expect(JSON.parse(save()).n).toBe(5)
  expect(find('body').classList.contains('first-night')).toBe(false)
  expect(find('#say').textContent).toContain('둘을')
})

it('빛과 구름을 찾으며 놀아도 다음 강은 직접 선택할 때만 열린다', () => {
  const { find, click, save } = start(1)
  const root = find('#first-light'),
    sky = find('#night-sky'),
    light = find('#sunbeam')
  let time = 100
  dom.window.performance.now = () => time
  sky.setPointerCapture = () => {}
  const point = (sel) => [parseFloat(find(sel).style.left), parseFloat(find(sel).style.top)]
  const tap = ([x, y]) => {
    const event = { clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true }
    sky.onpointerdown(event)
    sky.onpointerup({ ...event, type: 'pointerup' })
    time += 55
  }
  for (let j = 0; j < 18; j++) tap([500, 360])
  expect(root.dataset.phase).toBe('follow')
  time += 1000
  tap([100, 150])
  expect(root.dataset.phase).toBe('cover')
  const cloud = point('#veil-cloud')
  for (let j = 0; j < 12; j++) tap(cloud)
  expect(root.dataset.phase).toBe('hidden')
  time += 1000
  tap([30, 90])
  expect(root.dataset.phase).toBe('hidden')
  time += 1000
  tap(cloud)
  expect(root.dataset.phase).toBe('found')
  expect(find('#light-next').hidden).toBe(true)
  expect(find('#sunbeam')).toBe(light)
  expect(point('#sunbeam')).toEqual(cloud)
  time += 1000
  tap(point('#sunbeam'))
  expect(root.classList.contains('named')).toBe(true)
  expect(find('#light-next').hidden).toBe(false)
  find('#light-next').dispatchEvent(new dom.window.MouseEvent('click', { detail: 1 }))
  expect(JSON.parse(save()).n).toBe(1)
  time += 1000
  click('#light-next')
  expect(JSON.parse(save()).n).toBe(2)
  expect(find('#first-light')).toBeNull()
})

it('이전 1강 진도가 있어도 첫 만남은 깜깜한 화면이고, 글을 열면 이전 자리에서 이어진다', () => {
  const app = start(1)
  const prior = JSON.parse(app.save())
  prior.record[1].part = 4
  prior.record[1].solved = true
  dom.window.close()
  const { click, find, save } = start(1, prior)
  expect(find('#first-light').dataset.phase).toBe('meet')
  click('#light-menu')
  click('#light-words')
  expect(find('#giveName').hidden).toBe(false)
  expect(JSON.parse(save()).record[1]).toMatchObject({ part: 4, solved: true })
})

it('수업 메뉴와 도움말을 열고 닫아도 같은 저울과 조작 기록을 유지한다', () => {
  const { find, click, save } = start(41)
  const { HTMLDialogElement, Event } = dom.window
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  const board = find('.play-space .paper')
  const before = find('.objects').innerHTML
  expect(find('.classroom header,.classroom .language-steps')).toBeNull()
  expect(find('.lesson-options header .modes')).toBeTruthy()
  click('.choices .play-tools button:nth-child(3)')
  const changed = find('.objects').innerHTML
  expect(changed).not.toBe(before)
  const progress = save()
  click('#help')
  expect(find('#help-sheet').open).toBe(true)
  expect(find('#help-sheet .task-line').textContent).toBe(find('#say').textContent)
  click('#help-sheet .glyph')
  expect(find('#help').getAttribute('aria-expanded')).toBe('false')
  click('.view-menu')
  expect(find('.lesson-options').open).toBe(true)
  click('.lesson-options .glyph')
  expect(find('.play-space .paper')).toBe(board)
  expect(find('.objects').innerHTML).toBe(changed)
  expect(save()).toBe(progress)
  click('.play-history .rewind')
  expect(find('.objects').innerHTML).toBe(before)
  click('.view-menu')
  click('[data-mode="book"]')
  expect(find('#stage').dataset.view).toBe('book')
  expect(dom.window.document.querySelectorAll('header')).toHaveLength(1)
  expect(find('.lesson-options .modes')).toBeTruthy()
})

it('빛과 그리기는 화면을 돌려도 같은 좌표를 사용하며 단계 이동은 따로 한다', () => {
  const { find, click } = start(2)
  expect(find('.choices button')).toBeNull()
  expect(find('.play-space .paper.sky')).toBeTruthy()
  click('.paper')
  expect(find('.language').classList.contains('answering')).toBe(true)
  click('#advance')
  expect(find('.language').classList.contains('answering')).toBe(false)
  click('#advance')
  expect(find('.language').dataset.part).toBe('draw')
  for (const attr of ['viewBox', 'preserveAspectRatio']) {
    expect(find('.sketch-surface > svg').getAttribute(attr)).toBe(find('.field').getAttribute(attr))
  }
  click('#compare')
  expect(find('.language').classList.contains('overlay')).toBe(true)
  click('#advance')
  expect(find('.language').dataset.part).toBe('read')
  expect(find('.response #current').hidden).toBe(false)
})
function encounter(n) {
  const app = start(n)
  app.find('.lesson-options').close = function () {
    this.open = false
  }
  const field = app.find('.field')
  const paper = app.find('.paper')
  field.getScreenCTM = () => ({ a: 1, d: 1, e: 0, f: 0 })
  paper.setPointerCapture = () => {}
  function send(type, clientX, clientY) {
    paper.dispatchEvent(new dom.window.MouseEvent('pointer' + type, { clientX, clientY, bubbles: true }))
  }
  function drag(x, y, u = x, v = y) {
    send('down', x, y)
    send('up', u, v)
  }
  return { ...app, drag, send }
}

it('손으로 놀기에서는 빛을 집는 순간 저울이 움직이고 취소하면 복구된다', () => {
  const { find, click, save, send, drag } = encounter(41)
  const record = save()
  const pans = () => [find('.scale').dataset.left, find('.scale').dataset.right].map(Number)
  const locate = () => {
    find('.tray-a .weight').getBoundingClientRect = () => ({ x: 90, y: 220, width: 20, height: 20 })
  }
  expect(find('.exploring')).toBeTruthy()
  expect(pans()).toEqual([4, 3])
  locate()
  send('down', 100, 230)
  expect(pans()).toEqual([3, 3])
  send('cancel', 100, 230)
  expect(pans()).toEqual([4, 3])
  expect(find('.rewind').disabled).toBe(true)
  locate()
  drag(100, 230, 350, 9)
  expect(pans()).toEqual([3, 3])
  expect(find('.level-light')).toBeTruthy()
  click('.rewind')
  expect(pans()).toEqual([4, 3])
  drag(448, 9, 534, 220)
  expect(pans()).toEqual([4, 4])
  click('.change-view')
  expect(find('.exploring')).toBeNull()
  expect(pans()).toEqual([4, 4])
  click('.change-view')
  expect(find('.exploring')).toBeTruthy()
  expect(save()).toEqual(record)
})

it('저울에 빛을 따로 짚어 놓을 수 있고, 반대편에 옮기면 전체 개수는 그대로다', () => {
  const { find, drag } = encounter(41)
  drag(350, 9)
  find('.tray-b .weight').getBoundingClientRect = () => ({ x: 490, y: 200, width: 20, height: 20 })
  drag(500, 210)
  expect(find('.level-light')).toBeTruthy()
  find('.tray-b .weight').getBoundingClientRect = () => ({ x: 490, y: 200, width: 20, height: 20 })
  drag(500, 210, 155, 203)
  expect(find('.scale').dataset.left).toBe('5')
  expect(find('.scale').dataset.right).toBe('3')
})

it('빠르게 한 번에 쓸어도 자의 여섯 칸을 지나고 한 번에 되돌린다', () => {
  const { find, drag, click } = encounter(35)
  const before = find('.objects').innerHTML
  drag(225, 118, 475, 118)
  expect(find('.objects').querySelectorAll('circle[cy="118"][r="11"]')).toHaveLength(6)
  click('.rewind')
  expect(find('.objects').innerHTML).toBe(before)
})

it('같은 길을 손동작으로만 다른 단위로 덮고 되짚는다', () => {
  const { find, drag, click } = encounter(31)
  drag(50, 160, 650, 160)
  const full = find('.objects').innerHTML
  drag(72, 85, 134, 85)
  expect(find('.encounter-layer').querySelectorAll('rect')).toHaveLength(5)
  expect(find('.objects').innerHTML).not.toBe(full)
  click('.rewind')
  expect(find('.objects').innerHTML).toBe(full)
})
