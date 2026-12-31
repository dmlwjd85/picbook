// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { openSave } from './saves'
import { booksField } from '../lib/playgroundFamily'
import { roomCache, unpack } from '../lib/gameProgress'

const family = vi.hoisted(() => ({ uid: 'parent', data: {}, writes: 0 }))
vi.mock('../lib/attendance', () => ({ collectDaily: vi.fn() }))
vi.mock('../lib/firebase', () => ({
  getPicbookAuth: () => ({ currentUser: { uid: family.uid } }),
  getPicbookFirestore: () => ({}),
}))
vi.mock('firebase/firestore', () => {
  const profile = { exists: () => true, data: () => family.data }
  return {
    doc: db => ({ firestore: db }),
    getDocFromServer: async () => profile,
    FieldPath: class { constructor(...keys) { this.keys = keys } },
    runTransaction: (_db, work) => work({
      get: async () => profile,
      update(_ref, path, value, ...other) {
        expect(other).toEqual([])
        const [books, child, game] = path.keys
        if (books === 'dongnePauseV1') {
          const holds = family.data[books] ??= {}
          holds[child] = value
          return
        }
        expect(books).toBe('playgroundByChildV1')
        const all = family.data[books] ??= {}
        const mine = all[child] ??= {}
        mine[game] = value
        family.writes++
      },
    }),
  }
})
afterEach(() => { localStorage.clear(); vi.useRealTimers() })

it('지역을 정하면 판을 끝내기 전에 해당 아이에게만 저장하고 별은 쓰지 않는다', async () => {
  const one = '1'.repeat(32), two = '2'.repeat(32)
  family.data = { wordverseV1: {
    [one]: { name:'하나', planet:1, coinsV1:{ got:2 } },
    [two]: { name:'둘', planet:2, coinsV1:{ got:3 } },
  } }
  const gate = { finish:vi.fn() }
  const save = await openSave('dongne', family.uid, one, gate)
  const wallet = { points:17, startRegion:'cheonan', free:'cheonan', open:['seoul','cheonan'], moved:null, games:[] }
  const slots = { 'dongne-wallet':JSON.stringify(wallet), 'dongne-pack':'cheonan' }
  save.change({...slots, 'dongne-guest':'1234'})
  await vi.waitFor(() => expect(family.writes).toBe(1), {timeout:1200})
  expect(gate.finish).not.toHaveBeenCalled()
  expect(await unpack('dongne',family.data[booksField][one].dongne)).toEqual({ slots, rounds:0, score:'' })
  localStorage.clear()
  expect((await openSave('dongne',family.uid,one,gate)).progress.slots).toEqual(slots)
  expect((await openSave('dongne',family.uid,two,gate)).progress.slots).toEqual({})
})

it('기기 복귀 기록은 다른 프로필과 공유하지 않고 3시간이 지나거나 직접 나가면 지운다', () => {
  vi.useFakeTimers()
  const a = roomCache('a')
  a.write('AAAA')
  expect(a.read()).toBe('AAAA')
  expect(roomCache('b').read()).toBeUndefined()
  vi.advanceTimersByTime(10800001)
  expect(a.read()).toBeUndefined()
  a.write('BBBB')
  a.write(null)
  expect(a.read()).toBeUndefined()
})


it('잠시 멈춘 판은 해당 아이만 다른 기기에서 이어가며 이전 창이 최신 저장을 지울 수 없다', async () => {
  const one = 'a'.repeat(32), two = 'b'.repeat(32)
  family.data = { wordverseV1: { [one]: { name:'하나', planet:1 }, [two]:{ name:'둘', planet:2 } } }
  const load = (id=one) => openSave('dongne', family.uid, id, null).then(s=>s.checkpoint)
  const first = await load()
  const hold = { mode:'room', until:Date.now()+3600000, pack:'dangjin', turn:5, body:'test' }
  await first.write(hold)
  localStorage.clear()
  const second = await load()
  expect(second.value).toEqual(hold)
  expect((await load(two)).value).toBeNull()
  expect((await openSave('dongne', null)).checkpoint).toBeUndefined()
  await second.write({...hold, turn:6})
  await expect(first.write(null)).rejects.toThrow('newer checkpoint')
  expect((await load()).value.turn).toBe(6)
  vi.useFakeTimers()
  vi.advanceTimersByTime(3600001)
  expect((await load()).value).toBeNull()
  expect(family.data.playgroundByChildV1).toBeUndefined()
})
