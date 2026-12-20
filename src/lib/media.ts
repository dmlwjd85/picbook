const LARGE_FILMS = new Set(['Bichum-111s-1080p.mp4', 'Bichum-Picturebook-74s-1080p.mp4'])

export function mediaOrigin(raw = import.meta.env.VITE_MEDIA_ORIGIN as string | undefined) {
  const value = raw?.trim().replace(/\/$/, '') ?? ''
  return /^https:\/\//.test(value) ? value : ''
}

/** 25MB를 넘는 1080p 원본만 R2로 돌리고, 설정이 없으면 기존 /picbook/films/ 경로를 쓴다. */
export function filmAssetUrl(
  filename: string,
  version: string,
  base = import.meta.env.BASE_URL,
  origin = mediaOrigin(),
) {
  const local = `${base}films/${filename}?v=${version}`
  if (!origin || !LARGE_FILMS.has(filename)) return local
  return `${origin}/films/${filename}?v=${version}`
}

export function isLargeHostingFilm(filename: string) {
  return LARGE_FILMS.has(filename)
}
