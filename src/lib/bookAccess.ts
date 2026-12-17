import { useSchoolAccess } from '../hooks/useSchoolAccess'
import { useMemo } from 'react'
import { getEditableCatalogItems, type PicbookCatalogItem } from '../data/picbookCatalog'
import { FAMILY_PASS, GIFT } from './membership'
import { isFirebaseEnabled } from './firebase'
import { PASS_ALL } from '../data/passProducts'
import { useCustomPicbookStore } from '../state/customPicbookStore'
import { useMasterAuthStore } from '../state/masterAuthStore'
import { useUserAccountStore } from '../state/userAccountStore'

export type AccessContext = {
  classroom?: boolean
  loggedIn: boolean
  /** 보유한 이용권(분류 id 또는 'all') */
  passes: string[]
  /** 관리자·마스터 — 모든 책 미리보기 */
  staff: boolean
}

type Book = Pick<PicbookCatalogItem, 'category' | 'free' | 'malbitStory'> &
  Partial<Pick<PicbookCatalogItem, 'id'>>
// Only the dedicated Malbit fairy-tale series is restricted. Standard fairy tales,
// curriculum books and user-created books stay open even without an account.
export function isMalbitStory(book: Book) {
  return (
    book.category === 'fairy-tale' &&
    (book.malbitStory ?? /^malbit-(story|tale|fairy)-/.test(book.id ?? ''))
  )
}
export function canOpenBook(book: Book, ctx: AccessContext): boolean {
  if (!isMalbitStory(book) || ctx.staff) return true
  if (!ctx.loggedIn) return false
  return (
    !!ctx.classroom || [PASS_ALL, FAMILY_PASS, GIFT, book.category].some((id) => ctx.passes.includes(id))
  )
}

export function useAccessContext(): AccessContext {
  const classroom = Boolean(useSchoolAccess().access)
  const loggedIn = useUserAccountStore((s) => Boolean(s.sessionKey))
  const passes = useUserAccountStore((s) => s.passes)
  const isAdmin = useUserAccountStore((s) => s.isAdmin)
  const master = useMasterAuthStore((s) => s.isLoggedIn)
  return useMemo(
    () => ({ classroom, loggedIn, passes, staff: isAdmin || (master && !isFirebaseEnabled()) }),
    [classroom, loggedIn, passes, isAdmin, master],
  )
}

/** 관리자·마스터로 모든 책을 미리 보는 중인지 */
export function useStaffPreview(): boolean {
  return useAccessContext().staff
}

/** 내 보관함 — 지금 전체를 열 수 있는 책 */
export function useShelfBooks(): PicbookCatalogItem[] {
  const ctx = useAccessContext()
  const customBooks = useCustomPicbookStore((s) => s.books)
  return useMemo(
    () => getEditableCatalogItems().filter((b) => canOpenBook(b, ctx)),
    // customBooks: 관리자가 책을 추가·수정하면 다시 계산
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, customBooks],
  )
}
