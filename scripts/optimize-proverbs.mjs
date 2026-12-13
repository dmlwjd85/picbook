// v44 원본은 WebP로 제공한다. 기존 경로를 사용하는 앱과 저장한 편집본도 같은 삽화를 보여 준다.
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import sharp from 'sharp'

const originals = fileURLToPath(new URL('../public/demo/proverbs/', import.meta.url))
const dir = fileURLToPath(new URL('../dist/demo/proverbs/', import.meta.url))
const files = (await readdir(dir)).filter((name) => /^proverbs-[a-z0-9-]+\.png$/.test(name))
if (!files.length) throw new Error('속담 이미지가 없습니다.')

let bytes = 0
async function convert(name) {
  const webp = name.replace(/\.png$/, '.webp')
  const isPanel = /-0[1-6]\.png$/.test(name)
  const source = isPanel
    ? await readFile(join(originals, 'v44', webp))
    : await sharp(join(originals, name))
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer()
  if (isPanel) bytes += source.length
  await writeFile(join(dir, webp), source)
  await sharp(source)
    .resize({ width: 480, withoutEnlargement: true })
    .png({ palette: true, effort: 2 })
    .toFile(join(dir, name))
}

for (let i = 0; i < files.length; i += 3) {
  await Promise.all(files.slice(i, i + 3).map(convert))
}
await rm(join(dir, '_src'), { recursive: true, force: true })
console.log(`속담 본문 WebP ${(bytes / 1e6).toFixed(1)} MB · 이전 주소 호환본 생성 완료`)
