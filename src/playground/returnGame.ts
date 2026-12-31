import { playgroundPath } from '../lib/playgroundEntry'
import { activeChild } from '../lib/familyProfile'

// A single hand-off to wordverse in this tab. Never copy a room invitation,
// a host role, a save or a family identifier into a URL.
const key = 'bichum:star-game:v1'
export function rememberGame(uid: string | null, child: string | undefined,
  game: string, play: string, pack: string | null, title: string) {
  try {
    sessionStorage.removeItem(key)
    if (!uid || !child || activeChild(uid) !== child || game === 'catchhunter') return
    const path = playgroundPath(game, pack, new URLSearchParams({ play }))
    if (game === 'boardgame' && !path.includes('&play=')) return
    sessionStorage.setItem(key, JSON.stringify({ uid, child, path, title, at: Date.now() }))
  } catch {
    // Storage may be disabled. The ordinary lesson link still works.
  }
}
