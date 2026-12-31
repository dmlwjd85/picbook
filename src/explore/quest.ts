import animals from './animals.json'

export { animals }
export const ids = ['fox', 'lion', 'dolphin', 'whale'] as const
export type Animal = (typeof ids)[number]
export type Skill = Exclude<Animal, 'whale'>
export const skills = ['fox', 'dolphin', 'lion'] as const
export const places = ['달빛 숲', '물결 호수', '별빛 문']
export const art = (n: number | string) =>
  '/catchhunter/assets/' + (typeof n === 'number' ? 'growth/' : 'picturebook/') + n + '.webp'
export const isAnimal = (name: unknown): name is Animal => ids.some((id) => id === name)
export function invite(path: string) {
  const id = /^\/explore\/([a-z]+)(?:\/(?:index\.html)?)?$/.exec(path)?.[1]
  return isAnimal(id) ? id : undefined
}
export const shareAddress = (id: Animal) => 'https://bichum.net/explore/' + id + '/?utm_medium=social'
export const journey = [
  { skill: 'fox', art: 40 },
  { skill: 'dolphin', art: 41 },
  { skill: 'lion', art: 34 },
  { skill: 'fox', art: ['sail', 'award'] },
  { skill: 'dolphin', art: ['temperature', 'sail'] },
  { skill: 'lion', art: 27 },
] as const
export type Question = {
  story: string
  ask: string
  right: string
  wrong: [string, string]
  clue: string
  explain: string
  word?: [string, string]
  map?: boolean
}
// The place and the skill stay fixed when the story changes on replay.
// Highlight only after an answer. Brackets mark the contextual evidence.
export const stories: Question[][] = [
  [
    {
      story: '봄이가 나무에 달린 배를 한입 베어 물었어. [아삭!] 달콤한 물이 입안에 가득 찼지.',
      ask: '봄이가 만난 ‘배’는?',
      right: '과일',
      wrong: ['물 위에 뜨는 배', '우리 몸의 배'],
      clue: '아삭!',
      explain: '나무에서 열리고 베어 물면 아삭! 먹는 과일인 배야.',
    },
    {
      story: '하루가 땅에서 밤을 주웠어. [가시투성이 껍질]을 열자 반질반질한 알맹이가 쏙!',
      ask: '여기서 ‘밤’은 뭘까?',
      right: '먹는 열매',
      wrong: ['해가 진 뒤의 시간', '밤하늘의 별'],
      clue: '가시투성이 껍질',
      explain: '가시가 뾰족한 밤송이 속에는 먹는 밤이 들어 있어.',
    },
  ],
  [
    {
      story: '보물 지도를 펼쳤어. [가운데는 깃발], 그 왼쪽엔 나무, 오른쪽엔 바위가 그려져 있어.',
      ask: '어떤 지도가 맞을까?',
      right: '나무 깃발 바위',
      wrong: ['바위 깃발 나무', '나무 바위 깃발'],
      map: true,
      clue: '가운데는 깃발',
      explain: '깃발부터 놓고 양옆을 봐. 왼쪽에 나무, 오른쪽에 바위가 있지.',
    },
    {
      story: '봄이가 길을 알려 줬어. “왼쪽부터 보자. [바위 다음에 나무]가 있어. 맨 끝은 깃발이야.”',
      ask: '봄이가 말한 길은?',
      right: '바위 나무 깃발',
      wrong: ['깃발 나무 바위', '바위 깃발 나무'],
      map: true,
      clue: '바위 다음에 나무',
      explain: '왼쪽의 바위에서 출발해 나무를 지나면 깃발에 닿아.',
    },
  ],
  [
    {
      story: '호수에 도착했어. “수중 동굴에서 만나자!” [수영의 ‘수’는 물]이고 ‘중’은 가운데나 속을 뜻해.',
      ask: '‘수중’ 동굴은 어디에 있을까?',
      right: '물속',
      wrong: ['구름 속', '숲속'],
      clue: '수영의 ‘수’는 물',
      word: ['수중', '水中'],
      explain: '‘수’는 물, ‘중’은 그 속이야. 그래서 ‘수중’은 물속이지. 물고기와 나란히 헤엄칠 수 있겠다!',
    },
    {
      story: '“수면에 별이 떠 있어!” 하루가 호수를 가리켰어. [‘수’는 물], ‘면’은 물건의 겉을 뜻해.',
      ask: '별빛이 비치는 ‘수면’은?',
      right: '물의 겉면',
      wrong: ['잠을 자는 일', '호수 바닥'],
      clue: '‘수’는 물',
      word: ['수면', '水面'],
      explain: '거울처럼 반짝이는 물의 겉면이야. 잠을 자는 ‘수면’과 소리만 같아.',
    },
  ],
  [
    {
      story: '호숫가에서 수상 택시를 탔어. 우리가 지나온 자리엔 [하얀 물결]이 길게 남았지.',
      ask: '‘수상’ 택시는 어디로 달릴까?',
      right: '물 위로',
      wrong: ['땅속으로', '차도 위로'],
      clue: '하얀 물결',
      word: ['수상', '水上'],
      explain: '하얀 물결은 물 위를 달린 흔적이야. 수상 스키에도 같은 ‘수상’이 들어가.',
    },
    {
      story: '호숫가 그림 대회에서 봄이가 수상했어. 이름이 불리자 무대에 올라가 [금메달]을 받았지.',
      ask: '‘수상했다’는 무슨 뜻일까?',
      right: '상을 받았다',
      wrong: ['물 위에 떴다', '무언가 이상했다'],
      clue: '금메달',
      word: ['수상', '受賞'],
      explain: '메달을 받았으니 여기서는 상을 받았다는 뜻이야. 물 위를 뜻하는 ‘수상’과 달라.',
    },
  ],
  [
    {
      story: '“호수의 수온이 [어제보다 뚝 떨어졌어요].” 반디의 소식에 봄이가 물고기를 걱정했어.',
      ask: '봄이가 뭐라고 했을까?',
      right: '“물고기 춥겠다!”',
      wrong: ['“물이 더 따뜻해졌네!”', '“물이 다 사라졌네!”'],
      clue: '어제보다 뚝 떨어졌어요',
      word: ['수온', '水溫'],
      explain: '수온은 물이 얼마나 따뜻하거나 차가운지를 말해. 수온이 내려가면 물이 더 차가워져.',
    },
    {
      story:
        '호수에 있던 작은 배가 [점점 작게 보이더니] 저 멀리 점 하나가 됐어. 하루는 선착장에 그대로 서 있었어.',
      ask: '배는 어떻게 움직였을까?',
      right: '하루에게서 멀어졌어',
      wrong: ['하루에게 다가왔어', '제자리에 가만있었어'],
      clue: '점점 작게 보이더니',
      explain: '같은 배라도 멀리 가면 작게 보여. 하루는 계속 같은 곳에서 바라봤어.',
    },
  ],
  [
    {
      story: '별빛 문에 암호가 나타났어. “물에 들어가는 일.” [입구의 ‘입’은 들어가다]라는 뜻이야.',
      ask: '문을 열 낱말을 골라 봐!',
      right: '입수',
      wrong: ['입학', '입장'],
      clue: '입구의 ‘입’은 들어가다',
      word: ['입수', '入水'],
      explain: '들어간다는 ‘입’과 물을 뜻하는 ‘수’를 이어 봐. 풍덩, 물에 들어가는 일이야!',
    },
    {
      story:
        '문에 “물의 깊이를 말해 줘!”라고 쓰여 있어. [‘심’은 깊다]라는 뜻이래. 앞에는 물을 뜻하는 글자를 붙여 봐.',
      ask: '어떤 낱말로 문을 열까?',
      right: '수심',
      wrong: ['수온', '수면'],
      clue: '‘심’은 깊다',
      word: ['수심', '水深'],
      explain: '물과 깊다는 뜻을 이으면 물의 깊이가 돼. 수심이 깊은 곳에서는 발이 바닥에 닿지 않아.',
    },
  ],
]

export type Run = { path: number; seed: number; answers: number[]; step: number; pick?: Animal }
export const fresh = (path = 0): Run => ({ path, seed: Math.floor(Math.random() * 1e6), answers: [], step: 0 })
export function question(run: Run, n: number) {
  const q = stories[n][run.path]
  const position = ((run.seed % 3) + (Math.floor(run.seed / 3) % 2 ? 1 : 2) * n + Math.floor(n / 3)) % 3
  const options = [...q.wrong]
  options.splice(position, 0, q.right)
  const { skill, art } = journey[n]
  return { ...q, options, position, skill, art: typeof art === 'number' ? art : art[run.path] }
}
export function scores(run: Run) {
  const points = { fox: 0, dolphin: 0, lion: 0 }
  run.answers.forEach((v, n) => {
    const q = question(run, n)
    if (q.position === v) points[q.skill]++
  })
  const total = points.fox + points.lion + points.dolphin
  const best = Math.max(...Object.values(points))
  const choices: Animal[] = total === journey.length ? ['whale'] : skills.filter((s) => points[s] === best)
  return { points, total, choices }
}
export function restore(data: string | null): Run | undefined {
  try {
    const r = JSON.parse(data || 'null')
    if (
      !r ||
      ![0, 1].includes(r.path) ||
      !Number.isInteger(r.seed) ||
      r.seed < 0 ||
      r.seed >= 1e6 ||
      !Number.isInteger(r.step) ||
      r.step < 0 ||
      r.step > journey.length ||
      !Array.isArray(r.answers) ||
      r.answers.length > journey.length ||
      ![r.step, r.step + 1].includes(r.answers.length) ||
      r.answers.some((v: unknown) => typeof v !== 'number' || ![0, 1, 2].includes(v))
    )
      return
    if (r.pick !== undefined && (r.step !== journey.length || !scores(r).choices.includes(r.pick))) return
    return r as Run
  } catch {
    return
  }
}
const moves: Record<string, [string, string]> = {
  'fox/fox': ['쌍둥이 달빛 탐정', '단서 하나를 두 번 비춰 숨은 뜻을 찾아!'],
  'fox/lion': ['황금 발자국', '숲에 찍힌 발자국이 황금 낱말로 변해!'],
  'fox/dolphin': ['달빛 파도타기', '흩어진 단서를 물결에 실어 한 장면으로!'],
  'fox/whale': ['달빛 은하수', '꼬리에 숨긴 별들이 밤하늘에 지도를 그려!'],
  'lion/lion': ['태양의 포효', '두 사자가 외치면 낱말 퍼즐이 착착 맞아!'],
  'lion/dolphin': ['햇살 물보라', '말 한 조각에 햇살이 닿자 무지개가 피어나!'],
  'lion/whale': ['태양을 품은 바다', '사자의 갈기가 바다에 닿자 금빛 별이 쏟아져!'],
  'dolphin/dolphin': ['쌍둥이 소용돌이', '같은 문장으로 상상한 두 장면이 빙글빙글!'],
  'dolphin/whale': ['별바다 잠수', '두 꼬리가 물결을 가르면 별로 가득한 바닷속이 열려!'],
  'whale/whale': ['두 우주의 만남', '두 마리 고래의 노래가 새로운 은하를 열어!'],
}
export const combo = (a: Animal, b: Animal) =>
  moves[[a, b].sort((x, y) => ids.indexOf(x) - ids.indexOf(y)).join('/')]
