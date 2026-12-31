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

describe('키메라 계정에서 아이별로 한 번 가져오기', () => {
  const other = 'b'.repeat(32)
  const target = { id: child, name: '하루', createdAt: 1 }
  const original = { rev: 'old', body: '{}', score: '', rounds: 6 }
  const raw = JSON.stringify({ version: 1, stages: { meadow: { cleared: true, stars: 2 } }, codex: {}, essence: 306 })
  const stats = { cleared: 1, stars: 2, essence: 306, at: 0 }
  const id = { source: 'd'.repeat(64), method: 'id', stats }
  const google = { ...id, source: 'f'.repeat(64), method: 'google' }
  async function copy(which = id, to = target, record = raw) {
    const { importRecord } = await import('./chimeraImport')
    return importRecord('parent', to, which, record)
  }
  beforeEach(() => {
    db.data = {
      wordverseV1: {
        [child]: { name: '하루', planet: 1, createdAt: 1, coinsV1: { got: 8 } },
        [other]: { name: '여름', planet: 2, createdAt: 2 },
      },
      [booksField]: { [child]: { chimera: original } },
    }
  })
  it('로그인 후 가져오기로 돌아가고 이전 버전의 비춤넷 기록도 선택할 수 있다', async () => {
    const { playgroundReturn } = await import('../lib/playgroundEntry')
    expect(playgroundReturn('?from=playground&chimera=records&uid=example')?.path).toBe('/playground/?chimera=records')
    const { summary } = await import('../lib/chimeraRecords')
    const legacy = raw.replace('"version":1,', '')
    expect(summary(legacy)).toEqual(stats)
    await expect(copy(id, target, legacy)).rejects.toThrow('invalid game')
    expect(db.data[booksField][child].chimera).toEqual(original)
  })
  it('두 방식으로 가져오고 이어 해도 원래 기록과 남매의 기록은 바뀌지 않는다', async () => {
    await copy()
    await copy(google)
    expect(wallet()).toEqual({ got: 8 })
    const records = db.data[booksField][child]
    expect((await unpack('chimeraGoogle', records.chimeraGoogle)).slots[key]).toBe(raw)
    const gate = roundGate({ name: '하루', mode: { day: () => 20815 } }, frame, 'chimera')
    const game = await openSave('chimeraId', 'parent', child, gate)
    gate.enter(game.wallet, () => {})
    press()
    game.change({ [key]: 'next' }, true, '', true)
    await paid(1)
    expect((await unpack('chimeraId', records.chimeraId)).slots[key]).toBe('next')
    expect((await unpack('chimeraGoogle', records.chimeraGoogle)).slots[key]).toBe(raw)
    expect(records.chimera).toEqual(original)
    expect(db.data[booksField][other]).toBeUndefined()
    expect(Object.keys(db.data.chimeraImportsV1)).toHaveLength(2)
  })
  it('같은 원본을 다른 아이나 다른 로그인 방식으로 두 번 줄 수 없다', async () => {
    await copy()
    const before = structuredClone(db.data)
    await expect(copy({ ...id, method: 'google' }, { id: other, name: '여름', createdAt: 2 })).rejects.toThrow('duplicate')
    await expect(copy({ ...id, source: 'e'.repeat(64) })).rejects.toThrow('occupied')
    expect(db.data).toEqual(before)
  })
  it('다른 기기에서 먼저 저장했거나 로컬 저장 대기 중이면 덮어쓰지 않는다', async () => {
    db.data[booksField][child].chimeraId = original
    localStorage.setItem('bichum:game-draft:2:parent:' + child + ':chimeraGoogle', 'pending')
    const before = structuredClone(db.data)
    await expect(copy()).rejects.toThrow('occupied')
    await expect(copy(google)).rejects.toThrow('occupied')
    expect(db.data).toEqual(before)
  })
  it('형식 오류, 미리보기 불일치, 아이 변경, 통신 실패 때 기회를 쓰지 않는다', async () => {
    const before = structuredClone(db.data)
    await expect(copy({ ...id, method: 'other' })).rejects.toThrow('invalid source')
    await expect(copy(id, target, raw.replace('306', '305'))).rejects.toThrow('changed')
    await expect(copy(id, { ...target, name: '다른 아이' })).rejects.toThrow('missing child')
    db.offline = true
    await expect(copy()).rejects.toThrow('unavailable')
    expect(db.data).toEqual(before)
    db.offline = false
    await copy()
    expect(db.data[booksField][child].chimeraId).toBeDefined()
  })
})

describe('기존 회원의 비회원 기록 가져오기', () => {
  const uid = 'parent'
  const kid = { id:child, name:'새봄', createdAt:1, planet:1 }
  const other = { id:'b'.repeat(32), name:'하루', createdAt:2, planet:2 }
  const before = { rev:'original', body:'{}', rounds:8, score:'' }
  let transfer, progress
  beforeEach(async () => {
    sessionStorage.clear()
    progress = await import('../lib/gameProgress')
    transfer = await import('./guestTransfer')
    db.data = {
      wordverseV1:{ [child]:{ ...kid, coinsV1:{ got:5 } }, [other.id]:other },
      [booksField]:{ [child]:{} },
    }
  })
  function trial(game) {
    const k = progress.fields[game][0]
    progress.saveGuest(game, { rounds:1, score:'4–2', slots:{ ...(k ? { [k]:'game' } : {}), token:'private' } })
    return transfer.offersFor(uid, db.data).find(item => item.game === game)
  }
  const take = (offer,target=kid) => transfer.acceptGuest(uid,[{ offer,target }])
  it.each(['starlight','chimera','dongne','hockey','chess','janggi','aquarium','lens','mafia','dhs'])(
    '%s 기존 세이브와 따로 이어가고 다른 아이에게 중복 지급하지 않는다', async game => {
      db.data[booksField][child][game] = before
      const offer = trial(game)
      const cache = sessionStorage.getItem('bichum:guest-save:1:'+game)
      const [{slot}] = await take(offer)
      expect(progress.baseGame(slot)).toBe(game)
      expect(progress.guestGame(slot)).toBe(game)
      const record = await openSave(slot,uid,child,null)
      expect(record.progress.rounds).toBe(1)
      expect(record.progress.slots.token).toBeUndefined()
      expect(record.progress.score).toBe(game==='hockey'?'4–2':'')
      expect(record.keys).toEqual(progress.fields[game])
      record.change(record.progress.slots,true)
      await vi.waitFor(() => expect(db.data[booksField][child][slot].rounds).toBe(2))
      expect(db.data[booksField][child][game]).toEqual(before)
      expect(wallet()).toEqual({got:5})
      expect(transfer.offersFor(uid,db.data)).toHaveLength(0)
      sessionStorage.setItem('bichum:guest-save:1:'+game,cache)
      await expect(take(offer,other)).rejects.toThrow('already')
      expect(transfer.offersFor(uid,db.data)).toHaveLength(0)
      expect(db.data[booksField][other.id]).toBeUndefined()
    })
  it('서버에 먼저 도착한 기록과 기기 임시 저장을 보존하고 남매가 나눠 가져간다',async () => {
    const chess = trial('chess'), lens = trial('lens'), hockey = trial('hockey')
    db.data[booksField][child].chess = before
    localStorage.setItem('bichum:game-draft:2:parent:'+other.id+':lens','unsent')
    const result = await transfer.acceptGuest(uid, [{ offer:chess,target:kid },{ offer:lens,target:other }])
    expect(result.map(x=>x.separate)).toEqual([true,true])
    expect(transfer.offersFor(uid,db.data)).toEqual([hockey])
    expect(db.data[booksField][child].chess).toEqual(before)
    expect(db.data[booksField][other.id].lens).toBeUndefined()
    await take(hockey,other)
    expect(db.data[booksField][other.id].hockey.score).toBe('4–2')
  })
  it('취소, 통신 실패, 변경된 아이와 다른 계정에서는 기록을 소비하지 않는다',async () => {
    const a = trial('mafia'), b = trial('dongne')
    const old = structuredClone(db.data)
    expect(transfer.offersFor('another',db.data)).toEqual([])
    expect(await progress.guestBook()).toEqual({})
    expect(progress.loadGuest('dongne')).toBeUndefined()
    await expect(transfer.acceptGuest(uid,[{ offer:a,target:kid },{ offer:b,target:{ ...other, name:'가을' } }])).rejects.toThrow('child')
    db.offline = true
    await expect(take(a)).rejects.toThrow('unavailable')
    db.offline = false
    expect(transfer.offersFor(uid,db.data)).toHaveLength(2)
    expect(db.data).toEqual(old)
    await take(b)
    expect(transfer.offersFor(uid,db.data)).toEqual([a])
  })
  it('공용 기록과 진행 중인 판은 새로 가져온 동네방네와 겹치지 않는다', async () => {
    db.data.playgroundV1 = { dongne:before }
    db.data.dongnePauseV1 = { [child]:{ rev:'prev',value:{until:Date.now()+60000,body:'earlier'} } }
    const [{slot}] = await take(trial('dongne'))
    const session = await openSave(slot,uid,child,null)
    expect(session.checkpoint.value).toBeNull()
    await session.checkpoint.write({ mode:'solo',turn:1,until:Date.now()+50000,pack:'asan',body:'later' })
    expect(db.data.dongnePauseV1[child].value.body).toBe('earlier')
    expect(db.data.playgroundV1.dongne).toEqual(before)
    expect((await openSave(slot,uid,child,null)).checkpoint.value.body).toBe('later')
  })
})

describe('한눈탐정의 테마별 코인과 하트', () => {
  const reopen = () => openSave('lens', 'parent', child, null)
  function detective(got = 2) {
    db.data = { wordverseV1: { [child]: { name: '여름', planet: 1, coinsV1: { got } } } }
    return reopen()
  }
  it('연속 탭은 한 번만 결제하고 이어서 푸는 그림과 종료 때에는 더 쓰지 않는다', async () => {
    const save = await detective(1)
    await Promise.all([save.startTheme('spot-0',20815), save.startTheme('spot-0',20815)])
    expect(wallet().used).toBe(1)
    expect(db.data.wordverseV1[child].coinLogV1.head).toMatchObject({ ref:'lens', delta:-1, left:0 })
    save.lose('spot-0',2)
    await save.flush()
    const resumed = await reopen()
    expect(resumed.hearts()).toEqual({ 'spot-0':2 })
    resumed.change({},true)
    await resumed.flush()
    expect((await reopen()).hearts()).toEqual({ 'spot-0':2 })
    resumed.lose('spot-0',0)
    await resumed.flush()
    expect((await reopen()).hearts()).toEqual({})
    await expect(resumed.startTheme('spot-0',20815)).rejects.toThrow('round unavailable')
    expect(wallet().used).toBe(1)
  })
  it('여러 테마의 생명을 따로 보존하고 게임 저장으로 하트를 늘리지 않는다', async () => {
    const save = await detective()
    await save.startTheme('spot-0',20815)
    save.lose('spot-0',1)
    await save.startTheme('gallery-1',20815)
    save.lose('spot-0',3)
    save.change({ 'bichum-theme-lives-v1':'{"spot-0":3}' })
    await save.flush()
    expect((await reopen()).hearts()).toEqual({ 'spot-0':1, 'gallery-1':3 })
    expect(wallet().used).toBe(2)
  })
  it('결제 실패는 하트도 나중에 자동 차감할 예약도 남기지 않는다', async () => {
    const save = await detective()
    db.offline = true
    await expect(save.startTheme('seek',20815)).rejects.toThrow('unavailable')
    db.offline = false
    await save.flush()
    expect((await reopen()).hearts()).toEqual({})
    expect(wallet().used).toBeUndefined()
    expect(() => save.startTheme('gallery-99',20815)).toThrow('theme unavailable')
  })
  it('다른 기기가 같은 테마를 시작한 뒤에는 오래된 탭에서 또 결제되지 않는다', async () => {
    const first = await detective()
    const second = await reopen()
    await first.startTheme('spot-1',20815)
    await expect(second.startTheme('spot-1',20815)).rejects.toThrow('newer save')
    expect(wallet().used).toBe(1)
    expect((await reopen()).hearts()).toEqual({ 'spot-1':3 })
  })
})

describe('완벽한 탐정 배지 저장', () => {
  it.each(['lens', 'mansion'])('%s 배지를 아이별로 저장하고 생명과 별 잔액은 바꾸지 않는다', async game => {
    const other = 'b'.repeat(32)
    const key = game + '-perfect-v1'
    const theme = game === 'lens' ? 'spot-0' : 'park'
    const earned = JSON.stringify({ [theme]:true })
    db.data = { wordverseV1: {
      [child]: { name:'여름', planet:1, coinsV1:{ got:2 } },
      [other]: { name:'가을', planet:2, coinsV1:{ got:1 } },
    } }
    const open = id => openSave(game, 'parent', id, null)
    const save = await open(child)
    await save.startTheme(theme,20815)
    save.change({ [key]: earned })
    await save.flush()
    expect((await open(child)).progress.slots[key]).toBe(earned)
    expect((await open(other)).progress.slots[key]).toBeUndefined()
    save.lose(theme,2)
    await save.flush()
    save.change({},true)
    await save.flush()
    const stored = await open(child)
    expect(stored.progress.slots[key]).toBe(earned)
    expect(stored.hearts()[theme]).toBe(2)
    expect(wallet().used).toBe(1)
  })
})
