// The address printed in videos should return 200 directly on GitHub Pages.
// Use the finished Vite HTML so both entries always use the same hashed assets.
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const dir = new URL('../dist/', import.meta.url)
const app = await readFile(new URL('index.html', dir), 'utf8')
const home = app.replace(
  /<title>.*?<\/title>/,
  `<title>말빛 × 픽북 · 우리 집 책장</title>
    <meta name="description" content="말빛에서 낱말을 배우고 픽북에서 문장을 따라 쓰며 그림책을 완성해요." />
    <meta property="og:title" content="말빛 × 픽북" />
    <meta property="og:description" content="별 하나, 이야기 한 편. 한 계정으로 말빛과 픽북을 함께 만나요." />`,
)
await mkdir(new URL('together/', dir), { recursive: true })
await writeFile(new URL('together/index.html', dir), home)

for (const slug of ['members', 'passes', 'checkout']) {
  await mkdir(new URL(slug + '/', dir), { recursive: true })
  const title = slug === 'members' ? '회원 관리' : '가족 이용권'
  await writeFile(
    new URL(slug + '/index.html', dir),
    app.replace(
      /<title>.*?<\/title>/,
      '<title>' +
        title +
        ' · 말빛 × 픽북</title><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">',
    ),
  )
}
