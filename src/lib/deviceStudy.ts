import { wordverseHome } from './trial'

// Wordverse alone reads and merges the actual journal. Only route a shared-origin
// login to that confirmation screen, without putting any progress in the URL.
export function reviewDeviceStudy(from: string, uid: string | null) {
  if (!uid || uid.startsWith('local:') || !wordverseHome.startsWith('/')) return false
  if (from !== '/together' && from !== '/bookshelf') return false
  try {
    if (localStorage.getItem('malbit:guest-linked:1')) return false
    const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')
    const log = read('malbit:week:1')
    const stars = read('malbit:discovery:v1')
    const progress =
      Array.isArray(log?.steps) &&
      log.steps.some((n: unknown) => Number.isInteger(n) && Number(n) > 0 && Number(n) <= 6)
    if (
      !progress &&
      !log?.retry?.length &&
      !log?.general?.length &&
      !log?.teenV1 &&
      !log?.adultV1 &&
      !(stars?.found?.length > 1) &&
      !stars?.loop &&
      !read('malbit:treasures:1')?.length
    )
      return false
    sessionStorage.removeItem('malbit:defer:' + uid)
  } catch {
    return false
  }
  window.location.replace(wordverseHome + '?merge=' + (from === '/bookshelf' ? 'bookshelf' : 'together'))
  return true
}
