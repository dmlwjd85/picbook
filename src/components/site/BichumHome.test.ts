// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import MembersPage from '../../pages/MembersPage'
import StatsPage from '../../pages/StatsPage'

const account = vi.hoisted(() => ({
  isAdmin: false, sessionKey: 'demo',
  getActiveAccount: () => ({ uid: 'demo', name: '예시' }),
}))
vi.mock('../../state/userAccountStore', () => ({
  useUserAccountStore: (select: (s: typeof account) => unknown) => select(account),
}))
vi.mock('../../lib/siteStatsCloud', () => ({ loadStats: () => new Promise(() => {}) }))
vi.mock('../PaymentInbox', () => ({ PaymentInbox: () => null }))
vi.mock('../../lib/memberDirectory', () => ({
  PAGE: 20, watchMembers: () => ({ stop() {}, inspect() {} }),
}))

for (const [path, Page] of [['members', MembersPage], ['stats', StatsPage]] as const) {
  it.each([false, true])('links ' + path + ' menus to the public home, admin=%s', async (admin) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    account.isAdmin = admin
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    const landing = 'https://bichum.net/'
    try {
      await act(() => root.render(createElement(MemoryRouter, {
        basename: '/picbook', initialEntries: ['/picbook/' + path + '/'],
      }, createElement(Page))))
      const links = (name: string) => Array.from(host.querySelectorAll('a'))
        .filter(a => a.textContent?.trim() === name)
      expect(host.querySelector('a[aria-label="비춤넷 홈"]')?.getAttribute('href')).toBe(landing)
      expect(links('통합 홈').map(a => a.href)).toEqual([landing])
      await act(() => host.querySelector<HTMLButtonElement>('[aria-label="메뉴 열기"]')!.click())
      expect(links('통합 홈').map(a => a.href)).toEqual([landing, landing])
      expect(links('픽쳐북').filter(a => a.closest('nav')).map(a => a.pathname.replace(/\/$/, '')))
        .toEqual(['/picbook', '/picbook'])
      if (admin) {
        const back = host.querySelector<HTMLAnchorElement>('.md-back')!
        if (path === 'members') expect(back.href).toBe(landing)
        else expect(back.pathname).toBe('/picbook/members')
      } else {
        expect(links('통합 홈으로 돌아가기').map(a => a.href)).toEqual([landing])
      }
    } finally {
      await act(() => root.unmount())
      host.remove()
      vi.unstubAllGlobals()
    }
  })
}
