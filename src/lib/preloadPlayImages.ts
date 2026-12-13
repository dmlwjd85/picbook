import { collectPlayImageUrls } from './collectPlayImageUrls'
import type { ReadingPack } from '../types/pack'

// 체험판과 전체판은 같은 책 ID를 쓴다. 재생 중인 팩마다 성공한 주소와 진행 중인 요청을 공유한다.
type ImageCache = Map<string, Promise<void>>
const caches = new WeakMap<ReadingPack, ImageCache>()

function preloadOne(url: string, cache: ImageCache): Promise<void> {
  const existing = cache.get(url)
  if (existing) return existing
  const job = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve()
    img.onerror = () => {
      cache.delete(url)
      resolve()
    }
    img.src = url
  })
  cache.set(url, job)
  return job
}

/** 문장을 이동하거나 닫으면 남은 요청을 시작하지 않는다. */
export function preloadPlayImages(pack: ReadingPack, bookId: string, index: number): () => void {
  const urls = collectPlayImageUrls(pack, bookId, index)
  const cache = caches.get(pack) ?? new Map<string, Promise<void>>()
  caches.set(pack, cache)
  let cancelled = false
  const run = async () => {
    const batch = 4
    for (let i = 0; !cancelled && i < urls.length; i += batch) {
      await Promise.all(urls.slice(i, i + batch).map((url) => preloadOne(url, cache)))
    }
  }
  void run()
  return () => {
    cancelled = true
  }
}
