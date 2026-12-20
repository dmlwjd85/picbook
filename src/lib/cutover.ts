import { isGithubPagesHost, OFFICIAL_ORIGIN } from './hosts'

export type CutoverFlag = {
  enabled: boolean
  redirect: boolean
  origin: string
}

const DISABLED: CutoverFlag = { enabled: false, redirect: false, origin: OFFICIAL_ORIGIN }

export function parseCutoverFlag(raw: unknown, env = import.meta.env.VITE_PAGES_CUTOVER as string | undefined): CutoverFlag {
  const fromEnv = (env ?? '').trim().toLowerCase()
  if (fromEnv === 'redirect') return { enabled: true, redirect: true, origin: OFFICIAL_ORIGIN }
  if (fromEnv === '1' || fromEnv === 'banner' || fromEnv === 'yes')
    return { enabled: true, redirect: false, origin: OFFICIAL_ORIGIN }
  if (!raw || typeof raw !== 'object') return DISABLED
  const data = raw as { enabled?: unknown; redirect?: unknown; origin?: unknown }
  const origin = typeof data.origin === 'string' && data.origin.startsWith('https://') ? data.origin.replace(/\/$/, '') : OFFICIAL_ORIGIN
  return {
    enabled: data.enabled === true,
    redirect: data.redirect === true,
    origin,
  }
}

export function officialUrl(path = globalThis.location?.pathname ?? '/', search = '', hash = '', origin = OFFICIAL_ORIGIN) {
  return origin + path + search + hash
}

export async function readCutoverFlag(): Promise<CutoverFlag> {
  const envFlag = parseCutoverFlag(null)
  if (envFlag.enabled) return envFlag
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'cutover.json', { cache: 'no-store', credentials: 'omit' })
    if (!response.ok) return DISABLED
    return parseCutoverFlag(await response.json(), '')
  } catch {
    return DISABLED
  }
}

export async function startPagesCutover() {
  if (!isGithubPagesHost()) return
  const flag = await readCutoverFlag()
  if (!flag.enabled) return
  const next = officialUrl(location.pathname, location.search, location.hash, flag.origin)
  if (flag.redirect) {
    location.replace(next)
    return
  }
  window.dispatchEvent(new CustomEvent('bichum:cutover', { detail: { ...flag, next } }))
}
