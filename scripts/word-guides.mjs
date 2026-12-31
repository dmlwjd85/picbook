import { cases, senses } from '../src/lab/notes.js'
import { tap } from '../src/lab/art.js'

const style = `
*{box-sizing:border-box}#bichum-screen[aria-pressed="false"]{display:none!important}body{margin:0;color:#182545;font:17px/1.7 system-ui,sans-serif;background:linear-gradient(155deg,#eef4ff,transparent 540px),#fafbff;word-break:keep-all}
main{max-width:920px;margin:auto;padding:0 clamp(18px,4vw,38px) 80px}
nav,footer,header{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
nav{justify-content:space-between;padding:22px 0 30px}nav img{width:31px;vertical-align:middle;margin-right:9px}
a{color:#4943ae;text-decoration:none;font-weight:750}a:hover{text-decoration:underline}nav a:first-child{font-size:20px;color:#182545}
small{font-weight:750;color:#554ac0;letter-spacing:.03em}h1{font-size:clamp(29px,4.2vw,42px);line-height:1.28;letter-spacing:-.055em;margin:8px 0 18px}
p{margin:6px 0}blockquote{font-size:clamp(21px,3.2vw,28px);line-height:1.58;border-left:4px solid #968afa;margin:20px 0;padding:3px 0 3px 18px;letter-spacing:-.035em}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:24px 0}article,details{background:white;border-radius:22px;overflow:hidden;border:1px solid #dee4f6;box-shadow:0 8px 30px #25246606}
figure{margin:0;aspect-ratio:1.8;overflow:hidden;background:#dcecff}figure img,figure svg{display:block;width:100%;height:100%;object-fit:cover}
section,details{padding:20px}section h2{margin:6px 0;font-size:21px;line-height:1.45}section small{font-size:15px;display:block;margin-top:12px}
b{font-weight:850;border-bottom:3px solid var(--light);color:var(--ink)}strong{background:#191f44;padding:4px 14px;border-radius:12px;font-size:30px;margin-right:10px;white-space:nowrap}
strong b{color:var(--light);border:none}summary{font-weight:750;cursor:pointer;color:#453bad}
header{margin:27px 0}header a{padding:13px 22px;border-radius:16px;background:#5342c2;color:white}
header a+a{color:#5143ab;background:#edeaff}
footer{padding:20px 0;border-top:1px solid #d9deed;font-size:15px;gap:14px 28px}
@media(max-width:600px){.grid{grid-template-columns:1fr;gap:15px}body{font-size:16px}nav{font-size:14px}section{padding:16px}header a{padding:11px 15px}nav a:first-child{font-size:18px}}
`
const light = [
  '#ff8585',
  '#ffad59',
  '#ffe275',
  '#68eab3',
  '#77caff',
  '#99a3ff',
  '#caa1ff',
  '#ff9ad7',
  '#d2dbea',
  '#ffcb4e',
]
const ink = [
  '#c83142',
  '#b15208',
  '#826000',
  '#087158',
  '#116cc2',
  '#4648b5',
  '#7b3abc',
  '#ac3271',
  '#536887',
  '#896100',
]
export const articles = [
  [
    'susang',
    '수상 스키와 수상하다, 두 ‘수상’은 어떻게 다를까요?',
    '물 위를 달리는 수상 스키와 상을 받는 수상. 같은 소리의 한자어가 문장 속에서 어떻게 달라지는지 두 장면으로 알아봐요.',
    'ski',
  ],
  [
    'sudo',
    '수도권의 수도와 얼어붙은 수도는 어떤 뜻일까요?',
    '우리나라의 수도와 집에 물을 보내는 수도를 한파 뉴스 한 문장에서 찾아요. 앞뒤 낱말을 보고 두 가지 뜻을 구별해 보세요.',
    'capital',
  ],
  [
    'su',
    '수학, 수영, 박수에 숨은 ‘수’의 열 가지 뜻',
    '셈 수, 물 수, 손 수부터 지킬 수까지. 초등학생이 자주 만나는 한자어 예문과 십색으로 같은 소리에 담긴 여러 뜻을 알아봐요.',
    'stargazers',
  ],
]
export function guide(index, entries, pictures) {
  const [, title] = articles[index]
  const paint = (ch, root) => {
    const i = Math.min(10, entries[ch + root].grade) - 1
    return `<b style="--light:${light[i]};--ink:${ink[i]}">${ch}</b>`
  }
  const marked = (word, root) => [...word].map((ch, i) => paint(ch, root[i])).join('')
  const example = cases[index]
  const quiz = [
    [
      '친구가 수상 소감을 말했어요. 어떤 장면일까요?',
      '상을 받은 친구가 기쁜 마음을 말해요. ‘소감’이 뜻을 고르는 힌트예요.',
    ],
    [
      '여행 책에서 “프랑스의 수도는 파리예요”를 읽었어요. 어떤 수도일까요?',
      '나라와 도시 이름이 나왔으니 한 나라의 중심 도시를 뜻해요.',
    ],
    [
      '“운동장에서 수비수가 골문을 지켰어요.” 첫 번째 수는 무슨 뜻일까요?',
      '골문을 지키고 있어요. 수비에 들어 있는 첫 글자는 지킬 수예요.',
    ],
  ][index]
  const body = example
    ? `<p>문장을 읽으며 두 장면을 머릿속에 그려 보세요.</p>
    <blockquote>${example.parts[0]}${marked(example.word, example.root[0])}${example.parts[1]}${marked(example.word, example.root[1])}${example.parts[2]}</blockquote>
    <div class="grid">${example.root
      .map(
        (root, i) => `<article>
      <figure>${example.photo[i] === 'tap' ? tap : `<img src="${pictures[example.photo[i]]}" alt="${example.text[i]}">`}</figure>
      <section><h2><strong>${marked(example.word, root)}</strong> ${i ? '뒤' : '앞'}에 나온 ${example.word}</h2>
      <small>${[...root].map((r, n) => entries[example.word[n] + r].hun + ' ' + paint(example.word[n], r)).join(' · ')}</small>
      <p>${example.text[i]}</p><p>‘${example.hint[i]}’에 주목해 보세요.</p></section></article>`,
      )
      .join('')}</div>`
    : `<p>수학은 셈을 하고, 수영은 물에서 하고, 박수는 손으로 쳐요. 비춤은 같은 소리에 담긴 뜻을 구별할 수 있게 자주 쓰이는 순서에 따라 색을 붙여요.</p>
     <div class="grid">${senses
       .map(
         ([hun, key, word, root, sentence, meaning, color], i) => `<article><section>
     <small>${i + 1} · ${color} · ${hun} ${paint('수', key)}</small><h2><strong>${marked(word, root)}</strong></h2>
     <p>${sentence}</p><p>${meaning}</p></section></article>`,
       )
       .join('')}</div>`
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="/picbook/bichum.svg"><style>${style}</style></head>
    <body><main><nav><a href="/"><img src="/picbook/bichum.svg" alt="">비춤 연구소</a><a href="/#dictionary">비춤 사전 ↗</a></nav>
    <small>문장 속 한자어 · ${example ? '동음이의어' : '비춤 십색'}</small><h1>${title}</h1>${body}
    <details><summary>${quiz[0]}</summary><p>${quiz[1]}</p></details>
    <header><a href="/explore/">3분 문해력 탐험 →</a><a href="/#experiment">십색 체험하기 →</a><a href="/wordverse/">비춤 어휘 시작하기</a></header>
    <footer>${articles
      .filter((_, n) => n !== index)
      .map(([slug, name]) => `<a href="/words/${slug}/">${name}</a>`)
      .join('')}</footer>
    </main></body></html>`
}
