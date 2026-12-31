// 비춤 픽쳐북, 비춤 어휘, 앱 모음 페이지를 한 Firebase Hosting 산출물(dist-store)로 모은다.
// /lens/, /hunter/ 는 만들지 않는다. VITE_MEDIA_ORIGIN이 있으면 25MB 초과 1080p 원본은 올리지 않는다.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { senses, cases } from '../src/lab/notes.js'
import { publishDiscovery } from './discovery.mjs'
import { attachScreens } from './screens.mjs'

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

// Public client build only. Its service worker is restricted to /catchhunter/.
// Keep the Android project, upload keys and member data outside hosting.
const game = new URL('hosting/catchhunter/', root)
await mustDir(game,'catchhunter')
await cp(game,new URL('catchhunter/',out),{recursive:true})

// 비춤 수학은 독립된 정적 수업이다. 회원 기록과 서비스 워커를 공유하지 않는다.
const numberSrc = new URL('hosting/number/', root)
await mustDir(numberSrc, 'number')
await cp(numberSrc, new URL('number/', out), { recursive: true })

// Diary shares the existing Firebase auth bundle but keeps its install scope separate.
const diary = new URL('diary/', out)
await cp(new URL('hosting/diary/', root), diary, { recursive: true })
await cp(new URL('diary.html', picbookDist), new URL('index.html', diary))
await rm(new URL('picbook/diary.html', out))

// 다이어리를 인터넷 없이도 열 수 있게, 화면 파일의 목록과 내용 지문을 서비스 워커에 넣는다.
// 화면(index.html)이 부르는 코드와 스타일에는 판 번호를 붙여 서로 다른 판이 섞이지 않게 한다.
async function offlineDiary() {
  const digest = (data) => createHash('sha256').update(data).digest('base64')
  const fill = (text, from, to) => {
    if (text.split(from).length !== 2) throw new Error('다이어리 화면에서 바꿀 곳을 찾지 못했습니다: ' + from)
    return text.replace(from, () => to)
  }
  const art = (await readdir(new URL('art/', diary))).filter((name) => !name.endsWith('.txt')).sort()
  const code = (await readdir(diary)).filter((name) => /\.(js|css)$/.test(name) && name !== 'sw.js').sort()
  const modules = JSON.parse(await readFile(new URL('diary-files.json', picbookDist), 'utf8'))
  await rm(new URL('picbook/diary-files.json', out))
  if (!modules.length) throw new Error('다이어리 시작 코드 목록이 비어 있습니다.')

  const hashes = async (names, base, at) =>
    Promise.all(names.map(async (name) => [at + name, 'sha256-' + digest(await readFile(new URL(name, base)))]))
  let page = await readFile(new URL('index.html', diary), 'utf8')
  const worker = await readFile(new URL('sw.js', diary), 'utf8')
  const scripts = await hashes(modules, picbookDist, '/picbook/')
  const own = await hashes(code, diary, '/diary/')
  const pictures = await hashes(art, new URL('art/', diary), '/diary/art/')
  const version = createHash('sha256')
    .update(JSON.stringify([page, worker, scripts, own, pictures]))
    .digest('hex')
    .slice(0, 12)

  page = fill(page, '<html lang="ko">', `<html lang="ko" data-build="${version}">`)
  for (const name of code.filter((v) => v.endsWith('.css')))
    page = fill(page, `href="/diary/${name}"`, `href="/diary/${name}?v=${version}"`)
  await writeFile(new URL('index.html', diary), page)
  // Without the fonts and code nothing can be written. Pictures may follow later.
  const font = ([url]) => url.endsWith('.woff')
  const build = {
    version,
    core: Object.fromEntries([
      ...scripts,
      ...own.map(([url, hash]) => [url + '?v=' + version, hash]),
      ...pictures.filter(font),
    ]),
    art: Object.fromEntries(pictures.filter((v) => !font(v))),
  }
  await writeFile(
    new URL('sw.js', diary),
    fill(worker, 'const build = null', 'const build = ' + JSON.stringify(build)),
  )
}

const appsSrc = new URL('hosting/apps/', root)
await mustDir(appsSrc, 'apps')
await cp(appsSrc, new URL('apps/', out), { recursive: true })

// ads.txt는 Hosting 루트 정적 파일로 둔다. Vite public/ 에 두면 /picbook/ads.txt 가 된다.
const adsTxtSrc = new URL('hosting/ads.txt', root)
if (!existsSync(adsTxtSrc)) throw new Error('hosting/ads.txt 가 없습니다.')
await cp(adsTxtSrc, new URL('ads.txt', out))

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

// Keep the example order and spelling consistent with the approved ten-colour dictionary.
const { entries } = JSON.parse(await readFile(new URL('src/data/malbitApproved.json', root), 'utf8'))
if (senses.length !== 10) throw new Error('비춤 십색 예시가 10개 필요합니다.')
function checkExample(word, origin) {
  if (word.length !== origin.length || [...word].some((ch, i) => !entries[ch + origin[i]]))
    throw new Error('사전에서 예문을 확인하세요. ' + word + ' ' + origin)
}
senses.forEach(([meaning, key, word, origin], i) => {
  if (entries['수' + key]?.grade !== i + 1 || entries['수' + key]?.hun !== meaning || origin[word.indexOf('수')] !== key)
    throw new Error('십색 순서와 뜻을 확인하세요. ' + meaning + ' 수')
  checkExample(word, origin)
})
for (const scene of cases) for (const root of scene.root) checkExample(scene.word, root)

// Vite emits absolute /picbook/assets/ URLs. The lab is the public front door,
// while /picbook/together/ keeps installed apps and existing account links working.
await cp(new URL('lab.html', picbookDist), new URL('index.html', out))
await mkdir(new URL('explore/', out))
await cp(new URL('explore.html', picbookDist), new URL('explore/index.html', out))
await rm(new URL('picbook/explore.html',out))
await mkdir(new URL('playground/', out))
await cp(new URL('playground.html', picbookDist), new URL('playground/index.html', out))
await mkdir(new URL('stories/read-but-not-understand/', out), { recursive: true })
await cp(new URL('stories.html', picbookDist), new URL('stories/index.html', out))
await cp(new URL('stories.html', picbookDist), new URL('stories/read-but-not-understand/index.html', out))
const storyAssets = new URL('lab/bichum-story/', picbookDist)
await mustDir(storyAssets, 'lab/bichum-story')
await mkdir(new URL('lab/', out))
await cp(storyAssets, new URL('lab/bichum-story/', out), { recursive: true })
await mkdir(new URL('tools/', out))
await cp(new URL('tools.html', picbookDist), new URL('tools/index.html', out))
await publishDiscovery(out)
await attachScreens(out)
// 화면 파일이 모두 정해진 다음에 판 번호를 매긴다.
await offlineDiary()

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
    <p><a href="/">비춤 연구소</a></p>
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
  ...(await listMissing(new URL('number/', out), [
    'index.html', 'jua.woff', 'touch.css', 'touch.js', 'balance.js',
    'language-data.js', 'language.js', 'language.css', 'first-light.js', 'first-light.css', 'classroom.js', 'classroom.css', 'discovery.js', 'discovery.css', 'scenes/03-1.webp', 'scenes/31-1.webp', 'scenes/40-6.webp',
  ])).map((name) => 'number/' + name),
  ...(await listMissing(new URL('catchhunter/',out),[
    'index.html','rhythm.html','sw.js','manifest.webmanifest','browser.js','join.png',
    'passport.js','academy.js','album-sync.js','ocr/worker.min.js','ocr/kor.traineddata.gz',
    'ocr/lens-worker.js','ocr/ort.wasm.gz','ocr/find.onnx.gz','ocr/read.onnx.gz','ocr/letters.json.gz',
  ])).map(name => 'catchhunter/' + name),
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
  ...(await listMissing(diary, ['index.html', 'sw.js', 'app.js', 'emoji.js', 'pen.js', 'notebook.js', 'subject.js', 'fund.js', 'sand.js'])).map((name) => 'diary/' + name),
  ...(await listMissing(new URL('apps/', out), [
    'index.html',
    'apps.css',
    'og.webp',
    'icons/chimera-defense.webp',
    'icons/dongne.webp',
    'icons/boardgameworld.webp',
    'icons/starlight-wardrobe.webp',
  ])).map((name) => 'apps/' + name),
  ...(await listMissing(out, [
    'index.html',
    'ads.txt',
    'playground/index.html',
    'tools/index.html',
    'explore/index.html',
    'explore/fox/qr.svg',
    'stories/index.html',
    'stories/read-but-not-understand/index.html',
    'lab/bichum-story/illus_01_classroom_pause.jpg',
    'lab/bichum-story/illus_02_dictionary_maze.jpg',
    'lab/bichum-story/illus_03_water_connected.jpg',
    'lab/bichum-story/illus_04_prism_ten_lights.jpg',
    'lab/bichum-story/illus_05_rainbow_to_gold.jpg',
    'lab/bichum-story/illus_06_reading_journey.jpg',
    'lab/bichum-story/cap_01_reservoir_engine.png',
    'lab/bichum-story/cap_02_ten_colors_su.png',
    'lab/bichum-story/cap_03_bichum_home.png',
  ])),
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
  '통합 호스팅 산출물 준비: dist-store (picbook + wordverse + number + apps)' +
    (origin ? `, 대용량 영상은 ${origin} 사용` : ', 대용량 영상은 로컬 경로 유지') +
    `, films ${films.length}개`,
)
void root
