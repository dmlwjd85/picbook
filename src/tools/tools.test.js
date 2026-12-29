// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { labHeader } from '../lab/navigation.js'

vi.mock('../lib/firebase', () => ({ getPicbookAuth: () => null }))

it('놀이터와 도구모음 메뉴는 어느 화면에서나 보이고 지금 있는 곳만 표시한다', () => {
  for (const page of ['', 'playground', 'tools']) {
    document.body.innerHTML = labHeader(page)
    for (const nav of ['#topnav', '.mobile-nav']) {
      const places = [...document.querySelectorAll(nav + ' .place-link')]
      expect(places.map(a => a.textContent)).toEqual(['놀이터', '도구모음'])
      expect(places.filter(a => a.getAttribute('aria-current') === 'page').map(a => a.textContent))
        .toEqual(page === 'tools' ? ['도구모음'] : page ? ['놀이터'] : [])
    }
  }
  const { rewrites } = JSON.parse(readFileSync('firebase.json', 'utf8')).hosting
  for (const source of ['/tools', '/tools/'])
    expect(rewrites).toContainEqual({ source, destination: '/tools/index.html' })
})

it('반배정 노트와 가상 명단 연습은 원래 주소를 새 창으로 연다', async () => {
  const page = new DOMParser().parseFromString(readFileSync('tools.html', 'utf8'), 'text/html')
  document.body.innerHTML = page.body.innerHTML
  await import('./entry.js')
  const links = [...document.querySelectorAll('[data-tool="assignment"] a')]
  expect(links.map(a => a.href)).toEqual([
    'https://dmlwjd85.github.io/sb/class/',
    'https://dmlwjd85.github.io/sb/class/practice.html?role=tour&new=1',
  ])
  for (const a of links) expect([a.target, a.rel]).toEqual(['_blank', 'noopener noreferrer'])
})
