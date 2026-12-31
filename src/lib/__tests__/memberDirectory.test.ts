import { beforeEach, expect, it, vi } from 'vitest'
import { matchesFamily } from '../membership'
import { PAGE, watchMembers, type DirectoryState } from '../memberDirectory'

const fake = vi.hoisted(() => ({
  allowed: true,
  uid: 'admin',
  unsub: vi.fn(),
  passes: vi.fn(async () => ({ docs: [] })),
  snapshot: vi.fn(),
  push: (_s: unknown) => {
    void _s
  },
}))
vi.mock('../firebase', () => ({
  getPicbookFirestore: async () => ({}),
  getPicbookAuth: () => ({ currentUser: { uid: fake.uid } }),
}))
vi.mock('../familyCoupons', () => ({ verifiedPass: vi.fn() }))
vi.mock('firebase/firestore', async (original) => ({
  ...(await original<typeof import('firebase/firestore')>()),
  getDocFromServer: async () => ({ exists: () => fake.allowed }),
  collection: (...parts: unknown[]) => parts,
  doc: vi.fn(),
  getDocsFromServer: fake.passes,
  onSnapshot: (target: unknown, _options: unknown, next: typeof fake.push) => {
    fake.snapshot(target)
    fake.push = next
    return fake.unsub
  },
}))
beforeEach(() => {
  vi.clearAllMocks()
  fake.allowed = true
  fake.uid = 'admin'
})
const child = 'a'.repeat(32)
const target = ['시', '하'].join('')
function entry(i: number, name: string, solved = 1) {
  return {
    id: 'uid' + i,
    data: () => ({
      createdAt: i ? new Date(1e12 - i * 1000).toISOString() : undefined,
      wordverseV1: { [child]: { name, planet: 0, book: { week: { steps: [solved] } } } },
    }),
  }
}
it('finds matches beyond the first page and undated profiles without paging or fetching every pass', async () => {
  let data: DirectoryState = { rows: [] }
  const status = vi.fn()
  const reader = watchMembers(
    'admin',
    (s) => {
      data = s
    },
    status,
  )
  await vi.waitFor(() => expect(fake.snapshot).toHaveBeenCalledWith([{}, 'users']))
  const docs = [
    entry(0, target),
    ...Array.from({ length: PAGE }, (_, i) => entry(i + 1, '다른이')),
    entry(PAGE + 1, target),
  ]
  fake.push({ metadata: { fromCache: true }, docs })
  expect(data.rows).toHaveLength(0)
  fake.push({ metadata: { fromCache: false }, docs })
  expect(data.total).toBe(PAGE + 2)
  const matches = data.rows.filter((r) => matchesFamily(r, target))
  expect(matches.map((m) => m.uid)).toEqual(['uid' + (PAGE + 1), 'uid0'])
  expect(data.funnel?.children).toBe(PAGE + 2)
  expect(fake.passes).not.toHaveBeenCalled()
  reader.inspect(matches.map((m) => m.uid))
  await vi.waitFor(() => expect(data.rows.at(-1)?.passes).toEqual([]))
  expect(fake.passes).toHaveBeenCalledTimes(2)
  fake.push({
    metadata: { fromCache: false },
    docChanges: () => [
      { type: 'modified', doc: entry(0, target, 6) },
      { type: 'removed', doc: docs.at(-1) },
    ],
  })
  expect(data.total).toBe(PAGE + 1)
  expect(data.rows.at(-1)?.people[0].days).toBe(1)
  expect(data.funnel?.rows[0].children).toBe(1)
  expect(data.rows.at(-1)?.passes).toEqual([])
  const next = entry(0, target)
  const profile = next.data()
  const week = { steps: [...Array(64).fill(6), 3], last: 28 }
  profile.wordverseV1[child].book.week = week
  fake.push({
    metadata: { fromCache: false },
    docChanges: () => [{ type: 'modified', doc: { id: next.id, data: () => profile } }],
  })
  expect(data.rows.at(-1)?.people[0].progress).toMatchObject({ reached: 65, days: 64, lastDay: 29 })
  expect(data.rows.at(-1)?.passes).toEqual([])
  expect(data.rows[0]?.people[0].progress.reached).toBe(1)
  fake.uid = 'another'
  fake.push({ metadata: { fromCache: false }, docs })
  expect(status).toHaveBeenLastCalledWith('error')
  expect(fake.unsub).toHaveBeenCalledOnce()
})
it('does not subscribe without a confirmed master role', async () => {
  fake.allowed = false
  const status = vi.fn(),
    publish = vi.fn()
  const reader = watchMembers('admin', publish, status)
  await vi.waitFor(() => expect(status).toHaveBeenCalledWith('error'))
  expect(fake.snapshot).not.toHaveBeenCalled()
  expect(publish).not.toHaveBeenCalled()
  reader.stop()
})
