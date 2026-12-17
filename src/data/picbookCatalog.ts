import { playImageUrl } from '../lib/playImageUrl'
import { createElementaryProverbsPack } from './elementaryProverbsPack'
import { createCustomPicbookPack } from '../lib/createCustomPicbookPack'
import { normalizeProductKey } from '../lib/productKey'
import { getPackContentVersion } from './packContentVersions'
import { useCustomPicbookStore } from '../state/customPicbookStore'
import type { CustomPicbookRecord } from '../types/customPicbook'
import type { ReadingPack } from '../types/pack'
import { CONTENT_PICBOOKS } from './contentPicbooks'
import type { PicbookCategoryId } from './picbookCategories'

const base = import.meta.env.BASE_URL

export type PicbookCatalogItem = {
  id: string
  title: string
  subtitle: string
  /** 서점 카드 설명 */
  blurb: string
  author: string
  coverImage: string
  /** 분류 — 서점·홈에서 묶어 보여 준다 */
  category: PicbookCategoryId
  /** 교과 분류일 때 학년·과목 */
  grade?: number
  subject?: string
  /** 학기와 단원이 없는 교과 책은 종합편으로 표시 */
  semester?: 1 | 2
  unit?: number
  /** 한국사 통사 순서 */
  chapter?: number
  /** 매거진 테두리·책등 톤 (tailwind gradient 조각) */
  magazineTone: string
  /** 정규화된 제품키와 비교 */
  productKey: string
  /** 마스터·배포용 표시 키 */
  productKeyDisplay: string
  listPrice: string
  /** 제품키 없이 무료로 바로 서재에 추가 */
  free?: boolean
  /** 말빛 동화 시리즈만 true */
  malbitStory?: boolean
  /** 출판 예정 — 키 입력 불가 */
  comingSoon?: boolean
  /** 팩 수정 시 올리면 구매자 재생에 자동 반영 */
  contentVersion: string
  loadPack: () => ReadingPack
}

function unavailablePack(): never {
  throw new Error('출판 예정인 책입니다.')
}

/** 판매·배포용 카탈로그 (신규 팩은 여기에 등록) */
export const PICBOOK_CATALOG: PicbookCatalogItem[] = [
  {
    id: 'elementary-proverbs',
    title: '초등 필수 속담',
    subtitle: '가는 말이 고와야 오는 말이 곱다',
    blurb:
      '속담 문장을 따라 쓰면 6컷 만화가 순서대로 바뀝니다. 30편 — 그림의 떡·금강산도 식후경·누워서 떡 먹기 등.',
    author: 'PicBook',
    coverImage: playImageUrl(`${base}demo/proverbs/proverbs-cover.png`),
    category: 'proverb',
    magazineTone: 'from-emerald-600 via-teal-500 to-sky-600',
    productKey: normalizeProductKey('PICBOOK-PROVERBS-2026'),
    productKeyDisplay: 'PICBOOK-PROVERBS-2026',
    listPrice: '₩9,000',
    contentVersion: getPackContentVersion('elementary-proverbs'),
    loadPack: createElementaryProverbsPack,
  },
  {
    id: 'coming-constitution',
    title: '대한민국 헌법 여정',
    subtitle: '출판 예정',
    blurb: '헌법 제정 과정을 그림과 타이핑으로 따라가는 PicBook. 곧 서점에 올라옵니다.',
    author: 'PicBook',
    coverImage: `${base}demo/samgwon-1.png`,
    category: 'curriculum',
    grade: 6,
    subject: '사회',
    magazineTone: 'from-slate-600 via-slate-500 to-slate-700',
    productKey: normalizeProductKey('PICBOOK-CONSTITUTION-TBA'),
    productKeyDisplay: '—',
    listPrice: '출판 예정',
    comingSoon: true,
    contentVersion: getPackContentVersion('coming-constitution'),
    loadPack: unavailablePack,
  },
  {
    id: 'coming-election',
    title: '선거와 민주주의',
    subtitle: '출판 예정',
    blurb: '투표·대표·견제의 흐름을 한 팩으로. 준비 중입니다.',
    author: 'PicBook',
    coverImage: `${base}demo/samgwon-5.png`,
    category: 'curriculum',
    grade: 6,
    subject: '사회',
    magazineTone: 'from-indigo-700 via-violet-600 to-purple-800',
    productKey: normalizeProductKey('PICBOOK-ELECTION-TBA'),
    productKeyDisplay: '—',
    listPrice: '출판 예정',
    comingSoon: true,
    contentVersion: getPackContentVersion('coming-election'),
    loadPack: unavailablePack,
  },
]

// 대량 제작 픽북(src/content/picbooks/*.json) — 코드에 든 팩과 id가 겹치면 싣지 않는다
for (const item of CONTENT_PICBOOKS) {
  if (!PICBOOK_CATALOG.some((b) => b.id === item.id)) PICBOOK_CATALOG.push(item)
}

export function customRecordToCatalogItem(meta: CustomPicbookRecord): PicbookCatalogItem {
  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle,
    blurb: meta.blurb,
    author: meta.author,
    coverImage: meta.coverImage,
    category: meta.category ?? 'etc',
    grade: meta.grade,
    subject: meta.subject,
    free: meta.free,
    magazineTone: meta.magazineTone,
    productKey: meta.productKey,
    productKeyDisplay: meta.productKeyDisplay,
    listPrice: meta.listPrice,
    contentVersion: meta.contentVersion,
    loadPack: () => createCustomPicbookPack(meta),
  }
}

/** 편집·재생용 — 출판 예정 제외 + 마스터가 만든 픽북 */
export function getEditableCatalogItems(): PicbookCatalogItem[] {
  const custom = useCustomPicbookStore.getState().books.map(customRecordToCatalogItem)
  return [...PICBOOK_CATALOG.filter((b) => !b.comingSoon), ...custom]
}

export function getCatalogItem(id: string): PicbookCatalogItem | undefined {
  const custom = useCustomPicbookStore.getState().books.find((b) => b.id === id)
  if (custom) return customRecordToCatalogItem(custom)
  return PICBOOK_CATALOG.find((b) => b.id === id)
}

export function findCatalogByProductKey(rawKey: string): PicbookCatalogItem | undefined {
  const key = normalizeProductKey(rawKey)
  if (!key) return undefined
  const custom = useCustomPicbookStore
    .getState()
    .books.find((b) => b.productKey === key)
  if (custom) return customRecordToCatalogItem(custom)
  return PICBOOK_CATALOG.find((b) => !b.comingSoon && b.productKey === key)
}

export function getUnlockedCatalogItems(unlockedIds: string[]): PicbookCatalogItem[] {
  return getEditableCatalogItems().filter((b) => unlockedIds.includes(b.id))
}
