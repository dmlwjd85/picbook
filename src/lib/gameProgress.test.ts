import { afterEach, describe, expect, it, vi } from 'vitest'
import { dongneRoomScope, cleanProgress, clearGuestGames, guestBook, guestOffers, sameGuest, loadGuest, pack, saveGuest, unpack } from './gameProgress'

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
  it('업데이트 전 체험도 같은 가족만 선택하고, 확인 화면에서 기한이 지나면 가져오지 않는다', () => {
    tab()
    vi.useFakeTimers()
    const old = { at:Date.now(), progress:{ slots:{}, rounds:1, score:'2–1' } }
    sessionStorage.setItem('bichum:guest-save:1:hockey', JSON.stringify(old))
    const [offer] = guestOffers('first')
    expect(offer.id).toMatch(/^[a-f0-9]{32}$/)
    expect(sameGuest('first', offer)).toBe(true)
    expect(guestOffers('other')).toEqual([])
    expect(guestOffers('first')).toEqual([offer])
    vi.advanceTimersByTime(3 * 3600_000)
    expect(sameGuest('first', offer)).toBe(false)
    expect(guestOffers('first')).toEqual([])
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

it('첫 지역과 삼척 여행을 이어받고 멀티 자리 정보는 넘기지 않는다', async () => {
  tab()
  const wallet = JSON.stringify({ startRegion: 'samcheok', open: ['samcheok'], free: 'samcheok' })
  const slots = { 'dongne-wallet': wallet, 'dongne-pack': 'samcheok', 'dongne-tour-v2-36-samcheok': 'stamp' }
  saveGuest('dongne', { rounds: 0, score: '', slots: { ...slots, 'dongne-guest': '1234' } })
  const book = await guestBook()
  expect((await unpack('dongne', book.dongne)).slots).toEqual(slots)
})

it('같은 브라우저에서도 아이디와 프로필마다 익명 멀티 세션을 분리한다', () => {
  tab()
  vi.stubGlobal('localStorage', sessionStorage)
  const token = dongneRoomScope('account-one', 'first')
  expect(token).toMatch(/^[0-9a-f-]{36}$/)
  expect(dongneRoomScope('account-one','first')).toBe(token)
  expect(dongneRoomScope('account-one','second')).not.toBe(token)
  expect(dongneRoomScope('account-two','first')).not.toBe(token)
  expect(dongneRoomScope(null)).not.toBe(token)
})

it('신규 충남 5개 도시의 여행 기록을 모두 저장한다', () => {
  const cities = ['asan','gyeryong','gongju','nonsan','boryeong']
  const slots = Object.fromEntries(cities.map(city => ['dongne-tour-v2-36-' + city, 'stamp']))
  expect(cleanProgress('dongne', {slots}).slots).toEqual(slots)
})

it('완벽한 탐정은 두 테마의 스무 장소와 마지막으로 연 방을 함께 보존한다', () => {
  const rooms = ['dining','hall','library','kitchen','bedroom','nursery','bathroom','attic','cellar','greenhouse',
    'carousel','mirror','ghosttrain','dressing','circus','wheel','shooting','puppet','bumper','candy']
  const slots = Object.fromEntries(rooms.flatMap(place =>
    ['found-', 'pages-', 'best-', 'recent-', 'deep-'].map(part => ['mansion-' + part + place, '1'])))
  slots['mansion-room-park'] = '"carousel"'
  slots['mansion-room-mansion'] = '"greenhouse"'
  slots['mansion-perfect-v1'] = '{"park":true}'
  expect(cleanProgress('mansion', { slots:{ ...slots, 'mansion-unrelated':'ignore' } }).slots).toEqual(slots)
})
