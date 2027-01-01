// 비춤넷 공개 학습 가이드와 운영 안내를 JavaScript 없이 읽히는 정적 HTML로 만든다.
// 회원, 결제, 학습 기록이나 Firestore에는 접근하지 않는다.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { senses } from '../src/lab/notes.js'

const base = 'https://bichum.net'
const root = new URL('../', import.meta.url)

// 개인정보 처리방침과 이용약관의 공통 시행일. 배포 전에 실제 배포일로 바꾼다.
export const legalEffectiveDate = '2027년 1월 ○일'

// 운영자가 확인한 사업자 정보. 사업장 주소, 전화, 전자우편은 확인 중이다.
export const business = {
  상호: '쨈 쌤의 스마트 문방구',
  대표자: '정의정',
  '사업장 주소': '[사업장 주소 확인 필요]',
  전화: '[전화번호 확인 필요]',
  전자우편: '[문의 이메일 확인 필요]',
  사업자등록번호: '799-40-01541',
  '통신판매업 신고번호': '2026-충남서산-0315 (충청남도 서산시)',
  '호스팅 서비스 제공자': 'Google Firebase Hosting',
}

const escapeHtml = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

function inline(text) {
  let html = escapeHtml(text)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const raw = href.replaceAll('&amp;', '&')
    if (!/^(\/|https:\/\/|mailto:)/.test(raw)) return label
    const external = raw.startsWith('https://') && !raw.startsWith(base)
    return '<a href="' + escapeHtml(raw) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>'
  })
  return html
}

function businessTable() {
  return (
    '<div class="table-wrap"><table class="business"><tbody>' +
    Object.entries(business)
      .map(([key, value]) => '<tr><th scope="row">' + escapeHtml(key) + '</th><td>' + escapeHtml(value) + '</td></tr>')
      .join('') +
    '</tbody></table></div>'
  )
}

function sensesTable() {
  return (
    '<div class="table-wrap"><table><thead><tr><th>순서</th><th>색</th><th>훈음</th><th>낱말</th><th>예문과 뜻</th></tr></thead><tbody>' +
    senses
      .map(
        ([hun, key, word, hanja, sentence, meaning, color], i) =>
          '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(color) + '</td><td>' + escapeHtml(hun + ' ' + key) + '</td><td>' +
          escapeHtml(word) + '(' + escapeHtml(hanja) + ')</td><td>' + escapeHtml(sentence) + ' ' + escapeHtml(meaning) + '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>'
  )
}

async function bookQuote(id, indexes) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('잘못된 책 이름: ' + id)
  const book = JSON.parse(await readFile(new URL('src/content/picbooks/' + id + '.json', root), 'utf8'))
  const lines = indexes.map((n) => {
    const sentence = book.sentences[n]
    if (!sentence) throw Error('책에 없는 문장 번호: ' + id + ' ' + n)
    return '<p>' + escapeHtml(sentence.text) + '</p>'
  })
  return '<blockquote class="book">' + lines.join('') + '<footer>비춤 픽쳐북 「' + escapeHtml(book.title) + '」</footer></blockquote>'
}

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim())

export async function renderMarkdown(md) {
  const lines = md.replaceAll('\r\n', '\n').split('\n')
  const out = []
  let i = 0
  const isBreak = (line) =>
    !line.trim() || /^(#{2,3} |> |- |\d+\. |\|)/.test(line) || /^\{\{[^}]+\}\}$/.test(line.trim())
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()
    if (!trimmed) { i++; continue }
    const token = trimmed.match(/^\{\{([^}]+)\}\}$/)
    if (token) {
      const name = token[1]
      if (name === 'senses') out.push(sensesTable())
      else if (name === 'business') out.push(businessTable())
      else if (name.startsWith('book:')) {
        const [, id, list] = name.split(':')
        if (!list) throw Error('문장 번호가 없습니다: ' + name)
        out.push(await bookQuote(id, list.split(',').map((n) => Number(n.trim()))))
      } else throw Error('알 수 없는 토큰: ' + name)
      i++
      continue
    }
    if (trimmed.startsWith('### ')) { out.push('<h3>' + inline(trimmed.slice(4)) + '</h3>'); i++; continue }
    if (trimmed.startsWith('## ')) { out.push('<h2>' + inline(trimmed.slice(3)) + '</h2>'); i++; continue }
    if (trimmed.startsWith('# ')) { i++; continue }
    if (trimmed.startsWith('> ') || trimmed === '>') {
      const quote = []
      while (i < lines.length && lines[i].trim().startsWith('>')) { quote.push(lines[i].trim().replace(/^>\s?/, '')); i++ }
      out.push('<blockquote><p>' + inline(quote.join(' ')) + '</p></blockquote>')
      continue
    }
    if (trimmed.startsWith('- ')) {
      const items = []
      while (i < lines.length && lines[i].trim().startsWith('- ')) { items.push(lines[i].trim().slice(2)); i++ }
      out.push('<ul>' + items.map((item) => '<li>' + inline(item) + '</li>').join('') + '</ul>')
      continue
    }
    if (/^\d+\. /.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\. /.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^\d+\.\s+/, '')); i++ }
      out.push('<ol>' + items.map((item) => '<li>' + inline(item) + '</li>').join('') + '</ol>')
      continue
    }
    if (trimmed.startsWith('|')) {
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i]); i++ }
      const head = cells(rows[0])
      const body = rows.slice(1).filter((row) => !/^\|?\s*:?-{2,}/.test(row.trim())).map(cells)
      out.push(
        '<div class="table-wrap"><table><thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
          body.map((row) => '<tr>' + row.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>',
      )
      continue
    }
    const para = [trimmed]
    i++
    while (i < lines.length && !isBreak(lines[i])) { para.push(lines[i].trim()); i++ }
    out.push('<p>' + inline(para.join(' ')) + '</p>')
  }
  return out.join('\n').replaceAll('{{email}}', escapeHtml(business.전자우편)).replaceAll('{{effectiveDate}}', escapeHtml(legalEffectiveDate))
}

function parseFrontMatter(text, file) {
  const match = text.replaceAll('\r\n', '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!match) throw Error('머리말이 없습니다: ' + file)
  const meta = {}
  for (const line of match[1].split('\n')) {
    const at = line.indexOf(':')
    if (at < 0) continue
    meta[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  for (const key of ['path', 'title', 'description', 'category']) if (!meta[key]) throw Error(key + ' 없음: ' + file)
  if (!/^\/guides\/[a-z0-9-]+\/$/.test(meta.path)) throw Error('잘못된 경로: ' + meta.path)
  return { ...meta, ads: meta.ads === 'true', body: match[2] }
}

function parseDocument(text) {
  const lines = text.replaceAll('\r\n', '\n').split('\n')
  const title = (lines.find((line) => line.startsWith('# ')) || '# 비춤넷').slice(2).trim()
  const body = lines.filter((line) => !line.startsWith('# ') && !line.startsWith('> ')).join('\n')
  return { title, body }
}

const style = [
  '*{box-sizing:border-box}',
  "body{margin:0;color:#182545;font:17px/1.8 system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:linear-gradient(155deg,#eef4ff,transparent 540px),#fafbff;word-break:keep-all;overflow-wrap:anywhere}",
  '.site-top{max-width:780px;margin:auto;padding:20px clamp(18px,4vw,32px) 0;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center}',
  '.site-top a{color:#182545;text-decoration:none;font-weight:750}.site-top a:hover{text-decoration:underline}',
  'main{max-width:780px;margin:auto;padding:18px clamp(18px,4vw,32px) 40px}',
  'article{background:#fff;border:1px solid #dee4f6;border-radius:22px;padding:clamp(20px,4vw,40px);box-shadow:0 8px 30px #25246606}',
  '.eyebrow{font-weight:750;color:#554ac0;font-size:15px;margin:0}',
  'h1{font-size:clamp(27px,4vw,38px);line-height:1.3;letter-spacing:-.04em;margin:6px 0 18px}',
  'h2{font-size:23px;line-height:1.4;margin:34px 0 10px;letter-spacing:-.02em}',
  'h3{font-size:19px;line-height:1.45;margin:24px 0 8px}',
  'p{margin:10px 0}',
  'a{color:#4943ae}',
  'blockquote{border-left:4px solid #968afa;margin:18px 0;padding:4px 0 4px 18px;font-size:18px;background:#f6f5ff;border-radius:0 12px 12px 0}',
  'blockquote p{margin:4px 0}blockquote footer{margin-top:6px;font-size:14px;color:#555f80}',
  '.table-wrap{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;margin:16px 0}',
  'table{border-collapse:collapse;width:100%;min-width:620px;font-size:16px;line-height:1.6}',
  'th,td{border:1px solid #d9deed;padding:9px 11px;text-align:left;vertical-align:top;word-break:keep-all;overflow-wrap:break-word}th{background:#f1f0ff;white-space:nowrap}',
  'td{min-width:5.5em}',
  'table.business{min-width:0}',
  'table.business th{width:34%;white-space:normal}',
  '.guide-list{list-style:none;padding:0}.guide-list li{padding:12px 0;border-bottom:1px solid #e6e9f5}',
  '.guide-list a{font-weight:750;font-size:18px}.guide-list p{margin:4px 0 0;color:#3b4566}',
  '.related{margin-top:34px;padding-top:16px;border-top:1px solid #d9deed}.related ul{padding-left:20px}',
  '@media(max-width:600px){body{font-size:16px}article{border-radius:16px}}',
].join('\n')

const adTags =
  '<script>(adsbygoogle=window.adsbygoogle||[]).requestNonPersonalizedAds=1;</script>\n' +
  '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4596820159935939" crossorigin="anonymous"></script>\n'

export function footerHtml() {
  const links = [
    ['/guides/', '학습 가이드'],
    ['/about/', '소개'],
    ['/contact/', '문의'],
    ['/privacy/', '개인정보 처리방침'],
    ['/terms/', '이용약관'],
  ]
  const info = Object.entries(business)
    .map(([key, value]) => '<span>' + escapeHtml(key) + ' ' + escapeHtml(value) + '</span>')
    .join('')
  const css = [
    "#bichum-site-footer{position:static;clear:both;margin:32px 0 0;padding:22px 18px 84px;background:#f4f6fc;color:#26304f;border-top:1px solid #d9deed;font:14px/1.7 system-ui,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;text-align:center;word-break:keep-all}",
    '#bichum-site-footer nav{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px}',
    '#bichum-site-footer a{color:#34308f;text-decoration:underline;font-weight:650}',
    '#bichum-site-footer .bichum-business{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 14px;margin-top:10px;color:#4a5372;font-size:13px}',
    'html.play-active #bichum-site-footer,html.play-immersive #bichum-site-footer{display:none}',
    '@media print{#bichum-site-footer{display:none}}',
  ].join('')
  return '<footer id="bichum-site-footer"><style>' + css + '</style><nav aria-label="비춤넷 안내">' +
    links.map(([href, name]) => '<a href="' + href + '">' + name + '</a>').join('') +
    '</nav><div class="bichum-business">' + info + '</div></footer>'
}

function page({ path, title, description, eyebrow, body, ads }) {
  const url = base + path
  return '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escapeHtml(title) + ' | 비춤넷</title>\n' +
    '<meta name="description" content="' + escapeHtml(description) + '">\n' +
    '<link rel="canonical" href="' + url + '">\n' +
    '<meta property="og:type" content="' + (path.startsWith('/guides/') && path !== '/guides/' ? 'article' : 'website') + '">\n' +
    '<meta property="og:locale" content="ko_KR">\n<meta property="og:site_name" content="비춤넷">\n' +
    '<meta property="og:url" content="' + url + '">\n' +
    '<meta property="og:title" content="' + escapeHtml(title) + '">\n' +
    '<meta property="og:description" content="' + escapeHtml(description) + '">\n' +
    '<link rel="icon" href="/picbook/bichum.svg">\n' +
    (ads ? adTags : '') + '<style>' + style + '</style>\n</head>\n<body>\n' +
    '<header class="site-top"><a href="/">비춤넷</a><a href="/guides/">학습 가이드</a><a href="/about/">소개</a><a href="/contact/">문의</a></header>\n' +
    '<main><article>\n<p class="eyebrow">' + escapeHtml(eyebrow) + '</p>\n<h1>' + escapeHtml(title) + '</h1>\n' +
    body + '\n</article></main>\n' + footerHtml() + '\n</body>\n</html>\n'
}

async function writePage(out, path, html) {
  const file = new URL(path.slice(1) + 'index.html', out)
  if (existsSync(file)) throw Error('이미 있는 페이지를 덮어쓰지 않습니다: ' + path)
  await mkdir(new URL('./', file), { recursive: true })
  await writeFile(file, html)
}

const existingWords = [
  ['/words/su/', '수의 열 가지 뜻'],
  ['/words/susang/', '수상 스키와 수상하다'],
  ['/words/sudo/', '두 가지 수도'],
]

export async function publishSiteContent(out) {
  const dir = new URL('src/content/site-guides/', root)
  const names = (await readdir(dir)).filter((name) => name.endsWith('.md')).sort()
  const guides = []
  for (const name of names) guides.push(parseFrontMatter(await readFile(new URL(name, dir), 'utf8'), name))
  if (new Set(guides.map((g) => g.path)).size !== guides.length) throw Error('가이드 경로가 겹칩니다.')
  const created = []

  for (const [index, guide] of guides.entries()) {
    const related = guides.filter((g, n) => n !== index && g.category === guide.category)
    const others = [...related, ...guides.filter((g) => g.category !== guide.category)].slice(0, 3)
    const body =
      (await renderMarkdown(guide.body)) +
      '<nav class="related" aria-label="함께 읽을 가이드"><h2>함께 읽을 가이드</h2><ul>' +
      others.map((g) => '<li><a href="' + g.path + '">' + escapeHtml(g.title) + '</a></li>').join('') +
      '<li><a href="/guides/">비춤 학습 가이드 목록</a></li></ul></nav>'
    await writePage(out, guide.path, page({ ...guide, eyebrow: guide.category, body }))
    created.push(guide.path)
  }

  const categories = [...new Set(guides.map((g) => g.category))]
  const indexBody =
    '<p>비춤의 낱말, 그림책, 교과 자료를 바탕으로 보호자와 선생님이 아이와 함께 읽을 수 있도록 쓴 안내입니다. 모든 글은 로그인 없이 읽을 수 있습니다.</p>' +
    categories
      .map(
        (category) =>
          '<h2>' + escapeHtml(category) + '</h2><ul class="guide-list">' +
          guides
            .filter((g) => g.category === category)
            .map((g) => '<li><a href="' + g.path + '">' + escapeHtml(g.title) + '</a><p>' + escapeHtml(g.description) + '</p></li>')
            .join('') +
          '</ul>',
      )
      .join('\n') +
    '<h2>낱말 가이드</h2><ul class="guide-list">' +
    existingWords.map(([href, name]) => '<li><a href="' + href + '">' + name + '</a></li>').join('') +
    '</ul>'
  await writePage(
    out,
    '/guides/',
    page({
      path: '/guides/',
      title: '비춤 학습 가이드',
      description: '비춤의 낱말과 그림책 자료로 만든 보호자와 교사용 읽기 안내입니다. 비춤 학습법, 십색 체계, 문맥 단서, 교과 개념어, 속담 읽기를 다룹니다.',
      eyebrow: '비춤넷',
      body: indexBody,
      ads: false,
    }),
  )
  created.push('/guides/')

  const docs = [
    ['/about/', 'docs/site-info/about.md', '비춤넷과 비춤 연구소가 어떤 곳인지, 어떤 학습 서비스를 제공하는지, 운영 정보는 무엇인지 소개합니다.'],
    ['/contact/', 'docs/site-info/contact.md', '비춤넷 이용 문의, 오류 신고, 계정과 개인정보 요청을 보내는 방법과 운영자 정보를 안내합니다.'],
    ['/privacy/', 'docs/legal/privacy.md', '비춤넷이 처리하는 개인정보, 방문 통계, Google AdSense 광고와 쿠키, 맞춤 광고 해제 방법을 안내합니다.'],
    ['/terms/', 'docs/legal/terms.md', '비춤넷 서비스의 이용 조건, 회원 계정, 가족 이용권, 이용자의 권리와 의무를 안내합니다.'],
  ]
  for (const [path, file, description] of docs) {
    const doc = parseDocument(await readFile(new URL(file, root), 'utf8'))
    await writePage(out, path, page({ path, title: doc.title, description, eyebrow: '비춤넷 안내', body: await renderMarkdown(doc.body), ads: false }))
    created.push(path)
  }

  await addFooters(out)
  await updateSitemap(out, created)
  return created
}

// 공개 화면의 본문 끝에 안내 하단을 붙인다. 이미 붙어 있으면 건너뛴다.
async function addFooters(out) {
  const footer = footerHtml()
  async function visit(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const url = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), dir)
      if (entry.isDirectory()) { await visit(url); continue }
      if (!entry.isFile() || !entry.name.endsWith('.html')) continue
      const html = await readFile(url, 'utf8')
      if (html.includes('id="bichum-site-footer"') || !/<\/body>/i.test(html) || /http-equiv=["']?refresh/i.test(html)) continue
      await writeFile(url, html.replace(/<\/body>/i, () => footer + '\n</body>'))
    }
  }
  await visit(out)
  // 캐치헌터는 설치할 때 화면을 저장하므로, 하단이 바뀐 화면을 받도록 저장 이름을 바꾼다.
  const sw = new URL('catchhunter/sw.js', out)
  if (existsSync(sw)) {
    const { createHash } = await import('node:crypto')
    const tag = createHash('sha256').update(footer).digest('hex').slice(0, 8)
    const source = await readFile(sw, 'utf8')
    await writeFile(sw, source.replace(/const VERSION="([^"]+)"/, (all, version) => 'const VERSION="' + version + '-info-' + tag + '"'))
  }
}

async function updateSitemap(out, created) {
  const file = new URL('sitemap.xml', out)
  let xml = await readFile(file, 'utf8')
  const add = created.filter((path) => !xml.includes('<loc>' + base + path + '</loc>'))
  xml = xml.replace('</urlset>', add.map((path) => '  <url><loc>' + base + path + '</loc></url>').join('\n') + '\n</urlset>')
  await writeFile(file, xml)
}
