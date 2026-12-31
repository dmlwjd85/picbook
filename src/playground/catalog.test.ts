import { describe, expect, it } from 'vitest'
import { shareLink } from '../lab/apps'
import { fields } from '../lib/gameProgress'
import { boardPath, playgroundAuthQuery, playgroundReturn } from '../lib/playgroundEntry'
import { boardTitle, playgroundCards } from './catalog'

describe('비춤 놀이터에서 보드게임 바로 열기', () => {
  const routes = {
    mafia: 'mafia/', hockey: 'hockey/', lens: 'lens/', aquarium: 'aquarium/',
    dhs: 'gems/dhs/', chess: 'chess/', janggi: 'chess/#janggi',
  }
  it('공개 게임만 한 장씩 표시하고 동네방네 아래에 지역 선택을 유지한다', () => {
    const ids = playgroundCards.map(card => card.id)
    expect(ids).toEqual(['chimera', ...Object.keys(routes), 'starlight', 'catchhunter', 'dongne'])
    expect(new Set(playgroundCards.map(card => card.href)).size).toBe(ids.length)
    expect(new Set(playgroundCards.map(card => card.cover)).size).toBe(ids.length)
  })
  it.each(Object.entries(routes))('%s 버튼, QR, 로그인 복귀가 같은 게임과 기록을 가리킨다', (play, path) => {
    const card = playgroundCards.find(card => card.id === play)!
    expect(card.name).toBe(boardTitle(play))
    expect(card.share && card.cover && card.action).toBeTruthy()
    expect(shareLink(card.href)).toBe('https://bichum.net/playground/?game=boardgame&play=' + play)
    const params = new URL(shareLink(card.href)).searchParams
    const auth = playgroundAuthQuery(params.get('game'), null, params)
    expect(playgroundReturn(auth)?.path).toBe(card.href)
    expect(boardPath(play)).toBe(path)
    expect(fields[play]).toBeDefined()
  })
})
