import { CHUNK_LAYER_PREFIX } from './buildChunkVisualLayers'
import type { LayerState } from '../types/pack'

/** 팩/타임라인 레이어 + 의미 청크 레이어 병합 */
export function mergePlayLayers(
  baseLayers: LayerState[],
  chunkLayers: LayerState[],
): LayerState[] {
  if (chunkLayers.length === 0) return baseLayers

  const filteredBase = baseLayers.filter((layer) => layer.visible && layer.imageUrl)
  return [...filteredBase, ...chunkLayers].sort((a, b) => a.zIndex - b.zIndex)
}

export function isChunkLayerId(id: string): boolean {
  return id.startsWith(CHUNK_LAYER_PREFIX)
}
