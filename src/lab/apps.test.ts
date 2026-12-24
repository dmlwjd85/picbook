import { describe, expect, it } from 'vitest'
import { apps, games, siteLink, shareLink } from './apps.ts'

describe('비춤 연구소 앱 등록', () => {
  it('모든 앱은 공개 주소와 이름, 설명, 아이콘을 제공한다', () => {
    for (const [id, app] of Object.entries(apps)) {
      expect(id).toMatch(/^[a-z][a-z0-9-]*$/)
      expect(app.name && app.summary && (app.image || app.icon)).toBeTruthy()
      for (const path of [app.href, app.labHref ?? app.href]) {
        expect(path).toMatch(/^(?:\/(?!\/)|https:\/\/)/)
        const url = new URL(shareLink(path))
        expect(url.protocol).toBe('https:')
        expect(url.username + url.password + url.search).toBe('')
      }
    }
  })

  it('기존 게임을 유지하고 게임마다 시작 화면과 공유 안내를 제공한다', () => {
    expect(games.map(([id]) => id)).toEqual(expect.arrayContaining(['catchhunter', 'dongne']))
    for (const [, { game }] of games) {
      expect([game.action, game.category, game.cover, game.description, game.share].every(Boolean)).toBe(true)
    }
  })

  it('캐치헌터는 비춤 세션을 유지하고 QR은 공식 주소만 공유한다', () => {
    const url = 'https://bichum.net/catchhunter/'
    expect(siteLink(apps.catchhunter.href, 'bichum.net')).toBe('/catchhunter/')
    expect(siteLink(apps.catchhunter.href, 'dmlwjd85.github.io')).toBe(url)
    expect(shareLink(apps.catchhunter.href)).toBe(url)
    expect(shareLink(apps.dongne.href + '?pack=seoul')).toBe('https://dmlwjd85.github.io/dongne/?pack=seoul')
  })
})
