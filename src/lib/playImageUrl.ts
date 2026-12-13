const proverbDir = `${import.meta.env.BASE_URL}demo/proverbs/proverbs-`

/** 저장한 장면 키와 편집 경로는 PNG로 유지하고, 화면에 표시할 때만 배포용 WebP를 쓴다. */
export function playImageUrl(url: string, production = import.meta.env.PROD): string {
  if (!production || !url.startsWith(proverbDir)) return url
  return url.replace(/\.png(?=[?#]|$)/, '.webp')
}
