// Public launch links only. Every entry appears in 비춤 연구소 → 비춤 앱.
// Adding a game also publishes its start button and classroom QR in 놀이터.
import planet from './p5.webp'
import pages from './pages.svg'
import star from '../assets/together/hunter-star.webp'
import sejong from '../playground/sejong-cheer.webp'
import lake from '../../hosting/catchhunter/assets/picturebook/lake.webp'
import river from '../assets/together/river.webp'

type Game = {
  category: string
  cover: string
  action: string
  description: string
  share: string
}
type LabApp = {
  name: string
  href: string
  labHref?: string
  summary: string
  image?: string
  icon?: string
  game?: Game
}

export const apps: Record<string, LabApp> = {
  wordverse: { name: '비춤 어휘', href: '/wordverse/', image: planet, summary: '낱말의 뜻을 익히고 헌터로 성장해요.' },
  picbook: { name: '비춤 픽쳐북', href: '/picbook/', image: pages, summary: '문장을 따라 쓰며 그림책을 완성해요.' },
  dictionary: { name: '비춤 사전', href: '/#dictionary', icon: 'search', summary: '문장 속 한자어의 뜻을 찾아봐요.' },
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
    labHref: '/playground/#dongne',
    summary: '역사 인물과 우리 고장을 여행해요.',
    game: {
      category: '우리 고장 보드게임', cover: river, action: '여행 시작',
      description: '역사 인물과 명소를 모아\n나만의 도시를 키워요.',
      share: '친구들과 함께할 때는 동네방네에서 ‘참가하기’를 누르고 방 번호를 입력해요.',
    },
  },
  school: { name: '학교에서 비춤 쓰기', href: '/picbook/school/', icon: 'book', summary: '우리 교실의 학습 공간으로 들어가요.' },
}

export const games = Object.entries(apps).filter((entry): entry is [string, LabApp & { game: Game }] => !!entry[1].game)
export function siteLink(href: string, host = location.hostname) {
  return host.endsWith('.github.io') && href.startsWith('/') ? 'https://bichum.net' + href : href
}
export function shareLink(href: string) {
  return new URL(href, 'https://bichum.net/').href
}
