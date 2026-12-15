import { afterEach, expect, it, vi } from 'vitest'
import { discover, mergeFinds, rareReadings, readCollection, type Discovery } from '../discoveries'
import { palette } from '../../malbitFeed'

const gold: Discovery = { key: '구句', ch: '구', meaning: '글귀', word: '고구려', at: 123, grade: 10 }
const silver: Discovery = { key: '성城', ch: '성', meaning: '보루', word: '위례성', at: 456, grade: 9 }
afterEach(() => vi.unstubAllGlobals())

it('counts only silver and gold in the correctly entered prefix, or all rare parts of an opened term', () => {
  const terms = [{ at: 2, word: '위례성', definition: '', parts: [
    { key: '위慰', ch: '위', meaning: '위로할', color: palette[7], links: [] },
    null,
    { key: silver.key, ch: silver.ch, meaning: silver.meaning, color: palette[8], links: [] },
  ] }]
  expect(rareReadings(terms, 4)).toEqual([])
  expect(rareReadings(terms, 5)).toMatchObject([{ key: silver.key, grade: 9 }])
  expect(rareReadings(terms)).toHaveLength(1)
})

it('keeps the first word and date across grade changes and separates same-sound meanings', () => {
  const other = { ...gold, key: '구舊', word: '구석기', meaning: '옛' }
  const result = mergeFinds({ [gold.key]: gold }, [
    { ...gold, grade: 9, word: '후고구려', at: 789 }, other, other,
  ])
  expect(result.fresh).toEqual([other])
  expect(result.merged[gold.key]).toEqual(gold)
})

it('separates readers and guests, handles duplicate IME events and reloads saved finds', async () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k),
    setItem: (k: string, v: string) => store.set(k, v),
  })
  const uid = 'local:hana'
  expect(await Promise.all([discover(uid, [gold]), discover(uid, [gold])])).toEqual([[gold], []])
  expect(readCollection('guest')).toEqual({})
  expect(await discover('local:duri', [gold, silver])).toEqual([gold, silver])
  vi.resetModules()
  const reloaded = await import('../discoveries')
  expect(reloaded.readCollection(uid)).toEqual({ [gold.key]: gold })
  expect(await reloaded.discover(uid, [gold])).toEqual([])
})
