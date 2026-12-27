// @vitest-environment jsdom
import { expect, it, afterEach } from 'vitest'
import { rememberGame } from './returnGame'

const key = 'bichum:star-game:v1'
const child = 'a'.repeat(32)
const read = () => JSON.parse(sessionStorage.getItem(key) || 'null')
afterEach(() => sessionStorage.clear())

it('keeps the selected game and district in this tab without room details', () => {
  sessionStorage.setItem('malbit:child:parent', child)
  rememberGame('parent', child, 'boardgame', 'janggi', 'seoul', '장기')
  expect(read()).toMatchObject({ uid: 'parent', child, path: '/playground/?game=boardgame&play=janggi', title: '장기' })
  rememberGame('parent', child, 'dongne', '', 'gyeongju', '동네방네')
  expect(read().path).toBe('/playground/?game=dongne&pack=gyeongju')
  rememberGame('parent', child, 'boardgame', 'chess&role=host', null, '체스')
  expect(read()).toBeNull()
})

it('drops stale games on a sibling switch, guest visit or excluded game', () => {
  sessionStorage.setItem('malbit:child:parent', child)
  for (const [uid, id, game] of [['parent', 'b'.repeat(32), 'chimera'], ['parent',child,'catchhunter'], ['', '', 'starlight']]) {
    sessionStorage.setItem(key, '1')
    rememberGame(uid, id, game, '', null, '게임')
    expect(read()).toBeNull()
  }
})
