import { readers } from './familyProfile'
import { fields, saveFields, guestGame, type GameBook, type GameData } from './gameProgress'

export const booksField = 'playgroundByChildV1'
export const sharedField = 'playgroundV1'
export const coinField = 'coinsV1'

type Wallet = { got?: number; used?: number }
type Profile = {
  wordverseV1?: Record<string, { coinsV1?: Wallet }>
  coinsV1?: Wallet
  playgroundByChildV1?: Record<string, GameBook>
  playgroundV1?: GameBook
}

function count(n?: number) {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0
}
export function coins(w?: Wallet) {
  return Math.max(0, count(w?.got) - count(w?.used))
}
export function playerList(data: Profile) {
  return readers(data.wordverseV1).map(child => ({
    ...child, balance: coins(data.wordverseV1?.[child.id]?.coinsV1),
  }))
}
function checkChild(data: Profile, id: string) {
  if (!readers(data.wordverseV1).some(child => child.id === id)) throw Error('missing child')
}
export function childBook(data: Profile, id: string) {
  checkChild(data, id)
  return data[booksField]?.[id] ?? {}
}
export function splitCoins(data: Profile, child: string, amount: number) {
  checkChild(data, child)
  const got = count(data.wordverseV1?.[child]?.coinsV1?.got) + amount
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > coins(data.coinsV1) ||
      !Number.isSafeInteger(got)) throw Error('balance changed')
  return { got, used: count(data.coinsV1?.used) + amount }
}

// Move one confirmed save, never guessing its owner and never replacing a child's game.
export function familyGame(data: Profile, child: string, game: string, rev: string) {
  const current = data[sharedField]?.[game]
  if (!Object.hasOwn(fields, game) || !rev || current?.rev !== rev ||
      Object.hasOwn(childBook(data, child), game)) throw Error('newer save')
  return current
}

export function checkSize(data: Profile, child: string, game: string, packed: GameData) {
  const books = { ...data[booksField], [child]: { ...childBook(data, child), [game]: packed } }
  // All games still share one Firestore document with the journals and family settings.
  if (new Blob([JSON.stringify([books, data[sharedField]])]).size > 630000) throw Error('large save')
}

export function draftKey(uid: string, child: string, game: string) {
  if (!/^[a-f0-9]{32}$/.test(child) || (!Object.hasOwn(saveFields, game) && !guestGame(game))) throw Error('invalid player')
  return 'bichum:game-draft:2:' + uid + ':' + child + ':' + game
}
