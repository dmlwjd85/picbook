// Keep account hand-offs same-origin and independent of login IDs or return URLs.
const games = new Map([
  ['hockey', 'hockey/'], ['mansion', 'mansion/'], ['aquarium', 'aquarium/'],
  ['lens', 'lens/'], ['chess', 'chess/'], ['janggi', 'chess/#janggi'],
  ['gems', 'gems/'], ['dhs', 'gems/dhs/'], ['mafia', 'mafia/'], ['rr', 'rr/'],
])

export function boardPath(id: string) { return games.get(id) }

// Board Game World's own shelf belongs to the store app. On the web, a board game
// without a name means the playground list. Only the old classic room has no name.
export function boardShelf(play?: string | null, view?: string | null) {
  return !games.has(play || '') && view !== 'classic'
}

function entryParams(game?: string | null, pack?: string | null, extra?: URLSearchParams) {
  const params = new URLSearchParams()
  if (game && /^[a-z][a-z0-9-]{0,39}$/.test(game)) params.set('game', game)
  if (pack && (!game || game === 'dongne') && /^[a-z]{1,20}$/.test(pack)) params.set('pack', pack)
  if (!game && !pack && extra?.get('chimera') === 'records') params.set('chimera', 'records')
  if (game === 'boardgame' && extra) {
    const play = extra.get('play') || ''
    if (games.has(play)) params.set('play', play)
    for (const key of ['room', 'join']) {
      const code = extra.get(key)
      if (code && /^[A-Za-z0-9-]{1,32}$/.test(code)) params.set(key, code)
    }
    if (extra.get('role') === 'host') params.set('role', 'host')
    const view = extra.get('view')
    if (view && /^(learn|watch|practice|host|rooms|play|solo|classic)$/.test(view)) params.set('view', view)
  }
  return params
}

export function playgroundPath(game?: string | null, pack?: string | null, extra?: URLSearchParams) {
  const query = entryParams(game, pack, extra).toString()
  return '/playground/' + (query ? '?' + query : '')
}

export function playgroundAuthQuery(game?: string | null, pack?: string | null, extra?: URLSearchParams) {
  const query = entryParams(game, pack, extra).toString()
  return '?from=playground' + (query ? '&' + query : '')
}

export function playgroundReturn(search: string) {
  const params = new URLSearchParams(search)
  if (params.get('from') !== 'playground') return null
  const game = params.get('game'), pack = params.get('pack')
  return { path: playgroundPath(game, pack, params), query: playgroundAuthQuery(game, pack, params) }
}
