// The web installer and Android PreviewFeed read the same public release marker.
// Keep a known signed APK usable if GitHub metadata is temporarily unavailable.
const repo = 'dmlwjd85/wordverse'
const raw = 'https://raw.githubusercontent.com/' + repo
export const releaseMarker = raw + '/catchhunter-preview/latest.properties'

function build(version: string, bytes: number, release = false) {
  const tag = 'catchhunter-v' + version
  const files = release ? 'https://github.com/' + repo + '/releases/download' : raw
  return {
    url: `${files}/${tag}/CatchHunter-${version}.apk`,
    notes: `https://github.com/${repo}/releases/tag/${tag}`,
    version, size: (bytes / 1000000).toFixed(1) + ' MB',
  }
}
export const firstBuild = build('0.3.0', 45342237)

export function readBuild(text: string) {
  if (text.length > 4096) return firstBuild
  const p = new URLSearchParams()
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([a-zA-Z0-9]+)=(.+)$/.exec(line)
    if (match) p.set(match[1], match[2])
  }
  const version = p.get('versionName') || ''
  const code = Number(p.get('versionCode'))
  const bytes = Number(p.get('bytes'))
  const asset = p.get('asset')
  if (p.get('applicationId') !== 'net.bichum.lens.preview' ||
      !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version) ||
      !Number.isSafeInteger(code) || code <= 3 ||
      !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > 100 * 1024 * 1024 ||
      !/^[0-9a-f]{64}$/.test(p.get('sha256') || '') ||
      (asset !== 'raw' && asset !== 'release')) return firstBuild
  return build(version, bytes, asset === 'release')
}
