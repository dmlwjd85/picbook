// Public launch links only. Every entry appears in 비춤 연구소 → 비춤 앱.
// Adding a game also publishes its start button and classroom QR in 놀이터.
// Adding a tool also publishes its card in 도구모음.
import planet from './p5.webp'
import pages from './pages.svg'
import numberArt from './number.svg'
import star from '../assets/together/hunter-star.webp'
import sejong from '../playground/sejong-cheer.webp'
import lake from '../playground/previews/lake.webp'
import chimera from '../../hosting/apps/icons/chimera-defense.webp'
import boardgame from '../../hosting/apps/icons/boardgameworld.webp'
import starlight from '../../hosting/apps/icons/starlight-wardrobe.webp'
import river from '../playground/previews/river.webp'
import classroom from '../tools/classroom.webp'
import assignment from '../tools/assignment.svg'
import diaryCover from '../tools/diary.webp'

type Game = {
  compact?: boolean
  category: string
  cover: string
  action: string
  description: string
  share: string
}
type Tool = {
  category: string
  cover: string
  action: string
  description: string
  // A trial with made-up data. Never link to a real school from here.
  practice?: { name: string; href: string }
}
type LabApp = {
  name: string
  href: string
  summary: string
  image?: string
  icon?: string
  game?: Game
  tool?: Tool
}

export const apps: Record<string, LabApp> = {
  wordverse: { name: '비춤 어휘', href: '/wordverse/', image: planet, summary: '낱말의 뜻을 익히고 헌터로 성장해요.' },
  picbook: { name: '비춤 픽쳐북', href: '/picbook/', image: pages, summary: '문장을 따라 쓰며 그림책을 완성해요.' },
  diary: {
    name: '쨈 교실', href: '/diary/', image: '/diary/art/jam-192.png',
    summary: '선생님의 하루를 담는 교실 다이어리예요.',
    tool: {
      category: '교실 다이어리', cover: diaryCover, action: '다이어리 열기',
      description: '하루 기록과 교무수첩, 업무 예산을 한 권에 담아요.\n로그인하지 않고 먼저 체험해 볼 수도 있어요.',
    },
  },
  number: { name: '비춤 수학', href: '/number/', image: numberArt, summary: '빛을 묶고 길이를 재며 수의 관계를 발견해요.' },
  dictionary: { name: '비춤 사전', href: '/#dictionary', icon: 'search', summary: '문장 속 한자어의 뜻을 찾아봐요.' },
  chimera: {
    name: '키메라 디펜스', href: 'https://dmlwjd85.github.io/chimera-defense/', image: chimera,
    summary: '동물 친구들을 합쳐 마계 군단을 막아요.',
    game: {
      compact: true,
      category: '전략 디펜스', cover: chimera, action: '전투 시작',
      description: '동물 친구들을 합쳐서\n몰려오는 적을 막아요.',
      share: '카메라로 비추면 키메라 디펜스가 열려요. 첫 화면에서 게임 시작을 눌러 보세요.',
    },
  },
  boardgame: {
    name: '보드게임월드', href: 'https://dmlwjd85.github.io/bgw/', image: boardgame,
    summary: '혼자서도 친구와도 보드게임을 즐겨요.',
    game: {
      compact: true,
      category: '두뇌 보드게임', cover: boardgame, action: '게임 고르기',
      description: '체스부터 에어하키까지\n친구와 한 판 겨뤄요.',
      share: '카메라로 비추고 함께할 게임을 골라요. 인원수에 따라 게임을 찾을 수 있어요.',
    },
  },
  starlight: {
    name: '별빛 옷장', href: 'https://dmlwjd85.github.io/shw/', image: starlight,
    summary: '인형과 방을 꾸며 나만의 작품을 만들어요.',
    game: {
      compact: true,
      category: '인형 스티커북', cover: starlight, action: '꾸미기 시작',
      description: '옷과 소품을 골라서\n나만의 인형을 꾸며요.',
      share: '로그인하고 같은 아이의 우주를 고르면 다른 기기에서도 작품집과 꾸민 방을 이어서 볼 수 있어요.',
    },
  },
  catchhunter: {
    name: '캐치헌터', href: '/catchhunter/', image: star,
    summary: '책 속 한자어를 비추고 뜻별을 모아요.',
    game: {
      category: '카메라 사냥', cover: lake, action: '사냥 시작',
      description: '책 속 한자어를 비추고\n뜻별 카드를 모아요.',
      share: '비춤 아이디로 로그인하고 같은 우주를 고르면 헌터 랭크와 가방이 이어져요.',
    },
  },
  dongne: {
    name: '동네방네', href: 'https://dmlwjd85.github.io/dongne/', image: sejong,
    summary: '역사 인물과 우리 고장을 여행해요.',
    game: {
      category: '우리 고장 보드게임', cover: river, action: '여행 시작',
      description: '역사 인물과 명소를 모아\n나만의 도시를 키워요.',
      share: '친구들과 함께할 때는 동네방네에서 ‘참가하기’를 누르고 방 번호를 입력해요.',
    },
  },
  // The roster drafts live in this origin's browser storage. Open the original address
  // instead of copying or framing it, or teachers lose sight of their saved work.
  assignment: {
    name: '쨈\'s 반배정 노트', href: 'https://dmlwjd85.github.io/sb/class/', image: assignment,
    summary: '우리 반 명단부터 새 학년 반배정까지 도와요.',
    tool: {
      category: '새 학년 준비', cover: classroom, action: '반배정 열기',
      description: '담임 선생님이 명단과 조건을 적으면\n부장 선생님이 모아서 반을 나눠요.',
      practice: { name: '가상 명단으로 연습', href: 'https://dmlwjd85.github.io/sb/class/practice.html?role=tour&new=1' },
    },
  },
  school: { name: '학교에서 비춤 쓰기', href: '/picbook/school/', icon: 'book', summary: '우리 교실의 학습 공간으로 들어가요.' },
}

export const games = Object.entries(apps).filter((entry): entry is [string, LabApp & { game: Game }] => !!entry[1].game)
export const tools = Object.entries(apps).filter((entry): entry is [string, LabApp & { tool: Tool }] => !!entry[1].tool)
export function siteLink(href: string, host = location.hostname) {
  return host.endsWith('.github.io') && href.startsWith('/') ? 'https://bichum.net' + href : href
}
export function shareLink(href: string) {
  return new URL(href, 'https://bichum.net/').href
}
