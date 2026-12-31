import { mkdir, readFile, readdir, writeFile, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'
import { build } from 'esbuild'
import sharp from 'sharp'
import { articles, guide } from './word-guides.mjs'

const base = 'https://bichum.net'
const catalogue = [
  [
    '/',
    '비춤 연구소 | 초등 문해력과 한자어, 열 가지 색으로 읽기',
    '수학의 수는 셈, 수영의 수는 물. 비춤 십색으로 한자어의 뜻을 짐작해 보고 어휘 탐험, 그림책 따라 쓰기, 수학과 놀이터를 만나 보세요.',
    'river',
    'WebSite',
  ],
  [
    '/wordverse/',
    '비춤 어휘 | 문장으로 배우는 초등 한자어 365일',
    '문장에서 뜻을 짐작하고 같은 소리의 다른 뜻을 색으로 구별해요. 매일 새 낱말을 발견하고 나만의 낱말 우주를 키워 보세요.',
    'stargazers',
    'LearningResource',
  ],
  [
    '/picbook/',
    '비춤 픽쳐북 | 그림책으로 배우는 한글 타자 연습',
    '이야기 한 문장씩 한글로 따라 쓰며 장면을 완성해요. 아이와 함께 읽고 쓰는 그림책으로 어휘와 타자를 익혀 보세요.',
    'river',
    'LearningResource',
  ],
  [
    '/number/',
    '비춤 수학 | 빛과 도형으로 익히는 수 개념 60강',
    '그림을 보며 수를 묶고 길이를 비교해요. 아이가 직접 빛과 도형을 움직이며 수학 이야기를 만드는 60강을 만나 보세요.',
    '/number/scenes/03-1.webp',
    'LearningResource',
  ],
  [
    '/playground/',
    '비춤 놀이터 | 한눈 탐정, 에어하키와 어린이 보드게임',
    '틀린 그림과 숨은 그림을 찾는 한눈 탐정부터 체스, 장기, 키메라 디펜스까지. 가족과 친구가 함께 즐길 수 있는 웹 게임을 골라 보세요.',
    'lake',
    'CollectionPage',
  ],
  [
    '/catchhunter/',
    '캐치헌터 | 한자어를 찾아 뜻별을 모으는 비춤 게임',
    '책에서 발견한 한자어를 렌즈로 비추고 뜻을 맞혀요. 모은 뜻별 카드로 도감을 채우고 헌터 자격시험에 도전해 보세요.',
    'lake',
    'VideoGame',
  ],
  [
    '/tools/',
    '비춤 도구모음 | 교실에서 쓰는 수업과 학급 운영 도구',
    '반배정 연습과 학교에서 비춤 쓰기 등 선생님에게 필요한 도구와 이용 방법을 모아 두었어요.',
    'classroom',
    'CollectionPage',
  ],
  [
    '/diary/',
    '쨈 교실 | 선생님을 위한 교무 다이어리와 수업 기록',
    '오늘 수업과 학급 일정을 정리해요. 선생님이 반별 진도와 수업 준비를 한곳에서 살필 수 있는 교무 다이어리예요.',
    'diary',
    'WebPage',
  ],
  [
    '/apps/',
    '비춤 앱 모음 | 쨈 쌤의 스마트 문방구',
    '키메라 디펜스, 동네방네, 보드게임월드와 별빛 옷장을 살펴보고 기기에 맞는 설치 방법을 확인해 보세요.',
    '/apps/og.webp',
    'CollectionPage',
  ],
  [
    '/explore/',
    '3분 문해력 탐험 | 나의 수호동물은? · 비춤 연구소',
    '문장 속 단서 여섯 개를 찾아 나의 수호동물 카드를 열어 보세요. 회원가입 없이 즐기고 친구와 합체 기술까지 발견하는 초등 문해력 테스트예요.',
    '/explore/fox/preview.jpg',
    'Quiz',
  ],
  ...articles.map(([slug, title, description, art]) => [
    '/words/' + slug + '/',
    title + ' | 비춤 사전',
    description,
    art,
    'LearningResource',
  ]),
]
const htmlSafe = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
function decorate(html, [path, title, description, art, kind], pictures, tag) {
  const url = base + path,
    image = base + (pictures[art] || art)
  const schema = {
    '@context': 'https://schema.org',
    '@type': kind,
    name: path === '/' ? '비춤 연구소' : title,
    url,
    description,
    image,
    inLanguage: 'ko-KR',
    ...(path === '/'
      ? { '@id': base + '/#website', alternateName: '비춤넷' }
      : { isPartOf: { '@type': 'WebSite', '@id': base + '/#website', name: '비춤 연구소', url: base + '/' } }),
  }
  const head = `<title>${htmlSafe(title)}</title>
<link rel="canonical" href="${url}">
<meta name="description" content="${htmlSafe(description)}">
<meta property="og:type" content="${path.startsWith('/words/') ? 'article' : 'website'}">
<meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="비춤 연구소">
<meta property="og:url" content="${url}"><meta property="og:title" content="${htmlSafe(title)}">
<meta property="og:description" content="${htmlSafe(description)}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${htmlSafe(title)}">
<meta name="twitter:description" content="${htmlSafe(description)}"><meta name="twitter:image" content="${image}">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>${tag}\n`
  if (!html.includes('</head>') || !image.startsWith(base + '/')) throw Error('Invalid page ' + path)
  return html
    .replace(
      /<title>[^<]*<\/title>|<link\s+[^>]*?rel=["']canonical["'][^>]*>|<meta\s+[^>]*?(?:name|property)=["'](?:description|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi,
      '',
    )
    .replace('</head>', () => head + '</head>')
}
async function gamesIndex() {
  // Keep the no-JS links and card copy in sync with the actual public shelf.
  const game = await build({
    entryPoints: ['src/playground/catalog.ts'],
    bundle: true,
    write: false,
    format: 'esm',
    loader: { '.svg': 'empty', '.webp': 'empty', '.jpg': 'empty' },
  })
  const { playgroundCards } = await import(
    'data:text/javascript;base64,' + Buffer.from(game.outputFiles[0].contents).toString('base64')
  )
  if (!playgroundCards.length) throw Error('No public games')
  return (
    '<div id="game-index">' +
    playgroundCards
      .map(
        (g) =>
          `<h2><a href="${htmlSafe(g.href)}">${htmlSafe(g.name)}</a></h2><p>${htmlSafe(g.description.replaceAll('\n', ' '))}</p>`,
      )
      .join('') +
    '</div>'
  )
}
export async function publishDiscovery(out) {
  const bundle = await build({
    entryPoints: ['src/lib/entryBeacon.ts'],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2020',
  })
  const code = bundle.outputFiles[0].contents
  const file = 'entry-' + createHash('sha256').update(code).digest('hex').slice(0, 12) + '.js'
  await writeFile(new URL(file, out), code)
  const tag = `<script defer src="/${file}"></script>`
  const assets = await readdir(new URL('picbook/assets/', out))
  const pictures = {}
  for (const key of ['ski', 'award', 'capital', 'stargazers', 'river', 'lake', 'classroom', 'diary']) {
    const matches = assets.filter((name) => name.startsWith(key + '-') && name.endsWith('.webp'))
    const sizes = await Promise.all(
      matches.map(async (name) => [name, (await stat(new URL('picbook/assets/' + name, out))).size]),
    )
    if (!sizes.length) throw Error('Missing preview ' + key)
    pictures[key] = '/picbook/assets/' + sizes.sort((a, b) => b[1] - a[1])[0][0]
  }
  const { entries } = JSON.parse(
    await readFile(new URL('../src/data/malbitApproved.json', import.meta.url), 'utf8'),
  )
  for (let i = 0; i < articles.length; i++) {
    const dir = new URL('words/' + articles[i][0] + '/', out)
    await mkdir(dir, { recursive: true })
    await writeFile(new URL('index.html', dir), guide(i, entries, pictures))
  }
  const animals = JSON.parse(await readFile(new URL('../src/explore/animals.json', import.meta.url), 'utf8'))
  // Serve JPEG previews even to messaging clients that cannot decode WebP.
  for (const [id, animal] of Object.entries(animals)) {
    const dir = new URL('explore/' + id + '/', out)
    await mkdir(dir, { recursive: true })
    const input = await readFile(new URL('catchhunter/assets/growth/' + animal.art + '.webp', out))
    const preview = await sharp(input).jpeg({ quality: 90 }).toBuffer()
    await writeFile(new URL('preview.jpg', dir), preview)
  }
  for (const item of catalogue) {
    const [path, , , art] = item
    const url = new URL(path.slice(1) + 'index.html', out)
    let html = await readFile(url, 'utf8')
    if (path === '/playground/') {
      const fallback = await gamesIndex()
      html = html.replace('<div id="games"></div>', () => fallback + '<div id="games"></div>')
      if (!html.includes('id="game-index"')) throw Error('Missing game links')
    }
    await stat(new URL((pictures[art] || art).slice(1), out))
    html = decorate(html, item, pictures, tag)
    if (html.includes('name="robots" content="noindex') || html.split('rel="canonical"').length !== 2)
      throw Error('Conflicting page metadata: ' + path)
    await writeFile(url, html)
  }
  const qr = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: base + '/?utm_source=qr&utm_medium=qr',
      size: 320,
      marginSize: 4,
      level: 'M',
    }),
  )
  await writeFile(new URL('home-qr.svg', out), qr.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  for (const key of ['trial', 'school', 'school/trial']) {
    const trial = new URL('picbook/' + key + '/index.html', out)
    await writeFile(trial, (await readFile(trial, 'utf8')).replace('</head>', tag + '</head>'))
  }
  const together = new URL('picbook/together/index.html', out)
  await writeFile(
    together,
    (await readFile(together, 'utf8')).replace(
      '</head>',
      tag + '<link rel="canonical" href="' + base + '/"></head>',
    ),
  )
  // Invitation pages are four public presets. They never encode individual answers.
  const template = await readFile(new URL('explore/index.html', out), 'utf8')
  for (const [id, animal] of Object.entries(animals)) {
    const path = '/explore/' + id + '/'
    const dir = new URL(path.slice(1), out)
    const art = path + 'preview.jpg'
    const meta = [
      path,
      animal.name + '의 초대장 | 비춤 3분 문해력 탐험',
      animal.motto + ' 너의 수호동물을 만나면 우리만의 합체 기술이 열려!',
      art,
      'Quiz',
    ]
    const invitation = decorate(
      template.replace(/<script type="application\/ld\+json">.*?<\/script>/, ''),
      meta,
      pictures,
      '<meta name="robots" content="noindex, follow">',
    )
    await writeFile(new URL('index.html', dir), invitation)
    const svg = renderToStaticMarkup(
      createElement(QRCodeSVG, {
        value: base + path + '?utm_source=qr&utm_medium=qr',
        size: 410,
        marginSize: 4,
        level: 'M',
      }),
    )
    await writeFile(new URL('qr.svg', dir), svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  }
  const locations = catalogue.map(([path]) => `  <url><loc>${base + path}</loc></url>`).join('\n')
  await writeFile(
    new URL('sitemap.xml', out),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      locations +
      '\n</urlset>\n',
  )
  await writeFile(
    new URL('robots.txt', out),
    'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ' + base + '/sitemap.xml\n',
  )
}
