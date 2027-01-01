// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cachedReviews, cacheReviews, reviewChange, type Entry } from '../reviewState'
import { watchReviews, type SyncStatus } from '../reviewSync'

const db = vi.hoisted(() => ({
  user: {uid:'demo', isAnonymous:false},
  listen: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
}))
vi.mock('../firebase', () => ({
  getPicbookAuth: () => ({currentUser: db.user}),
  getPicbookFirestore: async () => ({}),
}))
vi.mock('firebase/firestore', () => ({
  FieldPath: class { constructor(public field: string, public key: string) {} },
  doc: () => ({}),
  onSnapshot: db.listen,
  runTransaction: db.transaction,
}))

const child = 'a'.repeat(32)
const owner = 'demo:' + child
const read = () => cachedReviews(owner) ?? []
const entry: Entry = {bookId:'science-6',sentenceId:'s',version:'2',times:1,hits:{2:1},at:5,stage:'review'}
const snapshot = (state: Entry[], exists = true) => ({
  metadata: {fromCache:false,hasPendingWrites:false},
  exists: () => exists,
  get: (key: string) => key === 'wordverseV1' ? { [child]:{name:'연습',planet:1} } : JSON.stringify(state),
})
let stop: () => void
afterEach(() => {
  stop?.()
  sessionStorage.clear()
  localStorage.clear()
  db.user.uid = 'demo'
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

it('sends only the selected child, merging a newer remote result even within a retry', async () => {
  sessionStorage.setItem('malbit:child:demo',child)
  const other = {...entry,sentenceId:'another',at:11}
  const success: Entry = {...entry,at:9,stage:'first'}
  const status: SyncStatus[] = []
  cacheReviews(owner,[entry,other])
  db.transaction.mockImplementation((_,run) => run({get: async () => snapshot([success]), update:db.update}))
  stop = watchReviews(owner,read,s => status.push(s))
  await vi.waitFor(() => expect(db.listen).toHaveBeenCalledOnce())
  db.listen.mock.calls[0][2](snapshot([entry]))
  await vi.waitFor(() => expect(status.at(-1)).toBe('synced'))
  expect(read()).toEqual([other,success])
  expect(db.update).toHaveBeenCalledOnce()
  const [,path,raw] = db.update.mock.calls[0]
  expect(path).toMatchObject({field:'picbookReviewV2', key:child})
  expect(JSON.parse(raw)).toEqual([other,success])
})

it('keeps a disconnected page local and refuses an old callback after switching accounts', async () => {
  sessionStorage.setItem('malbit:child:demo',child)
  const status: SyncStatus[] = []
  vi.stubGlobal('navigator',{onLine:false})
  stop = watchReviews(owner,read,s => status.push(s))
  cacheReviews(owner,[entry])
  window.dispatchEvent(new CustomEvent(reviewChange,{detail:owner}))
  expect(status.at(-1)).toBe('offline')
  expect(db.transaction).not.toHaveBeenCalled()
  vi.stubGlobal('navigator',{onLine:true})
  window.dispatchEvent(new Event('online'))
  await vi.waitFor(() => expect(db.listen).toHaveBeenCalledOnce())
  db.user.uid = 'someone-else'
  db.listen.mock.calls[0][2](snapshot([{...entry,at:10,stage:'kept'}]))
  expect(read()).toEqual([entry])
  expect(db.transaction).not.toHaveBeenCalled()
})

it.each(['guest','local:demo'])('does not attach %s to an online account', async reader => {
  const notify = vi.fn()
  stop = watchReviews(reader,() => [entry],notify)
  await Promise.resolve()
  expect(notify).toHaveBeenCalledWith('local')
  expect(db.listen).not.toHaveBeenCalled()
  expect(db.transaction).not.toHaveBeenCalled()
})
