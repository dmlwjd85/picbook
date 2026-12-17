// The address printed in videos should return 200 directly on GitHub Pages.
// Use the finished Vite HTML so both entries always use the same hashed assets.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'

const dir = new URL('../dist/', import.meta.url)
const app = await readFile(new URL('index.html', dir), 'utf8')
// Warm the illustration while the app loads, only on the two family entrances.
const images = await readdir(new URL('assets/', dir))
const cover = images.find((name) => /^river-[\w-]+\.webp$/.test(name))
const entry = app
  .replace('content="#F0612B"', 'content="#060f26"')
  .replace(
    '</head>',
    cover
      ? `<link rel="preload" as="image" fetchpriority="high" href="/picbook/assets/${cover}" /></head>`
      : '</head>',
  )
const home = entry.replace(
  /<title>.*?<\/title>/,
  `<title>말빛 × 픽북 · 별 하나, 이야기 한 편</title>
    <meta name="description" content="말빛에서 낱말을 배우고 픽북에서 문장을 따라 쓰며 그림책을 완성해요." />
    <meta property="og:title" content="말빛 × 픽북" />
    <meta property="og:description" content="별 하나, 이야기 한 편. 한 계정으로 말빛과 픽북을 함께 만나요." />`,
)
await mkdir(new URL('together/', dir), { recursive: true })
await writeFile(new URL('together/index.html', dir), home)

for (const slug of [
  'members',
  'passes',
  'checkout',
  'trial',
  'family',
  'school',
  'school/login',
  'school/signup',
  'school/trial',
  'school/books',
  'school/records',
]) {
  await mkdir(new URL(slug + '/', dir), { recursive: true })
  const title =
    slug === 'family'
      ? '우리 집 책장'
      : slug.startsWith('school')
        ? '우리 반 별빛 교실'
        : slug === 'trial'
          ? '별빛 호수 체험'
          : slug === 'members'
            ? '회원 관리'
            : '가족 이용권'
  await writeFile(
    new URL(slug + '/index.html', dir),
    (slug === 'family' ? entry : app).replace(
      /<title>.*?<\/title>/,
      '<title>' +
        title +
        ' · 말빛 × 픽북</title><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">',
    ),
  )
}
