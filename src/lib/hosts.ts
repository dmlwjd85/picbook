/** 공식 서비스와 미리보기에서 같은 출처의 /wordverse/ 를 쓰는 호스트인지 판별한다. */
export function usesSameOriginWordverse(hostname = globalThis.location?.hostname ?? '') {
  const host = hostname.toLowerCase()
  return (
    host === 'bichum.net' ||
    host === 'www.bichum.net' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.github.io') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com')
  )
}

/** 카드 결제창을 열 수 있는 호스트. GitHub Pages와 미승인 호스트는 제외한다. */
export function allowsStorefront(hostname: string, emulator = false) {
  const host = hostname.toLowerCase()
  if (emulator && (host === 'localhost' || host === '127.0.0.1')) return true
  return (
    host === 'bichum.net' ||
    host === 'www.bichum.net' ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com')
  )
}

export function isGithubPagesHost(hostname = globalThis.location?.hostname ?? '') {
  return hostname.toLowerCase().endsWith('.github.io')
}

export const OFFICIAL_ORIGIN = 'https://bichum.net'
export const LEGACY_PAGES_ORIGIN = 'https://dmlwjd85.github.io'
