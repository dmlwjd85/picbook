import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { noteGuestLogin } from '../accountCloudSync'

const write = vi.hoisted(() => vi.fn())
const offers = vi.hoisted(() => vi.fn())
vi.mock('../gameProgress', () => ({ guestOffers: offers }))
vi.mock('../guestKey', () => ({
  guestKey: () => ({ id: 'test-visit', sent: 1 }), visits: 'guestStudyV1', closeGuest: vi.fn(),
}))
vi.mock('../firebase', () => ({ getPicbookFirestore: async () => ({}) }))
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, collection: string, id: string) => [collection, id],
  serverTimestamp: () => 'now', updateDoc: write,
}))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

it('holds the hand-off until the existing-member visit has been classified', async () => {
  write.mockImplementationOnce(() => new Promise<void>(resolve => setTimeout(resolve, 250)))
  const done = vi.fn()
  const pending = noteGuestLogin('family').then(done)
  await vi.advanceTimersByTimeAsync(100)
  expect(write).toHaveBeenCalledWith(['guestStudyV1', 'test-visit'], { outcome: 'login', ended: 'now' })
  expect(done).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(200)
  await pending
  expect(offers).toHaveBeenCalledWith('family')
  expect(done).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('still lets an offline family continue after two seconds', async () => {
  write.mockImplementationOnce(() => new Promise(() => {}))
  const done = vi.fn()
  const pending = noteGuestLogin('family').then(done)
  await vi.advanceTimersByTimeAsync(2000)
  expect(done).toHaveBeenCalledOnce()
  await pending
  expect(offers).toHaveBeenCalledWith('family')
})
