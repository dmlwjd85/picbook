// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// One in-memory account document, enough for the real gate and save code.
const db = vi.hoisted(() => ({ data: {}, offline: false }))
vi.mock('../lib/firebase', () => ({
  getPicbookAuth: () => ({ currentUser: { uid: 'parent' } }),
  getPicbookFirestore: async () => ({}),
}))
vi.mock('../lib/attendance', () => ({ collectDaily: vi.fn() }))
vi.mock('firebase/firestore', () => {
  class FieldPath { constructor(...path) { this.path = path } }
  const snap = ref => ({
    exists: () => ref.kind === 'users',
    data: () => structuredClone(db.data),
    get: name => db.data[name],
  })
  return {
    FieldPath,
    doc: (store, kind) => ({ firestore: {}, kind }),
    deleteField: () => undefined,
    serverTimestamp: () => ({ seconds: 1798383600 }),
    getDocFromServer: async ref => snap(ref),
    onSnapshot: vi.fn(),
    runTransaction: async (_, body) => {
      if (db.offline) throw Error('unavailable')
      const jobs = []
      const result = await body({ get: async ref => snap(ref), update: (ref, ...pairs) => jobs.push(pairs) })
      for (const pairs of jobs) for (let i = 0; i < pairs.length; i += 2) {
        const path = pairs[i].path, last = path.at(-1)
        let at = db.data
        for (const name of path.slice(0, -1)) at = at[name] ??= {}
        at[last] = structuredClone(pairs[i+1])
      }
      return result
    },
  }
})
const { roundGate, trialIntro, trialResult } = await import('./purse')
const { openSave } = await import('./saves')
const { unpack } = await import('../lib/gameProgress')
const { booksField } = await import('../lib/playgroundFamily')

const child = 'a'.repeat(32)
const key = 'chimera-defense-save-v1'
const frame = document.createElement('iframe')
const sheet = () => document.querySelector('.round-sheet')
const press = () => sheet().querySelector('button').click()
const wallet = () => db.data.wordverseV1[child].coinsV1
const paid = used => vi.waitFor(() => expect(wallet().used).toBe(used))
const saved = async () => (await unpack('chimera', db.data[booksField][child].chimera)).slots[key]

async function open(got) {
  db.data = { wordverseV1: { [child]: { name: '여름', planet: 1, coinsV1: { got } } } }
  const gate = roundGate({ name: '여름', mode: { day: () => 20815 } }, frame, 'chimera')
  const save = await openSave('chimera', 'parent', child, gate)
  gate.enter(save.wallet, () => {})
  return { gate, save }
}

beforeEach(() => {
  localStorage.clear()
  db.offline = false
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { document.body.replaceChildren() })

describe('키메라 디펜스: 1별 = 열린 스테이지 한 번 도전', () => {
  it('시작 전에 무엇을 할 수 있는지 알리고 다른 게임의 말은 그대로 둔다', async () => {
    await open(2)
    expect(sheet().textContent).toContain('비춤 별 1개로 스테이지 한 번 도전!')
    expect(sheet().textContent).toContain('내가 연 스테이지 중에서 골라')
    document.body.replaceChildren()
    roundGate({ name: '여름', mode: { day: () => 1 } }, frame, 'chess').enter({ got: 1 }, () => {})
    expect(sheet().textContent).toContain('한 판에 1별')
    expect(sheet().textContent).not.toContain('스테이지')
  })

  it('이기거나 지면 바로 1별을 쓰고, 결과와 강화 화면은 막지 않는다', async () => {
    const { gate, save } = await open(1)
    press()
    save.change({ [key]: 'win' }, true, '', true)
    expect(sheet()).toBeNull()
    expect(frame.inert).toBe(false)
    save.change({ [key]: 'upgrade 1' }, false)
    save.change({ [key]: 'upgrade 2' }, false)
    await paid(1)
    await vi.waitFor(async () => {
      await save.flush()
      expect(await saved()).toBe('upgrade 2')
    })
    expect(wallet().used).toBe(1)
    expect(gate.resting).toBe(true)
    expect(document.querySelector('.save-status').textContent).toContain('비춤 별 1개를 썼어요')
    // The last star is gone, so the next stage cannot start.
    gate.next()
    expect(frame.inert).toBe(true)
    expect(sheet().querySelector('button')).toBeNull()
    expect(sheet().textContent).toContain('별을 다 썼어요')
  })

  it('다음 도전 앞에서만 다시 묻고 도전마다 한 번씩 센다', async () => {
    const { gate, save } = await open(3)
    for (const used of [1, 2]) {
      press()
      save.change({ [key]: 'run ' + used }, true, '', true)
      await paid(used)
      await vi.waitFor(() => expect(localStorage).toHaveLength(0))
      gate.next()
      gate.next()
      expect(document.querySelectorAll('.round-sheet')).toHaveLength(1)
      expect(sheet().textContent).toContain('비춤 별 1개로 한 번 더 도전할까요?')
      expect(sheet().textContent).toContain('남은 별 ' + (3-used) + '개')
    }
    expect(wallet().used).toBe(2)
  })

  it('끝나지 않은 도전 앞에서는 묻지 않는다(이어 하기, 첫 도전)', async () => {
    const { gate } = await open(2)
    press()
    gate.next()
    expect(sheet()).toBeNull()
    expect(gate.playing).toBe(true)
  })

  it('저장이 늦으면 다음 도전 앞에서 기다리고 한 번만 뺀다', async () => {
    const { gate, save } = await open(2)
    press()
    db.offline = true
    save.change({ [key]: 'win' }, true, '', true)
    await vi.waitFor(() => { if (!document.querySelector('.save-status.problem')) throw Error('wait') })
    save.change({ [key]: 'upgrade' }, false)
    expect(sheet()).toBeNull()
    gate.next()
    expect(sheet().textContent).toContain('인터넷 연결을 기다리고')
    expect(sheet().textContent).toContain('놀이터로')
    db.offline = false
    await save.flush()
    expect(wallet().used).toBe(1)
    expect(sheet().textContent).toContain('비춤 별 1개로 한 번 더 도전할까요?')
    expect(document.querySelector('.save-status.problem')).toBeNull()
    await vi.waitFor(async () => {
      await save.flush()
      expect(await saved()).toBe('upgrade')
    })
    expect(wallet().used).toBe(1)
  })

  it('결과를 보는 동안 받은 별이 다음 안내에 보인다', async () => {
    const { gate, save } = await open(1)
    press()
    save.change({ [key]: 'win' }, true, '', true)
    await paid(1)
    await vi.waitFor(() => expect(localStorage).toHaveLength(0))
    gate.update({ got: 3, used: 1 })
    expect(sheet()).toBeNull()
    gate.next()
    expect(sheet().textContent).toContain('남은 별 2개')
    press()
    expect(gate.playing).toBe(true)
  })

  it('비회원은 스테이지 한 번을 무료로 해 본다', () => {
    trialIntro('키메라 디펜스', () => {}, 'chimera')
    expect(sheet().textContent).toContain('스테이지 한 번 무료로 도전해 봐요')
    expect(sheet().textContent).toContain('스테이지 한 번 도전에 1별')
    press()
    trialResult(() => {}, 'chimera')
    expect(sheet().textContent).toContain('맛보기 도전 완료!')
  })
})

describe('비춤넷 회원이 연 키메라', () => {
  it.each(['설치 앱', '마스터'])('%s도 계정 기록을 이어 받고 별을 쓰지 않는다', async exempt => {
    const { openGame } = await import('./round')
    document.body.innerHTML = '<div id="game-launch"><strong></strong></div>'
    db.data = { wordverseV1: { [child]: { name: '여름', planet: 1, coinsV1: { got: 5 } } } }
    const start = await openSave('chimera', 'parent', child)
    start.change({ [key]: 'first' }, true)
    await vi.waitFor(() => expect(db.data[booksField]).toBeDefined())
    openGame(['chimera', { href: 'https://dmlwjd85.github.io/chimera-defense/', name: '키메라' }],
      'parent', new URLSearchParams(), { id: child, name: '여름', prepare: vi.fn(), mode: { exempt } })
    const source = document.querySelector('#game-frame').contentWindow
    const send = vi.spyOn(source, 'postMessage')
    const emit = (type, extra) => window.dispatchEvent(new MessageEvent('message', {
      source, origin: 'https://dmlwjd85.github.io', data: { type, game: 'chimera', channel: 'this-tab', play: '', ...extra },
    }))
    emit('bichum:ready')
    await vi.waitFor(() => expect(send).toHaveBeenCalled())
    const [data, origin] = send.mock.calls[0]
    expect(origin).toBe('https://dmlwjd85.github.io')
    expect(data).toMatchObject({ owned: true, guest: false, stars: false, slots: { [key]: 'first' } })
    expect(JSON.stringify(data)).not.toMatch(/parent|여름|aaaaaaa/)
    emit('bichum:finish', { slots: { [key]: 'second' }, rest: true })
    await vi.waitFor(async () => expect(await saved()).toBe('second'))
    expect(wallet()).toEqual({ got: 5 })
  })
  it('비회원은 비춤넷 로그인 후 키메라로 돌아오거나 맛보기를 고를 수 있다', () => {
    const login = '/picbook/login?from=playground&game=chimera'
    const play = vi.fn()
    trialIntro('키메라', play, 'chimera', login)
    expect(sheet().querySelector('.round-login').getAttribute('href')).toBe(login)
    expect(sheet().querySelector('.round-login').autofocus).toBe(true)
    press()
    expect(play).toHaveBeenCalledOnce()
    trialResult(vi.fn(), 'chimera', true)
    expect(sheet().textContent).toContain('따로 보관')
    expect(sheet().textContent).not.toContain('방금 한 게임을 이어')
  })
})
