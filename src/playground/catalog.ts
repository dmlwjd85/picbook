import { games } from '../lab/apps'
import { playgroundPath } from '../lib/playgroundEntry'
import mafia from './previews/games/mafia-night.webp'
import hockey from './previews/games/hockey.jpg'
import lens from './previews/games/lens.webp'
import aquarium from './previews/games/aquarium.webp'
import dhs from './previews/games/dhs-hanyang.webp'
import chess from '../../hosting/apps/icons/boardgameworld.webp'
import janggi from './previews/games/janggi.webp'

type Card = typeof games[number][1]['game'] & { id: string; name: string; href: string }

// Only games on the public Board Game World shelf belong here. The router also
// knows about invitation-only games. Never list them by iterating its routes.
const boards = [
  {
    id: 'mafia', name: '마피아 하우스', category: '추리 · 토론', cover: mafia,
    description: '친구들의 말을 듣고\n숨어 있는 마피아를 찾아요.',
    share: '혼자 추리하거나 친구들과 방을 만들어 놀아요. 같은 방에서 하려면 방장이 알려 준 번호를 입력해요.',
  },
  {
    id: 'hockey', name: '에어하키', category: '순발력 대결', cover: hockey,
    description: '퍽을 톡 쳐서\n상대 골대에 넣어요.',
    share: '혼자서 컴퓨터와 겨루거나 한 화면을 사이에 두고 두 사람이 마주 앉아 놀아요.',
  },
  {
    id: 'lens', name: '한눈탐정', category: '그림 찾기', cover: lens,
    description: '하트가 남아 있다면\n같은 테마에서 계속 도전!',
    share: '틀린 그림, 숨은 그림, 수상한 그림 중에서 무엇을 찾을지 골라요.',
  },
  {
    id: 'aquarium', name: '물빛정원', category: '나만의 어항', cover: aquarium,
    description: '물고기에게 밥을 주고\n나만의 물속 정원을 꾸며요.',
    share: '물결을 일으키면 물고기가 움직여요. 어항을 돌보며 새로운 물고기도 만나 보세요.',
  },
  {
    id: 'dhs', name: '조선 대행수', category: '무역 · 전략', cover: dhs,
    description: '물건을 사고팔며\n최고의 상인이 되어 봐요.',
    share: '혼자 장사에 도전하거나 친구들과 같은 방에 모여 실력을 겨뤄요.',
  },
  {
    id: 'chess', name: '체스', category: '두뇌 대결', cover: chess,
    description: '말의 움직임을 익히고\n상대의 킹을 몰아붙여요.',
    share: '처음이라면 배우기에서 시작해요. 대국을 보며 다음 수를 생각해 봐요.',
  },
  {
    id: 'janggi', name: '장기', category: '두뇌 대결', cover: janggi,
    description: '차와 포를 움직여\n상대의 궁을 노려요.',
    share: '장기판에서 말을 움직이는 법을 익히고 직접 대국에 도전해요.',
  },
]

export function boardTitle(play: string) {
  return boards.find(board => board.id === play)?.name
}

// Reuse the boardgame + play pair for links, QR codes, sign-in and game saves.
export const playgroundCards = games.flatMap<Card>(([id, app]) => {
  if (id === 'boardgame') {
    return boards.map(board => ({
      ...board, compact: true, action: board.id === 'lens' ? '테마 고르기' : '바로 시작',
      href: playgroundPath(id, null, new URLSearchParams({ play: board.id })),
    }))
  }
  return [{ ...app.game, id, name: app.name, href: id === 'catchhunter' ? app.href : playgroundPath(id) }]
})
