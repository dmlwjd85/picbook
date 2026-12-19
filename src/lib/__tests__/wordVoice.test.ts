// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { completedWord, createWordVoice } from '../wordVoice'
import { pages } from '../../data/lakeTrial'
import { PICBOOK_CATALOG } from '../../data/picbookCatalog'

afterEach(() => { vi.unstubAllGlobals() })

it('only reads newly completed words, without punctuation, including the final word', () => {
  const line = '배가, 배가 떠요!'
  expect(completedWord(line, 0, 1)).toBeUndefined()
  expect(completedWord(line, 1, 2)).toBe('배가')
  expect(completedWord(line, 2, 4)).toBeUndefined()
  expect(completedWord(line, 4, 6)).toBe('배가')
  expect(completedWord(line, 6, 5)).toBeUndefined()
  expect(completedWord(line, 0, line.length)).toBe('떠요')
})

it('has ordered audio cues for every word, sentence and closing line in the published and trial sentences', () => {
  const indexes = import.meta.glob<Record<string, [number, number, number[]?]>>('../../assets/readings/*.json', { eager: true, import: 'default' })
  const files = import.meta.glob('../../assets/readings/*.mp3')
  const packs = PICBOOK_CATALOG.filter(b => !b.comingSoon).map(b => b.loadPack())
  for (const { id, sentences } of [...packs, { id: 'lake-trial', sentences: pages }]) {
    const base = '../../assets/readings/' + id
    expect(files[base + '.mp3'], id).toBeDefined()
    const cues = indexes[base + '.json']
    for (const sentence of sentences) {
      const { text } = sentence
      const [, length, starts] = cues[text]
      expect(starts, id + ' ' + text).toHaveLength(text.trim().split(/\s+/u).length)
      expect(starts?.[0]).toBe(0)
      expect(starts?.every((ms, i) => ms < length && (!i || ms > starts[i - 1]))).toBe(true)
      if ('closingLine' in sentence && typeof sentence.closingLine === 'string' && sentence.closingLine.trim()) {
        expect(cues[sentence.closingLine.trim()]?.[1], id + ' closing').toBeGreaterThan(0)
      }
      for (const word of text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []) {
        expect(cues[word]?.[1], id + ' ' + word).toBeGreaterThan(0)
      }
    }
    let end = 0
    for (const [start, duration] of Object.values(cues)) {
      expect(Math.abs(start - end)).toBeLessThanOrEqual(1)
      end = start + duration
    }
  }
})

it('queues quick words once and stops on reset, including late downloads', async () => {
  const sources: { onended: (() => void) | null; stop: () => void }[] = []
  const play = vi.fn()
  const fail = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(1))))
  vi.stubGlobal('AudioContext', class {
    state = 'running'
    decodeAudioData = async () => ({})
    close = async () => {}
    createBufferSource() {
      const source = { start: play, connect: vi.fn(), onended: null, stop: vi.fn() }
      sources.push(source)
      return source
    }
  })
  const voice = createWordVoice('lake-trial', fail)
  voice.read('수상에')
  voice.stop()
  voice.read('수중에')
  voice.read('물고기가')
  voice.read('살아요')
  voice.narrate(pages[1].text)
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(1))
  expect(play.mock.calls[0][1]).toBeGreaterThan(0)
  sources[0].onended?.()
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(2))
  sources[1].onended?.()
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(3))
  sources[2].onended?.()
  await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(4))
  const cues = (await import('../../assets/readings/lake-trial.json')).default
  expect(play.mock.calls.map(c => c[1])).toEqual([
    cues.수중에[0], cues.물고기가[0], cues.살아요[0], cues['수중에 물고기가 살아요'][0],
  ].map(ms => Number(ms) / 1000))
  voice.dispose()
  expect(sources[3].stop).toHaveBeenCalledOnce()
  expect(sources[3].onended).toBeNull()
  expect(fail).not.toHaveBeenCalled()
})
