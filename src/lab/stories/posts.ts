import essayMarkdown from './essay.md?raw'
import { insertFigures, parseEssay, type FigureInsert, type StoryBlock } from './parse'

export type StoryPost = {
  slug: string
  category: string
  title: string
  subtitle: string
  date: string
  readingMinutes: number
  thumbnail: string
  excerpt: string
  blocks: StoryBlock[]
}

export const STORY_ASSET_DIR = 'lab/bichum-story/'

const firstEssay = parseEssay(essayMarkdown)

// The committed essay uses its own section titles. Figures follow the same
// narrative beats requested for the first 비춤 연구소 post.
const firstFigures: FigureInsert[] = [
  {
    after: 'subtitle',
    file: 'illus_01_classroom_pause.jpg',
    alt: '교과서를 읽다 멈춘 아이들과 함께 책을 들여다보는 교실 장면',
    kind: 'illustration',
  },
  {
    after: '천만에요. 저도 사전 찾아봅니다.',
    file: 'illus_02_dictionary_maze.jpg',
    alt: '두꺼운 사전 더미 앞에서 돋보기를 들고 막막해하는 아이들과 로봇',
    kind: 'illustration',
  },
  {
    after:
      '그리고 앞서 읽었던 문장에서처럼 저수지와 수문, 하류와 수위가 무엇인지 알게 되면 수문을 열었다는 순간, 그 그림들이 살아 움직이기 시작합니다.',
    file: 'illus_03_water_connected.jpg',
    alt: '책 위로 저수지와 수문, 강물이 이어지며 물이 흐르는 장면',
    kind: 'illustration',
  },
  {
    after:
      '저는 이렇게 머릿속에 그려진 그림들이 살아 움직이고, 또 다른 생각과 궁금증으로 이어지게 하는 동력이 바로 낱말 하나하나가 품고 있는 진짜 의미라고 생각합니다.',
    file: 'cap_01_reservoir_engine.png',
    alt: '비춤 사전에서 저수지 문장을 분석한 화면',
    caption: '비춤 사전에서 "저수지의 수문을 열었습니다. 잠시 후 하류의 수위가 높아졌습니다."를 분석한 실제 화면',
    kind: 'screenshot',
  },
  {
    after:
      '이를 바탕으로 같은 소리를 가진 한자들이 실제 우리말에서 얼마나 자주 쓰이는지 살펴보고, 그 빈도에 따라 순서를 정해 색을 입히기로 했습니다.',
    file: 'illus_04_prism_ten_lights.jpg',
    alt: '책 위의 프리즘에서 열 가지 빛깔이 펼쳐지는 장면',
    kind: 'illustration',
  },
  {
    after:
      '재미있게도 비춤에서 셈 수는 빨간색, 물 수는 주황색, 손 수는 노란색입니다. 그리고 열 번째 이후의 상대적으로 만나기 어려운 뜻들은 금색을 함께 사용합니다.',
    file: 'cap_02_ten_colors_su.png',
    alt: '같은 글자 수의 열 가지 뜻을 빈도순 빛깔로 구분한 화면',
    caption: "비춤 십색 체계 — 같은 글자 '수'의 열 가지 뜻을 빈도순 빛깔로 구분한 화면",
    kind: 'screenshot',
  },
  {
    after: '세상에, 아이가 스스로 낱말의 뜻을 궁금해하다니요.',
    file: 'illus_05_rainbow_to_gold.jpg',
    alt: '책 위의 은빛과 금빛 별을 발견한 아이들과 로봇',
    kind: 'illustration',
  },
  {
    after: '그리고 이곳, 비춤넷을 열었습니다.',
    file: 'cap_03_bichum_home.png',
    alt: '비춤 연구소 홈에서 비춤 어휘와 비춤 픽쳐북으로 이어지는 화면',
    caption: '비춤 어휘와 비춤 픽쳐북을 한곳에서 만나는 비춤 연구소(bichum.net)',
    kind: 'screenshot',
  },
  {
    after: 'end',
    file: 'illus_06_reading_journey.jpg',
    alt: '창가에서 그림책을 함께 읽으며 웃는 아이들과 로봇',
    kind: 'illustration',
  },
]

function readingMinutes(markdown: string) {
  const hangul = [...markdown].filter((ch) => ch >= '가' && ch <= '힣').length
  return Math.max(1, Math.round(hangul / 500))
}

export const posts: StoryPost[] = [
  {
    slug: 'read-but-not-understand',
    category: '비춤 연구소',
    title: firstEssay.title,
    subtitle: firstEssay.subtitle,
    date: '2026.12.25',
    readingMinutes: readingMinutes(essayMarkdown),
    thumbnail: 'illus_01_classroom_pause.jpg',
    excerpt: '바로, 소리 내어 읽는다는 행위와 이해한다는 행위 간의 괴리가 너무 크다는 것입니다.',
    blocks: insertFigures(firstEssay, firstFigures),
  },
]

export function postBySlug(slug: string) {
  return posts.find((post) => post.slug === slug)
}

export function storyAssetPath(file: string, pathname = location.pathname, base = import.meta.env.BASE_URL) {
  if (pathname.startsWith('/picbook')) return base + STORY_ASSET_DIR + file
  return '/' + STORY_ASSET_DIR + file
}

export function boardPath(pathname = location.pathname, base = import.meta.env.BASE_URL) {
  if (pathname.startsWith('/picbook')) return base + 'stories.html'
  return '/stories/'
}

export function postPath(slug: string, pathname = location.pathname, base = import.meta.env.BASE_URL) {
  if (pathname.startsWith('/picbook')) return boardPath(pathname, base) + '?post=' + encodeURIComponent(slug)
  return '/stories/' + slug + '/'
}

export function currentPostSlug(pathname = location.pathname, search = location.search) {
  const query = new URLSearchParams(search).get('post')
  if (query) return query
  const match = pathname.replace(/\/+$/, '').match(/\/stories\/([^/]+)$/)
  return match ? decodeURIComponent(match[1]) : ''
}
