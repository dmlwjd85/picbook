import { useVisualDictionaryStore } from '../state/visualDictionaryStore'
import type { VisualDictionaryEntry } from '../types/visualDictionary'

/** storyId·bookId → 시각 사전 (커스텀 픽쳐북은 편집기 store) */
export function resolveVisualDictionaryEntries(
  storyId: string | undefined,
  bookId: string | undefined,
): VisualDictionaryEntry[] {
  const sid = storyId?.trim() || bookId?.trim()
  if (!sid) return []

  const editorStoryId = useVisualDictionaryStore.getState().storyId
  const editorEntries = useVisualDictionaryStore.getState().entries
  if (editorStoryId === sid && editorEntries.length > 0) {
    return editorEntries
  }

  return []
}

export function storyHasChunkDictionary(storyId: string | undefined, bookId: string | undefined): boolean {
  return resolveVisualDictionaryEntries(storyId, bookId).length > 0
}
