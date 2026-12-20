// 비춤 픽쳐북과 비춤 어휘를 한 Firebase Hosting 산출물(dist-store)로 모은다.
// /lens/, /hunter/ 는 만들지 않는다. VITE_MEDIA_ORIGIN이 있으면 25MB 초과 1080p 원본은 올리지 않는다.
import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = new URL('../', import.meta.url)
const out = new URL('../dist-store/', import.meta.url)
const picbookDist = new URL('../dist/', import.meta.url)

function wordverseDistUrl() {
  const candidates = [
    process.env.WORDVERSE_DIST,
    '.wordverse/dist',
    '../wordverse/dist',
    '/tmp/wordverse/dist',
  ].filter(Boolean)
  for (const candidate of candidates) {
    const abs = resolve(process.cwd(), candidate)
    if (existsSync(abs)) return pathToFileURL(abs + '/')
  }
  return null
}

const LARGE_FILMS = ['Bichum-111s-1080p.mp4', 'Bichum-Picturebook-74s-1080p.mp4']

function mediaOrigin() {
  const value = (process.env.VITE_MEDIA_ORIGIN ?? '').trim().replace(/\/$/, '')
  return /^https:\/\//.test(value) ? value : ''
}

async function mustDir(url, label) {
  try {
    const info = await stat(url)
    if (!info.isDirectory()) throw new Error()
  } catch {
    throw new Error(label + ' 빌드 폴더가 없습니다: ' + url.pathname)
  }
}

const wordverseDist = wordverseDistUrl()
await mustDir(picbookDist, 'picbook')
if (!wordverseDist) throw new Error('wordverse 빌드 폴더를 찾지 못했습니다. WORDVERSE_DIST를 지정하세요.')
await mustDir(wordverseDist, 'wordverse')

await rm(out, { recursive: true, force: true })
await mkdir(out)
await cp(picbookDist, new URL('picbook/', out), { recursive: true })
await cp(wordverseDist, new URL('wordverse/', out), { recursive: true })

for (const hidden of ['lens', 'hunter']) {
  await rm(new URL(hidden, out), { recursive: true, force: true })
  await rm(new URL('picbook/' + hidden, out), { recursive: true, force: true })
  await rm(new URL('wordverse/' + hidden, out), { recursive: true, force: true })
}

const origin = mediaOrigin()
if (origin) {
  for (const name of LARGE_FILMS) {
    await rm(new URL('picbook/films/' + name, out), { force: true })
  }
}

await writeFile(
  new URL('index.html', out),
  `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>비춤 어휘 · 비춤 픽쳐북 · 캐치헌터</title>
    <link rel="canonical" href="https://bichum.net/" />
    <link rel="manifest" href="/picbook/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/picbook/apple-touch-icon.png" />
    <meta http-equiv="refresh" content="0;url=/picbook/together/" />
    <script>
      location.replace('/picbook/together/' + location.search + location.hash)
    </script>
  </head>
  <body>
    <p><a href="/picbook/together/">비춤 통합 홈으로 이동</a></p>
  </body>
</html>
`,
)

await writeFile(
  new URL('404.html', out),
  `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <title>페이지를 찾을 수 없습니다 · 비춤</title>
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <p>요청한 페이지를 찾을 수 없습니다.</p>
    <p><a href="/picbook/together/">비춤 통합 홈</a></p>
  </body>
</html>
`,
)

async function listMissing(dir, names) {
  const missing = []
  for (const name of names) {
    if (!existsSync(new URL(name, dir))) missing.push(name)
  }
  return missing
}

const missing = [
  ...(await listMissing(new URL('picbook/', out), [
    'index.html',
    'release.json',
    'sw.js',
    'manifest.webmanifest',
    'together/index.html',
    'migrate/index.html',
  ])).map((name) => 'picbook/' + name),
  ...(await listMissing(wordverseDist, ['index.html'])).map((name) => 'wordverse-src/' + name),
  ...(await listMissing(new URL('wordverse/', out), ['index.html'])).map((name) => 'wordverse/' + name),
]
if (missing.length) throw new Error('호스팅 산출물에 필요한 파일이 없습니다: ' + missing.join(', '))

for (const name of ['release.json', 'sw.js']) {
  if (!existsSync(new URL('wordverse/' + name, out)))
    console.warn('경고: wordverse/' + name + ' 이 없습니다. 해당 저장소 빌드 결과를 확인하세요.')
}

if (origin) {
  const leftover = LARGE_FILMS.filter((name) => existsSync(new URL('picbook/films/' + name, out)))
  if (leftover.length) throw new Error('R2로 옮긴 대용량 영상이 호스팅 산출물에 남아 있습니다: ' + leftover.join(', '))
}

for (const hidden of ['lens', 'hunter', 'picbook/lens', 'picbook/hunter', 'wordverse/lens', 'wordverse/hunter']) {
  if (existsSync(new URL(hidden, out))) throw new Error('공개하면 안 되는 경로가 있습니다: ' + hidden)
}

const films = existsSync(new URL('picbook/films/', out)) ? await readdir(new URL('picbook/films/', out)) : []
console.log(
  '통합 호스팅 산출물 준비: dist-store (picbook + wordverse)' +
    (origin ? `, 대용량 영상은 ${origin} 사용` : ', 대용량 영상은 로컬 경로 유지') +
    `, films ${films.length}개`,
)
void root
