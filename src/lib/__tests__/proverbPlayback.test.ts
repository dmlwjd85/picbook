// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createElementaryProverbsPack } from '../../data/elementaryProverbsPack'
import { computeLayerSnapshot } from '../cueEngine'
import { collectPlayImageUrls } from '../collectPlayImageUrls'
import { playImageUrl } from '../playImageUrl'
import { preloadPlayImages } from '../preloadPlayImages'

const pack = createElementaryProverbsPack()

describe('초등 필수 속담', () => {
  it('30편 모두 입력 순서대로 1번부터 6번까지 한 컷씩 보여 준다', () => {
    expect(pack.sentences).toHaveLength(30)
    for (const sentence of pack.sentences) {
      const seen: string[] = []
      for (let i = 0; i <= sentence.text.length; i++) {
        const frame = computeLayerSnapshot(sentence, i)[0].imageUrl!
        if (seen.at(-1) !== frame) seen.push(frame)
      }
      const expected = ['01', '02', '03', '04', '05', '06'].map((n) =>
        seen[0].replace(/01\.png$/, n + '.png'),
      )
      expect(seen, sentence.text).toEqual(expected)
    }
  })

  it('입력 중 모든 기본 속담 장면의 크기와 중심이 고정된다', () => {
    for (const sentence of pack.sentences) {
      for (let i = 0; i <= sentence.text.length; i++) {
        const [layer] = computeLayerSnapshot(sentence, i)
        expect(layer, sentence.text).toMatchObject({
          x: 0, y: 0, width: 100, fillHeight: true, scale: 1, panX: 0, panY: 0,
        })
      }
    }
  })

  it('현재 문장과 다음 문장만 준비하며 임의 이동과 마지막 문장도 처리한다', () => {
    const first = collectPlayImageUrls(pack, pack.id, 0)
    expect(first).toHaveLength(12)
    expect(first.every((url) => /kind-words|drizzle/.test(url))).toBe(true)
    expect(collectPlayImageUrls(pack, pack.id, 8)).toHaveLength(12)
    expect(collectPlayImageUrls(pack, pack.id, 29)).toHaveLength(6)
    const trial = { ...pack, sentences: pack.sentences.slice(0, 2) }
    expect(collectPlayImageUrls(trial, pack.id, 1)).toHaveLength(6)
  })

  it('기본 180컷이 개발·배포 화면에서 같은 새 삽화로 연결된다', () => {
    const all = new Set(pack.sentences.flatMap((_, i) => collectPlayImageUrls(pack, pack.id, i)))
    expect(all.size).toBe(180)
    expect([...all].every((url) => url.includes('/proverbs/v44/') && url.endsWith('.webp'))).toBe(true)
  })

  it('이전 편집 경로만 새 삽화로 변환하고 외부 업로드 경로는 유지한다', () => {
    const path = import.meta.env.BASE_URL + 'demo/proverbs/proverbs-cat-bell-01.png?v=1'
    const next = import.meta.env.BASE_URL + 'demo/proverbs/v44/proverbs-cat-bell-01.webp?v=1'
    expect(playImageUrl(path, true)).toBe(next)
    expect(playImageUrl(path, false)).toBe(next)
    expect(playImageUrl(next, true)).toBe(next)
    const remote = 'https://example.org' + path
    expect(playImageUrl(remote, true)).toBe(remote)
  })
})

describe('그림 미리 받기', () => {
  it('취소하면 다음 묶음을 받지 않고, 문장 이동 시 이미 받은 그림은 재사용한다', async () => {
    const requested: string[] = []
    class FakeImage {
      onload?: () => void
      set src(url: string) {
        requested.push(url)
        queueMicrotask(() => this.onload?.())
      }
    }
    vi.stubGlobal('Image', FakeImage)
    try {
      const stop = preloadPlayImages(pack, pack.id, 0)
      stop()
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(requested).toHaveLength(4)
      preloadPlayImages(pack, pack.id, 0)
      await vi.waitFor(() => expect(requested).toHaveLength(12))
      preloadPlayImages(pack, pack.id, 1)
      await vi.waitFor(() => expect(requested).toHaveLength(18))
      expect(new Set(requested).size).toBe(18)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
