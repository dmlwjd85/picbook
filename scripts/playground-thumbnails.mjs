// Rebuild the committed previews after replacing source art. Preserve the
// original assets used by the full game, the home page and the game board.
import { mkdir, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const out = new URL('../src/playground/previews/', import.meta.url)
await mkdir(new URL('boards/', out), { recursive: true })
const boards = await readdir(new URL('../src/playground/boards/', import.meta.url))
for (const [name, path, width] of [
  ['lake', 'hosting/catchhunter/assets/picturebook/lake.webp', 650],
  ['river', 'src/assets/together/river.webp', 1080],
  ['stargazers', 'src/assets/together/stargazers.webp', 384],
  ...boards.filter(file => file.endsWith('.webp')).map(file =>
    ['boards/' + file.slice(0, -5), 'src/playground/boards/' + file, 456]),
]) {
  const source = new URL('../' + path, import.meta.url)
  await sharp(fileURLToPath(source))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 79, effort: 5 })
    .toFile(fileURLToPath(new URL(name + '.webp', out)))
}
