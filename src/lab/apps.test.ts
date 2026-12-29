import { describe, expect, it } from 'vitest'
import playground from '../../playground.html?raw'
import toolbox from '../../tools.html?raw'
import { boardShelf, playgroundPath, playgroundReturn } from '../lib/playgroundEntry'
import { apps, games, siteLink, shareLink, tools } from './apps.ts'

describe('비춤 연구소 앱 등록', () => {
  it('모든 앱은 공개 주소와 이름, 설명, 아이콘을 제공한다', () => {
    for (const [id, app] of Object.entries(apps)) {
      expect(id).toMatch(/^[a-z][a-z0-9-]*$/)
      expect(app.name && app.summary && (app.image || app.icon)).toBeTruthy()
      for (const path of [app.href, app.game ? playgroundPath(id) : app.href]) {
        expect(path).toMatch(/^(?:\/(?!\/)|https:\/\/)/)
        const url = new URL(shareLink(path))
        expect(url.protocol).toBe('https:')
        expect(url.username + url.password).toBe('')
        expect(url.search).toBe(path === app.href ? '' : '?game=' + id)
      }
    }
  })

  it('비춤 수학은 연구소 안에서 열리는 학습 앱이다', () => {
    const math = apps.number
    expect(math.name).toBe('비춤 수학')
    expect(math.image).toBeTruthy()
    expect(math.game).toBeUndefined()
    expect(siteLink(math.href, 'bichum.net')).toBe('/number/')
    expect(siteLink(math.href, 'dmlwjd85.github.io')).toBe('https://bichum.net/number/')
  })

  it('기존 게임을 유지하고 게임마다 시작 화면과 공유 안내를 제공한다', () => {
    expect(games.map(([id]) => id)).toEqual(expect.arrayContaining(['catchhunter', 'dongne', 'chimera', 'boardgame', 'starlight']))
    for (const [, { game }] of games) {
      expect([game.action, game.category, game.cover, game.description, game.share].every(Boolean)).toBe(true)
    }
  })

  it('게임 주소와 회원용 QR 주소를 구분한다', () => {
    for (const [id, slug] of [['chimera', 'chimera-defense'], ['boardgame', 'bgw'], ['starlight', 'shw']]) {
      const url = 'https://dmlwjd85.github.io/' + slug + '/'
      expect(siteLink(apps[id].href, 'bichum.net')).toBe(url)
      expect(shareLink(playgroundPath(id))).toBe('https://bichum.net/playground/?game=' + id)
    }
  })

  it('로그인 뒤에는 같은 놀이터에서 게임과 여행지만 복원한다', () => {
    expect(playgroundReturn('?from=playground&game=dongne&pack=seoul&token=test')?.path)
      .toBe('/playground/?game=dongne&pack=seoul')
    expect(playgroundReturn('?from=playground&game=//other.example&pack=../../')?.path).toBe('/playground/')
    expect(playgroundReturn('?from=lab')).toBeNull()
    expect(playground).not.toMatch(/href="https:\/\/dmlwjd85|href="\/catchhunter\//)
  })

  it('수업용 놀이터와 선생님 도구모음에 광고 스크립트나 광고 단위를 넣지 않는다', () => {
    for (const page of [playground, toolbox])
      expect(page).not.toMatch(/adsbygoogle|googlesyndication|doubleclick|data-ad-slot/i)
  })

  it('도구는 저장한 내용이 남아 있는 원래 주소로 열고 연습은 가상 자료만 쓴다', () => {
    expect(tools.map(([id]) => id)).toContain('assignment')
    for (const [, { game, tool }] of tools) {
      expect(game).toBeUndefined()
      expect([tool.category, tool.cover, tool.action, tool.description].every(Boolean)).toBe(true)
    }
    const { href, tool } = apps.assignment
    expect(siteLink(href, 'bichum.net')).toBe('https://dmlwjd85.github.io/sb/class/')
    expect(tool?.practice?.href).toMatch(/^https:\/\/dmlwjd85\.github\.io\/sb\/class\/practice\.html\?/)
  })

  it('캐치헌터는 비춤 세션을 유지하고 QR은 공식 주소만 공유한다', () => {
    const url = 'https://bichum.net/catchhunter/'
    expect(siteLink(apps.catchhunter.href, 'bichum.net')).toBe('/catchhunter/')
    expect(siteLink(apps.catchhunter.href, 'dmlwjd85.github.io')).toBe(url)
    expect(shareLink(playgroundPath('catchhunter'))).toBe('https://bichum.net/playground/?game=catchhunter')
    expect(shareLink(playgroundPath('dongne', 'seoul'))).toBe('https://bichum.net/playground/?game=dongne&pack=seoul')
  })
})

it('보드게임별 초대는 유지하고 외부 경로와 알 수 없는 게임은 제거한다', () => {
  expect(playgroundReturn('?from=playground&game=boardgame&play=mafia&room=AB12&token=redacted')?.path)
    .toBe('/playground/?game=boardgame&play=mafia&room=AB12')
  expect(playgroundReturn('?from=playground&game=boardgame&play=//foo&view=bad')?.path)
    .toBe('/playground/?game=boardgame')
  expect(playgroundReturn('?from=playground&game=chimera&play=chess')?.path)
    .toBe('/playground/?game=chimera')
})

it('보드게임월드의 게임 목록은 놀이터 목록으로 대신하고 게임과 옛 방은 그대로 연다', () => {
  expect(boardShelf('')).toBe(true)
  expect(boardShelf(null, 'watch')).toBe(true)
  expect(boardShelf('unknown')).toBe(true)
  expect(boardShelf('mafia')).toBe(false)
  expect(boardShelf('', 'classic')).toBe(false)
})
