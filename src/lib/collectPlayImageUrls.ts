import { playImageUrl } from './playImageUrl'
import { extractPanelUrlsFromSentence } from './extractPanelUrls'
import { resolveVisualDictionaryEntries } from './visualDictionaryRegistry'
import { resolveVisualImageUrl } from './visualDictionaryPaths'
import type { ReadingPack } from '../types/pack'

/** 현재 문장과 다음 문장 재생에 쓰일 이미지 URL 수집(중복 제거) */
export function collectPlayImageUrls(pack: ReadingPack, bookId: string, index: number): string[] {
  const seen = new Set<string>()
  const urls: string[] = []

  const add = (url: string | null | undefined) => {
    const u = playImageUrl(url?.trim() ?? '')
    if (!u || seen.has(u)) return
    seen.add(u)
    urls.push(u)
  }

  for (const sentence of pack.sentences.slice(index, index + 2)) {
    for (const u of extractPanelUrlsFromSentence(sentence)) add(u)
    for (const layer of sentence.layers) add(layer.imageUrl)
  }

  const entries = resolveVisualDictionaryEntries(pack.visualDictionaryStoryId, bookId)
  for (const entry of entries) {
    if (entry.status === 'deprecated') continue
    add(resolveVisualImageUrl(entry))
  }

  return urls
}
