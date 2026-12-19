// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { useUserAccountStore as store } from '../userAccountStore'

const { auth, check } = vi.hoisted(() => ({
  auth: { currentUser: { uid: 'teacher' }, authStateReady: async () => {} },
  check: vi.fn(async (uid: string) => uid === 'teacher'),
}))

vi.mock('../../lib/firebase', () => ({ getPicbookAuth: () => auth }))
vi.mock('../../lib/accountCloudSync', () => ({ fetchIsAdmin: check }))
vi.mock('../../lib/passes', () => ({ fetchPasses: async (uid: string) => [uid] }))

beforeEach(() => {
  auth.currentUser = { uid: 'teacher' }
  const account = (uid: string) => ({
    uid, name: '쨈 쌤', loginId: uid, unlockedIds: [], createdAt: '', lastLoginAt: '',
  })
  store.setState({
    sessionKey: 'teacher', isAdmin: false, passes: [],
    accounts: { teacher: account('teacher'), reader: account('reader') },
  })
})

it('이름이 같아도 Firebase에서 확인한 계정만 관리자이다', async () => {
  await store.getState().syncAuthSession()
  expect(store.getState().isAdmin).toBe(true)
  auth.currentUser = { uid: 'reader' }
  store.setState({ sessionKey: 'reader', isAdmin: false })
  await store.getState().syncAuthSession()
  expect(store.getState().isAdmin).toBe(false)
})

it('계정 전환 전 요청한 관리자 권한과 이용권을 새 계정에 반영하지 않는다', async () => {
  check.mockImplementationOnce(async () => {
    auth.currentUser = { uid: 'reader' }
    store.setState({ sessionKey: 'reader', isAdmin: false, passes: ['reader'] })
    return true
  })
  await store.getState().syncAuthSession()
  expect(store.getState()).toMatchObject({ sessionKey: 'reader', isAdmin: false, passes: ['reader'] })
})
