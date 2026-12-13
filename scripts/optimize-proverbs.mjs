// Vite가 복사한 배포본만 변환한다. 편집용 public/ 원본은 그대로 둔다.
import { createHash } from 'node:crypto'
import { readdir, readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import sharp from 'sharp'

const originals = fileURLToPath(new URL('../public/demo/proverbs/', import.meta.url))
const dir = fileURLToPath(new URL('../dist/demo/proverbs/', import.meta.url))
const files = (await readdir(dir)).filter((name) => /^proverbs-[a-z0-9-]+\.png$/.test(name))
if (!files.length) throw new Error('속담 이미지가 없습니다.')

// 이 네 원본에는 인접 컷의 테두리가 들어 있다. 원본이 바뀌면 자동으로 전체 화면을 사용한다.
const panelWindows = {
  'f845897087b056fe': { left: 34, top: 310, width: 708, height: 472 }, // 고양이 5
  'c7ad8763b90677e2': { left: 56, top: 230, width: 1182, height: 788 }, // 고양이 6
  'b5fadce9cc15b306': { left: 796, top: 544, width: 708, height: 472 }, // 까마귀 5
  'dc7ef7636842c439': { left: 48, top: 254, width: 1146, height: 764 }, // 까마귀 6
}

let before = 0
let after = 0
async function convert(name) {
  const png = join(dir, name)
  const source = await readFile(join(originals, name))
  const webp = png.replace(/\.png$/, '.webp')
  const bounds = panelWindows[createHash('sha256').update(source).digest('hex').slice(0, 16)]
  const panel = bounds ? sharp(source).extract(bounds) : sharp(source)
  const result = await panel.clone()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(webp)
  before += source.length
  after += result.size
  // 예전에 저장한 편집본과 구버전 앱의 PNG 경로도 계속 열리도록 한다.
  await panel
    .resize({ width: 480, withoutEnlargement: true })
    .png({ palette: true, effort: 2 })
    .toFile(png)
}

// 이미지 디코딩 메모리를 제한한다.
for (let i = 0; i < files.length; i += 3) {
  await Promise.all(files.slice(i, i + 3).map(convert))
}
await rm(join(dir, '_src'), { recursive: true, force: true })
console.log(`속담 ${files.length}장 · PNG ${(before / 1e6).toFixed(1)} MB → WebP ${(after / 1e6).toFixed(1)} MB`)
