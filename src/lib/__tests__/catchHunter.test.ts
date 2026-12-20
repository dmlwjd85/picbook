import { describe, expect, it } from 'vitest'
import { firstBuild, readBuild } from '../catchHunter'

const marker = `applicationId=net.bichum.lens.preview
versionCode=4
versionName=0.4.0
bytes=43300111
asset=raw
sha256=${'a'.repeat(64)}`

describe('캐치헌터 설치 파일', () => {
  it('uses versioned public assets from the Android update channel', () => {
    expect(readBuild(marker).url).toBe('https://raw.githubusercontent.com/dmlwjd85/wordverse/catchhunter-v0.4.0/CatchHunter-0.4.0.apk')
    expect(readBuild(marker.replace('raw', 'release')).url).toBe('https://github.com/dmlwjd85/wordverse/releases/download/catchhunter-v0.4.0/CatchHunter-0.4.0.apk')
    expect(readBuild(marker).size).toBe('43.3 MB')
  })
  it('falls back to the bundled build for stale, untrusted or incomplete markers', () => {
    for (const input of ['', marker.replace('0.4.0','../other'), marker.replace('raw','third-party'),
      marker.replace('Code=4','Code=2'), marker.replace('.preview',''), marker.slice(0,-1),
      marker.replace('43300111','203000000'), marker + ' '.repeat(4096)]) {
      expect(readBuild(input)).toEqual(firstBuild)
    }
  })
})
