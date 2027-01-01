import { measuring, privacyMode, setMeasuring } from '../lib/guestKey.ts'
import { markFor } from '../school/rarity'
import '../school/stars.css'
import { openSchool } from '../school/open'
import { startFeed } from '../malbitFeed'
import { labHeader, logo, mark, setupHeader } from './navigation.js'
import planet from './p5.webp'
import pages from './pages.svg'
import { playgroundPath } from '../lib/playgroundEntry.ts'
import { apps, siteLink } from './apps.ts'
import ski from './ski.webp'
import award from './award.webp'
import capital from './capital.webp'
const scenes = { ski, award, capital }
import { senses, cases, coldWaveHeadline } from './notes.js'
import newsStill from './cold-wave.webp'
import storyClip from './news-story.mp4'
import storyCaptions from './news-story.ko.vtt?url'
import bomiStill from './bomi-fish.webp'
import { roots } from './palette.js'
import { prism, tap } from './art.js'
const q = (s) => document.querySelector(s),
  qa = (s) => Array.from(document.querySelectorAll(s))
const site = 'https://bichum.net',
  pb = import.meta.env.BASE_URL,
  wv = '/wordverse/'
const title = '같은 글자,<br><em>열 가지 빛</em>으로 읽다.'
const demo = '<a class="primary" href="#experiment">' + mark('search') + '문장에 비춰 보기</a>'
// The homepage only illustrates the reviewed snapshot. Use the same
// meaning key as the dictionary even when multiple examples share gold.
const cue = (key) => markFor(key, roots[key].grade)
const starAttrs = (key) => {
  const m = cue(key)
  return m?.stars ? ' data-bichum-stars="' + m.symbol + '" aria-description="' + m.description + '"' : ''
}
const gloss = (key) => '<span class="lit"' + starAttrs(key) + ' style="--pigment:' + roots[key].color + '">' + key[0] + '</span>'
const paint = (word, root) => [...word].map((v, i) => gloss(v + root[i])).join('')
const service = (what, name, copy, link, extra, extraText, art) => `
<article class="service ${what}">
<div aria-hidden="true" class="cover">${art}</div>
<a class="mainlink" href="${link}"><h3>${name} ${mark('go')}</h3><p>${copy}</p></a>
<div class="quicklinks"><a href="${extra}">${extraText} ${mark('skip')}</a><button data-video="${what}">${mark('play')}소개 영상</button></div>
</article>`
const serviceBlock = `<section class="wrap services" id="services" aria-label="서비스 바로가기">
${service('wordverse', '비춤 어휘', '색을 따라 낱말의 뜻을 발견해요.', wv, wv + '?start=1', '탐험 시작', '<img class="saturn" src="' + planet + '" alt=""><i></i>')}
${service('picbook', '비춤 픽쳐북', '따라 쓰면 문장이 그림이 돼요.', pb, pb + 'trial/', '그림책 체험', '<img class="books" src="' + pages + '" alt="">')}
</section>`
const createTen = () =>
  senses
    .map(([hun, key, word, , , , name], i) => {
      let color = roots['수' + key].color
      return `<button class="sense" style="--tone:${color};--i:${i};--lift:${[40, 18, 27, 2, 14, 36, 21, 2, 30, 15][i]}px" data-i="${i}" aria-label="${name} ${hun} 수, ${word}" aria-description="${cue('수' + key)?.description || name}"  aria-pressed="false">
 <span class="chip"><b${starAttrs('수' + key)}>수</b></span><span class="hun">${hun} 수</span></button>`
    })
    .join('')
const band = `<div class="wrap light">
 <div class="bandtop"><h2>비춤 십색 체계</h2><p>같은 소리에서 자주 쓰는 뜻부터 색을 입혀요. <span>색을 골라 보세요.</span></p><button class="guide" data-guide>색 안내 ${mark('plus')}</button></div>
 <div class="colors" role="group" aria-label="수의 열 가지 뜻을 골라 보세요">${createTen()}</div></div>`
const newSample = `<button class="sample" aria-label="다음 색으로 바꾸기"><span class="meaning"></span><span class="example"></span>${mark('skip')}</button>`
const heroContent = `<div class="wrap hero">
<div class="intro">
<div class="mini"><i></i>BICHUM LANGUAGE LAB</div>
<h1>${title}</h1>
<p>수학의 <button class="counting" aria-label="수학의 셈 수 비추기">수</button>는 셈, 수영의 <button class="water" aria-label="수영의 물 수 비추기">수</button>는 물을 뜻해요.<br>비춤은 같은 소리에 담긴 여러 뜻을 색으로 보여 줍니다.</p>
<div class="actions">${demo}<button class="night-toggle" type="button" aria-pressed="false">별빛 모드</button></div>
<div class="doors"><a class="diary-door explore-door" href="${siteLink('/explore/')}"><img alt="" width="38" height="38" src="${siteLink('/catchhunter/assets/growth/42.webp')}"><b>3분 문해력 탐험</b>${mark('go')}</a><a class="diary-door" href="${siteLink(apps.diary.href)}"><img alt="" width="38" height="38" src="${siteLink(apps.diary.image)}"><b>쨈 교실</b><span>선생님 다이어리</span>${mark('go')}</a></div></div>
<div class="instrument">${prism()}<button class="dial" aria-label="돋보기의 빛을 바꾸기"><span class="letter">수</span><span class="inscription"></span></button>${newSample}</div>
</div>`
const paragraph = `<section id="values" class="values"><div class="wrap">
<div class="mini">${mark('spark')} 비춤 연구소의 교육철학</div>
<div class="vision" id="bomi">
<h2>봄이는 왜 물고기를 걱정했을까요?</h2>
<button type="button" class="news-clip" aria-haspopup="dialog" aria-label="한파 뉴스부터 봄이의 한마디까지 한 편으로 보기, 38초" aria-describedby="news-line bomi-line">
  <span class="story-frames">
    <img src="${newsStill}" width="1280" height="720" alt="" loading="lazy">
    <img src="${bomiStill}" width="1280" height="720" alt="" loading="lazy">
  </span>
  <span class="story-play">${mark('play')} 한파 뉴스부터 봄이의 한마디까지 <time datetime="PT37.73S">0:38</time></span>
</button>
<p id="news-line" class="news-transcript">${coldWaveHeadline} 두 번 나온 ‘수도’, 같은 뜻일까요?</p>
<p id="bomi-line" class="news-transcript">한강의 수온이 큰 폭으로 하강했다는 뉴스를 들은 봄이가 물고기를 그리다 말고 “물고기 춥겠다.” 하고 걱정해요.</p>
</div>
<div class="beliefs">
<article><b>01</b><div><h3>앞뒤 말에서 단서를 찾습니다</h3><p>‘수도권’의 수도는 서울을 가리켜요. 그럼 우리 집에서 얼어붙은 ‘수도’는 뭘까요? 수도꼭지를 틀어도 물이 나오지 않는 겨울 아침을 떠올려 봐요.</p>
<button type="button" class="news-try">이 문장 직접 비춰 보기 ${mark('arrow')}</button></div></article>
<article><b>02</b><div><h3>아는 글자로 뜻을 짐작합니다</h3><p>“밤사이 한강의 수온이 큰 폭으로 하강했습니다.”</p><p>수도꼭지에서 만난 ‘물 수’가 수온에도 있어요. ‘온도’의 온과 이어 보니 수온이 물의 온도라는 걸 알겠어요.</p></div></article>
<article><b>03</b><div><h3>색을 끄고 다시 읽습니다</h3><p>“물고기 춥겠다.”</p><p>뉴스에는 물고기 이야기가 한마디도 없었어요. 차가워진 물속에서 떨고 있을 물고기까지 떠올린 건 봄이예요. 비춤은 아이가 색 없이도 글 너머의 풍경을 그려 내길 바랍니다.</p></div></article>
</div></div></section>`
const tryout = `<section class="experiment" id="experiment"><div class="wrap">
<div class="section-top"><div><div class="mini">${mark('spark')} 문장 실험실</div><h2>같은 글자, 같은 뜻일까요?</h2><p>밑줄 친 두 낱말을 하나씩 눌러 보세요.</p></div>
<div class="pick" role="group" aria-label="문장 선택">${cases.map((it, i) => '<button data-case="' + i + '" aria-pressed="' + !i + '">' + it.word + '</button>').join('')}</div></div>
<div class="stage"><div class="stage-left">
<div class="lab-tools"><button class="original" aria-pressed="false">색 끄기</button><button class="reset">${mark('reset')}다시 보기</button></div>
<div class="sentence"></div>
<div class="senses" aria-live="polite"></div>
</div><div class="scene"></div></div>
</div></section>`
const dict = `<section id="dictionary" class="dictionary wrap">
<div class="section-top"><div><div class="mini">${mark('book')} 뜻을 잇는 사전</div><h2>비춤 사전</h2><p>한글 옆에 한자를 적어 뜻을 구분하던 지혜를 색으로 이었습니다. 문장을 넣으면 앞뒤 낱말을 살펴 어울리는 뜻과 색을 제안해요. 글자 하나를 누르면 같은 뜻을 품은 낱말도 만날 수 있어요.</p>
<div class="dictionary-links"><a href="/picbook/?study=classroom" target="_blank" rel="noopener">수업판 · 낱말 퀴즈와 뜻 비교 ↗</a><button type="button" id="star-sample">별 표시 예문 보기</button><a href="https://github.com/dmlwjd85/wordverse/releases/tag/bichum-filter-v1.7.2" target="_blank" rel="noopener noreferrer">크롬용 비춤 필터 받기 ↗</a></div></div>
<div class="lookups"><form id="search"><input name="sentence" type="text" maxlength="1200" aria-label="사전에서 비춰 볼 문장" placeholder="낱말이나 문장을 입력하세요" autocomplete="off" required><button class="primary" aria-label="비춤 사전에서 확인">${mark('search')}<span>비추기</span></button></form>
<div class="eg"><span>바로 검색</span>${['수영', '수온', '수도', '부상'].map((word) => '<button type="button" data-query="' + word + '">' + word + '</button>').join('')}</div></div>
</div><div class="dictionary-links"><a href="${siteLink('/words/susang/')}">수상 스키와 수상하다 ↗</a><a href="${siteLink('/words/sudo/')}">두 가지 수도 ↗</a><a href="${siteLink('/words/su/')}">수의 열 가지 뜻 ↗</a></div></section>`
const appList = `<section class="wrap app-list" id="apps" aria-labelledby="apps-title">
<div class="app-heading"><h2 id="apps-title">비춤 앱</h2>
<a href="${siteLink('/apps/')}">설치형 앱 보기 ${mark('arrow')}</a></div>
<div class="others">${Object.entries(apps).map(([id, app]) => {
  const href = app.game ? playgroundPath(id) : app.href
  const art = app.image ? `<img src="${id === 'diary' ? siteLink(app.image) : app.image}" loading="lazy" alt="">` : `<div class="school">${mark(app.icon)}</div>`
  return `<a href="${siteLink(href)}" data-app="${id}">${art}<div><h3>${app.name} ${mark('go')}</h3><p>${app.summary}</p></div></a>`
}).join('')}</div></section>`
const home = q('#home')
home.innerHTML = `${labHeader()}
<main><section class="first" id="light">${heroContent}${band}</section>
${serviceBlock}${tryout}${dict}${paragraph}${appList}</main>
<footer><div class="wrap"><div><a href="#home" class="logo">${logo}</a><p>한글로 읽고, 빛으로 뜻을 발견합니다.</p></div>
<div class="footlinks"><a href="${pb}signup" id="signup">회원가입</a><a href="${pb}passes/">코드 등록</a><a href="${pb}together/">비춤 설치</a><a href="https://dmlwjd85.github.io/picbook/migrate/" rel="noreferrer">이전 기록 가져오기</a><a href="${pb}migrate/">기록 옮기기</a><button id="qr">홈 QR 코드</button><button id="metrics">통계 설정</button></div>
</div></footer>
<dialog id="modal"></dialog><div id="status" role="status" aria-live="polite"></div>`
const attr = (el, active) => el.setAttribute('aria-pressed', String(active))
let n = 1
function setSense(i) {
  n = i
  let [hun, key, word, base, sentence, meaning, name] = senses[i]
  let tint = roots['수' + key].color
  document.body.style.setProperty('--tint', tint)
  qa('.sense').forEach((el, j) => attr(el, i === j))
  const syllable = '<b' + starAttrs('수' + key) + '>수</b>'
  q('.meaning').innerHTML = hun + ' ' + syllable
  q('.example').innerHTML = word.replace('수', syllable)
  const dialMark = cue('수' + key)
  const letter = q('.letter')
  if (letter) {
    if (dialMark?.stars) letter.dataset.bichumStars = dialMark.symbol
    else delete letter.dataset.bichumStars
  }
  if (q('.readout')) q('.readout').textContent = String(i + 1).padStart(2, '0') + ' / 10'
  if (q('.inscription')) q('.inscription').textContent = hun + ' 수'

  q('.sample').setAttribute('aria-label', hun + ' 수, ' + word + '. ' + sentence + ' 뜻풀이 보기')
  q('#status').textContent = (dialMark?.description || name) + ' ' + hun + ' 수. ' + sentence
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const el = q('.letter') || q('.sample')
    el.animate(
      [
        { opacity: 0.6, transform: 'scale(.89)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 330, easing: 'ease-out' },
    )
  }
}
const reveal = document.createElement('div')
reveal.className = 'reveal wrap'
reveal.hidden = true
q('.first').append(reveal)
function viewReading(i) {
  setSense(i)
  const [hun, key, word, base, sentence, meaning] = senses[i]
  reveal.hidden = false
  reveal.innerHTML =
    '<div><strong>' +
    hun +
    ' ' +
    gloss('수' + key) +
    '</strong><span>' +
    meaning +
    '</span></div><p>' +
    sentence.replace(word, paint(word, base)) +
    '</p><button class="more" aria-expanded="false">한자 보기 ' +
    mark('plus') +
    '</button><button class="fold" aria-label="예문 접기">' +
    mark('close') +
    '</button>'
  reveal.querySelector('.more').onclick = (e) => {
    const t = e.currentTarget
    const show = t.getAttribute('aria-expanded') !== 'true'
    t.setAttribute('aria-expanded', String(show))
    t.textContent = show ? key + ' · 접기' : '한자 보기 ＋'
  }
  reveal.querySelector('.fold').onclick = () => {
    reveal.hidden = true
    qa('.sense')[n].focus({ preventScroll: true })
  }
  if (reveal.getBoundingClientRect().bottom > innerHeight - 9) reveal.scrollIntoView({ block: 'nearest' })
}
const dial = q('.dial')
if (dial) dial.onclick = () => viewReading((n + 1) % 10)
setSense(1)
qa('.sense').forEach((el, i) => {
  el.addEventListener('click', () => viewReading(i))
  el.onkeydown = (e) => {
    const way = ['ArrowLeft', 'ArrowUp'].includes(e.key)
      ? -1
      : ['ArrowRight', 'ArrowDown'].includes(e.key)
        ? 1
        : 0
    if (!way) return
    e.preventDefault()
    viewReading((i + way + 10) % 10)
    qa('.sense')[n].focus()
  }
})
q('.sample').onclick = () => explain(n)
let current = 0,
  seen = new Set(),
  chosen = -1,
  dark = false
function drawCase(reset = false) {
  const ex = cases[current]
  if (reset) {
    chosen = -1
    seen.clear()
    dark = false
    q('.sentence').innerHTML = ex.parts
      .map(
        (t, j) =>
          t +
          (j < 2
            ? '<button aria-label="' +
              (j ? '뒤' : '앞') +
              '의 ' +
              ex.word +
              '" data-part="' +
              j +
              '"></button>'
            : ''),
      )
      .join('')
    qa('[data-part]').forEach(
      (el, i) =>
        (el.onclick = () => {
          seen.add(i)
          chosen = i
          dark = false
          drawCase()
        }),
    )
  }
  attr(q('.original'), dark)
  q('.original').textContent = dark ? '색 켜기' : '색 끄기'
  q('.original').disabled = chosen < 0
  qa('[data-part]').forEach((el, i) => {
    attr(el, chosen === i)
    el.innerHTML = !dark && seen.has(i) ? paint(ex.word, ex.root[i]) : ex.word
  })
  const chosenHint =
    chosen < 0 ? '첫 번째와 두 번째 ‘' + ex.word + '’ 중 하나를 골라 보세요.' : ex.text[chosen]
  const output = q('.senses')
  output.innerHTML =
    chosen < 0
      ? '<div class="prompt">' + mark('search') + chosenHint + '</div>'
      : '<div class="found">' +
        (dark
          ? ''
          : Array.from(
              ex.word,
              (ch, i) =>
                '<span>' +
                roots[ch + ex.root[chosen][i]].hun +
                ' ' +
                gloss(ch + ex.root[chosen][i]) +
                '</span>',
            ).join('')) +
        '</div>' +
        '<p>' +
        chosenHint +
        '</p><div class="optional"><button class="more-hanja" aria-expanded="false">한자 보기 ' +
        mark('plus') +
        '</button><button class="other">' +
        (chosen ? '앞' : '뒤') +
        '의 ‘' +
        ex.word +
        '’ 보기 ' +
        mark('arrow') +
        '</button></div>'
  if (chosen >= 0) {
    let b = q('.more-hanja')
    b.onclick = () => {
      let show = b.getAttribute('aria-expanded') !== 'true'
      b.setAttribute('aria-expanded', show)
      b.textContent = show ? ex.root[chosen] + '  ·  접기' : '한자 보기 ＋'
    }
    q('.other').onclick = () => qa('[data-part]')[1 - chosen].click()
  }
  const makeScene = (i) =>
    ex.photo[i] === 'tap' ? tap : '<img alt="' + ex.text[i] + '" src="' + scenes[ex.photo[i]] + '">'
  q('.scene').classList.toggle('split', chosen < 0)
  q('.scene').innerHTML =
    chosen < 0
      ? [0, 1]
          .map(
            (i) =>
              '<button data-image="' +
              i +
              '" aria-label="' +
              (i ? '뒤' : '앞') +
              '의 장면 비추기">' +
              makeScene(i) +
              '</button>',
          )
          .join('')
      : makeScene(chosen)
  qa('[data-image]').forEach((el, i) => (el.onclick = () => qa('[data-part]')[i].click()))
}
qa('[data-case]').forEach(
  (el, i) =>
    (el.onclick = () => {
      current = i
      qa('[data-case]').forEach((z) => attr(z, z === el))
      drawCase(true)
    }),
)
q('.news-try').onclick = () => {
  const index = cases.findIndex((item) => item.word === '수도')
  q('[data-case="' + index + '"]').click()
  q('[data-part="0"]').focus({ preventScroll: true })
  q('#experiment').scrollIntoView({ block: 'start' })
}
q('.original').onclick = () => {
  dark = !dark
  drawCase()
}
q('.reset').onclick = () => drawCase(true)
drawCase(true)
const modal = q('#modal')
function popup(html, type = '') {
  if (modal.open) modal.close()
  modal.className = type
  modal.innerHTML = '<button class="x" aria-label="닫기" autofocus>' + mark('close') + '</button>' + html
  modal.setAttribute('aria-label', q('#modal h2')?.textContent || '비춤 연구소')
  q('.x').onclick = () => modal.close()
  modal.showModal()
}
modal.addEventListener('click', (e) => {
  if (e.target === modal && e.target.getBoundingClientRect) {
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close()
  }
})
modal.onclose = () => {
  if (!modal.open) modal.replaceChildren()
}
function explain(i) {
  reveal.hidden = true
  const [hun, key, word, base, sentence, meaning, name] = senses[i]
  popup(
    '<div class="mini">' +
      name +
      ' · ' +
      (i + 1) +
      '번째 빛</div><h2>' +
      hun +
      ' ' +
      gloss('수' + key) +
      '</h2><p>' +
      meaning +
      '</p><div class="definition">' +
      sentence.replace(word, paint(word, base)) +
      '</div><div class="extra">' +
      (i === 9 ? '지킬 수는 10번이라 금빛 별 하나예요. 찾을 수는 11번이라 별 둘, 필요할 수는 12번이라 별 셋이에요.' : '') +
      '</div><div class="optional"><button id="hs">한자 보기 ＋</button><button id="next-sense">다음 뜻 ' +
      mark('arrow') +
      '</button></div>',
    'meaning-dialog',
  )
  q('#hs').onclick = (e) =>
    (e.currentTarget.textContent = e.currentTarget.textContent.startsWith('한자')
      ? key + '  ·  접기'
      : '한자 보기 ＋')
  q('#next-sense').onclick = () => {
    setSense((i + 1) % 10)
    explain(n)
  }
}
q('[data-guide]').onclick = () => {
  popup(
    `<div class="mini">비춤 사전</div><h2>열 가지 색을 읽는 법</h2>
<p>비춤은 같은 소리로 읽는 한자들을 쓰임이 많은 순서에 따라 색으로 나눠요. ‘수’는 셈을 나타낼 때 빨강, 물을 나타낼 때 주황이에요. 다른 글자의 주황은 그 글자에서 두 번째로 자주 쓰이는 뜻이에요.</p>
<div class="scale">${senses.map(([hun, key, word, , , meaning, name], i) => '<button data-shade="' + i + '"><b style="color:' + roots['수' + key].color + '">' + (i + 1) + (i === 9 ? '+' : '') + ' ' + name + '</b> ' + hun + ' ' + gloss('수' + key) + '</button>').join('')}</div>
<p>색은 열 가지예요. 같은 음에서 9번은 은빛 ✦, 10번부터는 금빛이에요. 10번은 ★, 11번은 ★★, 12번부터는 ★★★로 구별해요.</p>
<div class="star-words">${[['수도', '首都'], ['수비', '守備'], ['수사', '搜査'], ['수요', '需要']].map(([word, root], i) => '<div><small>' + (i + 9) + '번</small><strong>' + paint(word, root) + '</strong></div>').join('')}</div>`,
    'meaning-dialog guidebox',
  )
  qa('[data-shade]').forEach(
    (e, i) =>
      (e.onclick = () => {
        setSense(i)
        explain(i)
      }),
  )
}
// One continuous edit keeps the same player, captions and user gesture across both news scenes.
q('.news-clip').onclick = () => {
  popup(
    `<h2>한파 뉴스와 봄이의 한마디</h2>
    <video controls playsinline preload="none" poster="${newsStill}" src="${storyClip}" aria-label="한파 뉴스부터 봄이의 한마디까지">
      <track kind="captions" label="한국어" srclang="ko" src="${storyCaptions}">
    </video>`,
    'movie',
  )
  q('.movie video').play().catch(() => { /* Native playback controls remain available. */ })
}
qa('[data-video]').forEach(
  (b) =>
    (b.onclick = () => {
      const film = b.dataset.video
      popup(
        '<h2>' +
          (film === 'wordverse' ? '비춤 어휘' : '비춤 픽쳐북') +
          ' 소개 영상</h2><video controls playsinline preload="none" src="' +
          pb +
          'films/' +
          film +
          '.mp4?v=' +
          (film === 'wordverse' ? 'eeb20ac5' : '09654a17') +
          '"></video>',
        'movie',
      )
      q('.movie video')
        .play()
        .catch(() => {})
    }),
)
q('#metrics').onclick = () => {
  popup('<h2>통계 설정</h2><p>방문 시각과 유입처, 경로 유형, 처음 연 화면의 종류를 기록해요. 가입하면 회원 정보에도 세 가지 분류가 남아요. 방문 통계에 검색어, 원본 주소나 아이 이름은 남기지 않아요.</p><p>이 기기에서 유입 통계와 비회원 학습 통계를 함께 끌 수 있어요. 학습 기록은 유지돼요.</p><button type="button" class="primary" id="measure"></button>', 'qrcode')
  const toggle = q('#measure')
  const show = () => {
    toggle.disabled = privacyMode()
    toggle.textContent = privacyMode() ? '브라우저에서 통계 차단 중' : measuring() ? '통계 끄기' : '통계 켜기'
  }
  toggle.onclick = () => { setMeasuring(!measuring()); show() }
  show()
}
q('#qr').onclick = () =>
  popup(
    '<h2>비춤 통합 홈</h2><img width="264" height="264" src="' +
      siteLink('/home-qr.svg') +
      '" alt="비춤넷 통합 홈 QR"><a href="' +
      site +
      '/">bichum.net</a>',
    'qrcode',
  )
setupHeader()
function openDictionary(text, browse) {
  void startFeed()
  openSchool(text, browse)
}
q('#star-sample').onclick = () => openDictionary('서울은 우리나라의 수도다. 축구 수비가 튼튼하다. 경찰이 사건을 수사했다. 쌀 수요가 늘었다.', false)
q('#search').onsubmit = (e) => {
  e.preventDefault()
  const t = q('#search input').value.trim()
  if (t) openDictionary(t, t.length < 4 && !/\s/.test(t))
  else q('#search input').focus()
}
qa('[data-query]').forEach(
  (b) =>
    (b.onclick = () => {
      q('#search input').value = b.dataset.query
      openDictionary(b.dataset.query, true)
    }),
)
