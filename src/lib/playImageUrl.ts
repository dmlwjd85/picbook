const proverbDir = `${import.meta.env.BASE_URL}demo/proverbs/`

/** 편집·저장 키는 그대로 두고, 기본 속담의 번호가 붙은 여섯 장만 새 삽화로 연결한다. */
export function playImageUrl(url: string, production = import.meta.env.PROD): string {
  if (!url.startsWith(proverbDir + 'proverbs-')) return url
  const file = url.slice(proverbDir.length)
  if (/^proverbs-[a-z0-9-]+-0[1-6]\.png([?#]|$)/.test(file)) {
    return proverbDir + 'v44/' + file.replace('.png', '.webp')
  }
  return production ? url.replace(/\.png(?=[?#]|$)/, '.webp') : url
}
