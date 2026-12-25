import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanProgress, clearGuestGames, guestBook, loadGuest, pack, saveGuest, unpack } from './gameProgress'

function tab() {
  const data = new Map<string,string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, raw: string) => data.set(key, raw),
    removeItem: (key: string) => data.delete(key),
  })
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('놀이터 기록', () => {
  it('가입할 때 같은 탭에서 완료한 게임만 한 번 이어받는다', async () => {
    tab()
    saveGuest('hockey', { slots: {}, rounds: 1, score: '3–1' })
    saveGuest('chess', { slots: { 'bgw-chess-game-v1': 'finished' }, rounds: 1, score: '' })
    saveGuest('janggi', { slots: {}, rounds: 0, score: '' })
    const book = await guestBook()
    expect(Object.keys(book).sort()).toEqual(['chess', 'hockey'])
    expect((await unpack('hockey', book.hockey)).score).toBe('3–1')
    clearGuestGames()
    expect(await guestBook()).toEqual({})
  })
  it('방 참가 정보, 다른 게임, 인증 정보가 저장되지 않는다', () => {
    const slots = { 'mafia-case-archive-v1':'{}', 'mafia-player-key':'device', 'mafia-host-code':'123456', 'shw.book.1':'{}', token:'no' }
    expect(cleanProgress('mafia', {slots}).slots).toEqual({'mafia-case-archive-v1':'{}'})
    expect(() => cleanProgress('__proto__', {slots})).toThrow()
    expect(cleanProgress('hockey', {score:'user'}).score).toBe('')
  })
  it('한글이 든 작품집과 방을 압축해서 같은 값으로 다시 연다', async () => {
    const data = cleanProgress('starlight', {slots: { 'shw.book.1': '봄 소풍⭐'.repeat(400), 'shw.rooms.1':'[1,2]' }, rounds:1})
    const encoded = await pack(data, 'first')
    expect(encoded.body.startsWith('gz:')).toBe(true)
    expect(await unpack('starlight', encoded)).toEqual(data)
  })
  it('공용 기기에 남아 있는 오래된 맛보기는 계정으로 옮기지 않는다', () => {
    tab()
    vi.useFakeTimers()
    saveGuest('dongne', { slots: {}, rounds: 1, score: '' })
    vi.advanceTimersByTime(3 * 3600_000)
    expect(loadGuest('dongne')).toBeUndefined()
  })
})
