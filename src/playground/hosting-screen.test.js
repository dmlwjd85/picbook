import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, it } from 'vitest'
import { attachScreens } from '../../scripts/screens.mjs'

it('연구소와 새 콘텐츠에 한 번만 전체화면을 붙이고 캐치헌터의 기존 앱 캐시를 갱신한다', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bichum-screen-'))
  const pages = ['index.html', 'playground/index.html', 'wordverse/index.html',
    'picbook/engine/index.html', '새 수업/index.html', 'catchhunter/rhythm.html']
  try {
    for (const path of pages) {
      await mkdir(join(dir, path, '..'), { recursive: true })
      await writeFile(join(dir, path), '<html><head></head><body>수업</body></html>')
    }
    const worker = join(dir, 'catchhunter/sw.js')
    await writeFile(worker, 'const VERSION="abc123", FILES=[]')
    for (let i = 0; i < 2; ++i) await attachScreens(pathToFileURL(dir + '/'))
    for (const path of pages) {
      const text = await readFile(join(dir, path), 'utf8')
      expect(text.split('<style data-bichum-screen>')).toHaveLength(2)
      expect(text).toContain('window === window.top')
      expect(text).toContain('<body>수업</body>')
    }
    expect(await readFile(worker, 'utf8')).toMatch(/^const VERSION="abc123-screen-[0-9a-f]{12}", FILES=\[\]$/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
