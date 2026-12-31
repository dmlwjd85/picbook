import { describe, expect, it } from 'vitest'
import { fields } from './gameProgress'
import { checkSize, childBook, coins, draftKey, familyGame, playerList, splitCoins } from './playgroundFamily'

const a = 'a'.repeat(32), b = 'b'.repeat(32)
const old = { rev: 'old', body: '{}', rounds: 6, score: '' }
const game = { ...old, rev: 'personal' }
function profile() {
  return {
    wordverseV1: {
      [a]: { name: '별하', planet: 1, coinsV1: { got: 5, used: 3 } },
      [b]: { name: '여름', planet: 4, coinsV1: { got: 0, used: 0 } },
    },
    playgroundV1: { chess: old },
    playgroundByChildV1: { [a]: { chess: game } },
    coinsV1: { got: 17, used: 10 },
  }
}
describe('놀이터 우주 분리', () => {
  it('각 아이의 코인과 기록은 가족 공용 잔액을 포함하지 않는다', () => {
    const data = profile()
    expect(playerList(data).map(p => p.balance)).toEqual([2, 0])
    expect(childBook(data, a).chess.rev).toBe('personal')
    expect(childBook(data, b)).toEqual({})
    expect(() => childBook(data, 'family')).toThrow()
    for (const id of Object.keys(fields)) {
      expect(draftKey('u', a, id)).not.toBe(draftKey('u', b, id))
      expect(draftKey('v', a, id)).not.toBe(draftKey('u', a, id))
    }
  })
  it('가족 코인을 나눈 후 총 잔액이 같고 두 기기에서 마지막 코인을 중복 배분할 수 없다', () => {
    const data = profile()
    function move(child: string, amount: number) {
      const { used, got } = splitCoins(data, child, amount)
      data.coinsV1.used = used
      data.wordverseV1[child].coinsV1.got = got
    }
    move(b, 4)
    move(a, 3)
    expect(coins(data.coinsV1)).toBe(0)
    expect(playerList(data).map(p => p.balance)).toEqual([5, 4])
    expect(() => move(b, 1)).toThrow()
  })
  it('잘못된 수량이나 존재하지 않는 아이에게는 이전하지 않는다', () => {
    for (const amount of [0, -1, NaN, Infinity, 2.5, 8]) expect(() => splitCoins(profile(), b, amount)).toThrow()
    expect(() => splitCoins(profile(), 'c'.repeat(32), 1)).toThrow()
    expect(() => draftKey('u', '', 'chess')).toThrow()
  })
  it('가족 기록은 선택한 우주에 한 번만 옮기며 기존 기록을 덮어쓰지 않는다', () => {
    const data = profile()
    expect(() => familyGame(data, a, 'chess', 'old')).toThrow()
    expect(() => familyGame(data, b, 'chess', 'outdated')).toThrow()
    expect(familyGame(data, b, 'chess', 'old')).toEqual(old)
    expect(() => familyGame({ ...data, playgroundV1: {} }, b, 'chess', 'old')).toThrow()
  })
  it('다른 아이와 이전 기록까지 합산해 용량을 확인한다', () => {
    const data = profile()
    data.playgroundV1.chess = { ...old, body: 'x'.repeat(320000) }
    const packed = { ...game, body: 'y'.repeat(315000) }
    expect(() => checkSize(data, b, 'chess', packed)).toThrow()
    expect(() => checkSize(profile(), b, 'chess', packed)).not.toThrow()
  })
})
