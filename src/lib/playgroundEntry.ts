// Keep account hand-offs same-origin and independent of login IDs or return URLs.
function entryParams(game?: string | null, pack?: string | null) {
  const params = new URLSearchParams()
  if (game && /^[a-z][a-z0-9-]{0,39}$/.test(game)) params.set('game', game)
  if (pack && (!game || game === 'dongne') && /^[a-z]{1,20}$/.test(pack)) params.set('pack', pack)
  return params
}

export function playgroundPath(game?: string | null, pack?: string | null) {
  const query = entryParams(game, pack).toString()
  return '/playground/' + (query ? '?' + query : '')
}

export function playgroundAuthQuery(game?: string | null, pack?: string | null) {
  const query = entryParams(game, pack).toString()
  return '?from=playground' + (query ? '&' + query : '')
}

export function playgroundReturn(search: string) {
  const params = new URLSearchParams(search)
  if (params.get('from') !== 'playground') return null
  const game = params.get('game'), pack = params.get('pack')
  return { path: playgroundPath(game, pack), query: playgroundAuthQuery(game, pack) }
}
