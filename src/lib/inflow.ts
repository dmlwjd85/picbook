import { measuring } from './guestKey'

export const origins = {
  naver: '네이버',
  naver_blog: '네이버 블로그',
  naver_cafe: '네이버 카페',
  google: '구글',
  daum: '다음',
  bing: '빙',
  youtube: '유튜브',
  kakao: '카카오톡',
  instagram: '인스타그램',
  facebook: '페이스북',
  indischool: '인디스쿨',
  teacher: '교사 공유',
  school: '학교 안내',
  qr: 'QR 코드',
  other: '기타 외부',
  direct: '직접 · 확인 불가',
}
export const media = {
  search: '검색',
  social: '소셜 · 공유',
  referral: '다른 사이트',
  qr: 'QR 코드',
  paid: '광고',
  link: '안내 링크',
  direct: '직접 · 확인 불가',
}
export const pages = {
  home: '비춤 연구소',
  experiment: '십색·문해력 체험',
  dictionary: '비춤 사전',
  wordverse: '비춤 어휘',
  picbook: '비춤 픽쳐북',
  number: '비춤 수학',
  diary: '쨈 교실',
  catchhunter: '캐치헌터',
  tools: '도구모음',
  apps: '설치형 앱',
  playground: '놀이터',
  school: '학교에서 비춤 쓰기',
  signup: '회원가입',
  lens: '한눈 탐정',
  chimera: '키메라 디펜스',
  mafia: '마피아 하우스',
  hockey: '에어하키',
  aquarium: '물빛정원',
  dhs: '조선 대행수',
  chess: '체스',
  janggi: '장기',
  starlight: '별빛 옷장',
  dongne: '동네방네',
}
export const labels = { source: origins, medium: media, landing: pages }
export type Origin = { source: keyof typeof origins; medium: keyof typeof media; landing: keyof typeof pages }
export type Visit = Origin & { id: string; first: number; last: number; sent: boolean }
export const sourceCollection = 'guestSourcesV1'
export const store = 'bichum:entry:v1'
export const idle = 1800000
const games = [
  'lens',
  'chimera',
  'mafia',
  'hockey',
  'aquarium',
  'dhs',
  'chess',
  'janggi',
  'starlight',
  'catchhunter',
  'dongne',
]
function known<T extends object>(dict: T, key: unknown): key is Extract<keyof T, string> {
  return typeof key === 'string' && Object.hasOwn(dict, key)
}
export function readOrigin(raw: unknown): Origin | undefined {
  if (!raw || typeof raw !== 'object') return
  const { source, medium, landing } = raw as Partial<Origin>
  if (known(origins, source) && known(media, medium) && known(pages, landing))
    return { source, medium, landing }
}
export function landingPage(url: URL): Origin['landing'] | undefined {
  if (url.searchParams.get('study') === 'classroom' && /^\/picbook\/?$/.test(url.pathname)) return 'dictionary'
  const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '')
  if (!path)
    return url.hash === '#experiment' ? 'experiment' : url.hash === '#dictionary' ? 'dictionary' : 'home'
  if (/^\/explore(?:\/(?:fox|lion|dolphin|whale))?$/.test(path)) return 'experiment'
  if (['/words/su', '/words/sudo', '/words/susang'].includes(path)) return 'dictionary'
  if (path === '/picbook/engine') return 'dictionary'
  if (path === '/picbook/signup') return 'signup'
  if (path === '/picbook/school' || path === '/picbook/school/trial') return 'school'
  if (path === '/picbook/trial') return 'picbook'
  if (path === '/playground' || path.startsWith('/playground/')) {
    const game = path.split('/')[2] || url.searchParams.get('game')
    const key = game === 'boardgame' ? url.searchParams.get('play') : game
    return key && games.includes(key) && known(pages, key) ? key : 'playground'
  }
  if (path === '/picbook/together') return 'home'
  const main = path.slice(1)
  if (
    ['wordverse', 'picbook', 'diary', 'tools', 'number', 'apps', 'catchhunter'].includes(main) &&
    known(pages, main)
  )
    return main
}
function referringSite(refer: string): Origin['source'] {
  let host = ''
  try {
    host = new URL(refer).hostname.toLowerCase()
  } catch {
    return 'direct'
  }
  const is = (domain: string) => host === domain || host.endsWith('.' + domain)
  if (
    !host ||
    is('bichum.net') ||
    is('accounts.google.com') ||
    is('picbook-app-f0ce0.firebaseapp.com') ||
    is('picbook-app-f0ce0.web.app')
  )
    return 'direct'
  if (is('blog.naver.com')) return 'naver_blog'
  if (is('cafe.naver.com')) return 'naver_cafe'
  if (is('naver.com') || is('naver.me') || host === 'com.nhn.android.search') return 'naver'
  if (is('google.com') || is('google.co.kr') || host === 'com.google.android.googlequicksearchbox')
    return 'google'
  if (is('daum.net')) return 'daum'
  if (is('bing.com')) return 'bing'
  if (is('youtube.com') || is('youtu.be') || host === 'com.google.android.youtube') return 'youtube'
  if (is('kakao.com') || is('kakao.link') || host === 'com.kakao.talk') return 'kakao'
  if (is('instagram.com') || host === 'com.instagram.android') return 'instagram'
  if (is('facebook.com') || is('fb.com')) return 'facebook'
  if (is('indischool.com')) return 'indischool'
  if (is('hs.kr') || is('ms.kr') || is('es.kr') || is('school.kr')) return 'school'
  return 'other'
}
const aliases = new Map<string, Origin['source']>([
  ['kakaotalk', 'kakao'],
  ['kakao_talk', 'kakao'],
  ['katalk', 'kakao'],
  ['yt', 'youtube'],
  ['ig', 'instagram'],
  ['fb', 'facebook'],
  ['blog_naver', 'naver_blog'],
  ['cafe_naver', 'naver_cafe'],
  ['naverblog', 'naver_blog'],
  ['navercafe', 'naver_cafe'],
  ['네이버', 'naver'],
  ['카카오톡', 'kakao'],
  ['구글', 'google'],
  ['블로그', 'naver_blog'],
  ['카페', 'naver_cafe'],
])
export function classify(url: URL, refer = ''): Origin | undefined {
  const landing = landingPage(url)
  if (!landing) return
  const param = (name: string) =>
    url.searchParams
      .get('utm_' + name)
      ?.trim()
      .toLowerCase()
      .replace(/-/g, '_') || ''
  const tag = param('source'),
    via = param('medium')
  const source = tag
    ? known(origins, tag)
      ? tag
      : (aliases.get(tag) ?? 'other')
    : via === 'qr'
      ? 'qr'
      : referringSite(refer)
  if (via === 'social' && source === 'direct') return { source: 'other', medium: 'social', landing }
  const medium: Origin['medium'] =
    via === 'qr' || source === 'qr'
      ? 'qr'
      : ['ads', 'paid', 'ppc', 'cpc', 'display', 'cpm', 'paid_social'].includes(via)
        ? 'paid'
        : source === 'direct'
          ? via
            ? 'link'
            : 'direct'
          : via === 'organic'
            ? 'search'
            : known(media, via)
              ? via
              : ['naver', 'google', 'daum', 'bing'].includes(source)
                ? 'search'
                : ['kakao', 'youtube', 'instagram', 'facebook'].includes(source)
                  ? 'social'
                  : tag
                    ? 'link'
                    : 'referral'
  return { source, medium, landing }
}
export function currentVisit(now = Date.now()): Visit | undefined {
  if (!measuring()) return
  try {
    const v = JSON.parse(sessionStorage.getItem(store) || 'null')
    const origin = readOrigin(v)
    if (
      origin &&
      typeof v.id === 'string' &&
      /^[a-f0-9]{32}$/.test(v.id) &&
      Number.isFinite(v.first) &&
      Number.isFinite(v.last) &&
      v.first <= v.last &&
      now >= v.last &&
      now - v.last < idle &&
      now - v.first < 86400000
    )
      return { ...origin, id: v.id, first: v.first, last: v.last, sent: v.sent === true }
  } catch {
    /* Storage is optional. */
  }
}
export function rememberVisit(v: Visit) {
  try {
    if (measuring()) sessionStorage.setItem(store, JSON.stringify(v))
  } catch {
    /* private browsing */
  }
}
export function startVisit(url: URL, ref: string, now = Date.now(), reload = false): Visit | undefined {
  const category = classify(url, ref)
  if (!category || !measuring()) return
  const old = currentVisit(now)
  const campaign = url.searchParams.has('utm_source') || url.searchParams.has('utm_medium')
  if (
    old &&
    (reload ||
      (!campaign && category.source === 'direct') ||
      (old.source === category.source && old.medium === category.medium))
  ) {
    const v = { ...old, last: now }
    rememberVisit(v)
    return v
  }
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  const v = { ...category, id, first: now, last: now, sent: false }
  rememberVisit(v)
  return currentVisit(now)
}
