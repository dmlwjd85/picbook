import { labHeader, logo, mark, setupHeader } from '../navigation.js'
import { siteLink } from '../apps.ts'
import { boardPath, currentPostSlug, postBySlug, postPath, posts, storyAssetPath } from './posts.ts'

const q = (s) => document.querySelector(s)
const pb = import.meta.env.BASE_URL
const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const linkify = (text) =>
  escapeHtml(text).replace(
    /https:\/\/[^\s)]+/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`,
  )

function figureHtml(block) {
  const caption = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''
  return `<figure class="story-figure ${block.kind}">
<img src="${storyAssetPath(block.file)}" alt="${escapeHtml(block.alt)}" loading="lazy" decoding="async">
${caption}</figure>`
}

function renderList() {
  document.title = '비춤 연구소 · 이야기'
  q('#home').innerHTML = `${labHeader(false, true)}
<main class="board wrap">
  <p class="mini"><i></i>BICHUM LANGUAGE LAB</p>
  <h1>비춤 연구소</h1>
  <p class="lead">교실에서 시작된 질문과, 그 질문을 도구로 옮긴 이야기를 모읍니다.</p>
  <section class="post-list" aria-label="비춤 연구소 글 목록">
    ${posts
      .map(
        (post) => `<article class="post-card">
      <a class="thumb" href="${postPath(post.slug)}"><img src="${storyAssetPath(post.thumbnail)}" alt=""></a>
      <div>
        <p class="meta"><span class="badge">${escapeHtml(post.category)}</span><time datetime="2026-12-25">${escapeHtml(post.date)}</time><span>${post.readingMinutes}분</span></p>
        <h2><a href="${postPath(post.slug)}">${escapeHtml(post.title)}</a></h2>
        <p class="subtitle">${escapeHtml(post.subtitle)}</p>
        <p class="excerpt">${escapeHtml(post.excerpt)}</p>
        <a class="read" href="${postPath(post.slug)}">이야기 읽기 ${mark('arrow')}</a>
      </div>
    </article>`,
      )
      .join('')}
  </section>
</main>
${footerHtml()}`
}

function renderArticle(post) {
  document.title = post.title + ' · 비춤 연구소'
  const body = post.blocks
    .map((block) => {
      if (block.type === 'figure') return figureHtml(block)
      if (block.type === 'h2') return `<h2>${escapeHtml(block.text)}</h2>`
      return `<p>${linkify(block.text)}</p>`
    })
    .join('\n')
  q('#home').innerHTML = `${labHeader(false, true)}
<main class="article wrap">
  <p class="back"><a href="${boardPath()}">${mark('arrow')} 비춤 연구소로</a></p>
  <p class="meta"><span class="badge">${escapeHtml(post.category)}</span><time datetime="2026-12-25">${escapeHtml(post.date)}</time><span>${post.readingMinutes}분</span></p>
  <h1>${escapeHtml(post.title)}</h1>
  <p class="subtitle">${escapeHtml(post.subtitle)}</p>
  <article class="story">${body}</article>
  <nav class="cta" aria-label="비춤 도구로 이어가기">
    <a href="${boardPath()}">게시판으로</a>
    <a href="${siteLink('/#dictionary')}">비춤 사전</a>
    <a href="${siteLink('/wordverse/')}">비춤 어휘</a>
    <a href="${pb}">비춤 픽쳐북</a>
  </nav>
</main>
${footerHtml()}`
}

function footerHtml() {
  return `<footer><div class="wrap"><div><a href="${siteLink('/')}" class="logo" aria-label="비춤 연구소 홈">${logo}</a><p>한글로 읽고, 빛으로 뜻을 발견합니다.</p></div>
<div class="footlinks"><a href="${boardPath()}">비춤 연구소</a><a href="${siteLink('/wordverse/')}">비춤 어휘</a><a href="${pb}">비춤 픽쳐북</a><a href="${siteLink('/#dictionary')}">비춤 사전</a></div>
</div></footer>`
}

const slug = currentPostSlug()
const post = slug ? postBySlug(slug) : null
if (slug && !post) {
  document.title = '글을 찾을 수 없습니다 · 비춤 연구소'
  q('#home').innerHTML = `${labHeader(false, true)}
<main class="board wrap"><h1>글을 찾을 수 없습니다</h1><p class="lead"><a href="${boardPath()}">비춤 연구소로 돌아가기</a></p></main>
${footerHtml()}`
} else if (post) renderArticle(post)
else renderList()
setupHeader()
