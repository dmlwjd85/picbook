import { PICBOOK_CATEGORIES, type PicbookCategoryId } from './picbookCategories'

/** 전체 이용권 — 모든 분류를 연다 */
export const PASS_ALL = 'all' as const
export type PassId = PicbookCategoryId | typeof PASS_ALL

export type PassProduct = {
  id: PassId
  label: string
  description: string
}

/** 코드 등록용 분류. 결제 가격은 서버에서만 관리한다. */
export const PASS_PRODUCTS: PassProduct[] = [
  ...PICBOOK_CATEGORIES.filter((c) => c.id !== 'etc' && c.id !== 'history').map((c) => ({
    id: c.id as PassId,
    label: `${c.label} 이용권`,
    description: c.description,
  })),
  { id: PASS_ALL, label: '전체 이용권', description: '모든 분류의 픽쳐북을 이용해요' },
]

export function passLabel(id: string): string {
  return PASS_PRODUCTS.find((p) => p.id === id)?.label ?? id
}

/** 비로그인·미구매 체험에서 열어 주는 문장 수(책마다 앞에서부터) */
export const TRIAL_SENTENCE_COUNT = 2
