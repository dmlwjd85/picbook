import { Timestamp } from 'firebase/firestore'
import { studyDetail } from './memberStudy'
import { coins } from './playgroundFamily'
import { logField } from './coinLog'
import { readers } from './familyProfile'
import { passLabel } from '../data/passProducts'

export const FAMILY_PASS = 'family30'
export const GIFT = 'familyGift'
export const DAY = 86400000

export type PassInfo = {
  id: string
  days?: number
  source: string
  grantedAt: string
  expiresAt: string
  state: string
  orderId: string
  amount: number
}
type Row = Record<string, unknown>
export function row(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {}
}
function txt(v: unknown) {
  return typeof v === 'string' ? v.slice(0, 120) : ''
}
export function numeric(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0
}
export function asPass(id: string, data: Row): PassInfo {
  return {
    id,
    source: txt(data.source),
    grantedAt: txt(data.grantedAt),
    expiresAt: txt(data.expiresAt),
    state: txt(data.state),
    amount: numeric(data.amount),
    orderId: txt(data.orderId),
  }
}
export function isActive(p: PassInfo, now = Date.now()) {
  if (p.id.startsWith('voucher_'))
    return (
      (p.source === 'masterCoupon' || p.source === 'smartstore') &&
      p.state === 'active' &&
      Date.parse(p.expiresAt) > now
    )
  if (p.state && p.state !== 'active') return false
  if (p.id === FAMILY_PASS && (p.source !== 'toss' || p.state !== 'active')) return false
  if (p.id === GIFT && (p.source !== 'gift' || p.state !== 'active')) return false
  return (p.id !== GIFT && p.id !== FAMILY_PASS && !p.expiresAt) || Date.parse(p.expiresAt) > now
}
export function openPasses(items: PassInfo[], now = Date.now()) {
  return [
    ...new Set(
      items.filter((p) => isActive(p, now)).map((p) => (p.id.startsWith('voucher_') ? FAMILY_PASS : p.id)),
    ),
  ]
}
export function passName(id: string, days?: number) {
  if (id.startsWith('voucher_')) return days ? '가족 통합 ' + days + '일권' : '가족 통합 이용권'
  return id === FAMILY_PASS ? '가족 통합 30일권' : id === GIFT ? '가족 초대권' : passLabel(id)
}
export function sourceName(p: PassInfo) {
  if (p.source === 'masterCoupon') return '마스터 쿠폰'
  if (p.source === 'smartstore') return '스마트스토어 구매'
  if (p.state === 'unverified') return '인증 대기'
  return p.source === 'key'
    ? '코드 등록'
    : p.source === 'gift'
      ? '관리자 지급'
      : p.source === 'toss'
        ? '카드 결제'
        : '기존 이용권'
}
export function passStatus(p: PassInfo) {
  if (p.state === 'unverified') return '확인 필요'
  return isActive(p)
    ? '이용 중'
    : p.state === 'revoked'
      ? '회수'
      : p.state === 'cancelled'
        ? '결제 취소'
        : '만료'
}
export function when(value: string | number, long = false) {
  const date = new Date(value)
  if (!value || !Number.isFinite(+date)) return '—'
  return date.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(long ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}
export function money(n: number) {
  return n.toLocaleString('ko-KR') + '원'
}
// Lesson number, never days elapsed since signup. Never add siblings' progress.
export function readyForDay100(doc: Row) {
  const family = row(doc.wordverseV1)
  return readers(family).some((child) => {
    const data = row(family[child.id])
    const book = row(Object.hasOwn(data, 'bookV2') ? data.bookV2 : data.book)
    const steps = row(book.week).steps
    return (
      Array.isArray(steps) &&
      steps.length >= 99 &&
      Array.from({ length: 99 }, (_, i) => steps[i]).every((n) => n === 6)
    )
  })
}
export function summarizeFamily(uid: string, doc: Row) {
  const family = row(doc.wordverseV1)
  const typing = row(doc.typingSummary)
  const people = readers(family).map((child) => {
    const data = row(family[child.id])
    const book = row(Object.hasOwn(data, 'bookV2') ? data.bookV2 : data.book)
    const progress = studyDetail(book.week)
    const { days } = progress
    // Server acknowledgment is distinct from a device's journal timestamp.
    const savedAt = data.savedAt instanceof Timestamp ? data.savedAt.toMillis() : 0
    const legacy = Object.hasOwn(data, 'bookV2') && data.book ? studyDetail(row(data.book).week) : undefined
    const previousReach = legacy && legacy.reached > progress.reached ? legacy.reached : 0
    const typingLog = reading(typing[child.id])
    const learned = progress.learned || typingLog.written > 0
    return {
      id: child.id,
      name: child.name,
      balance: coins(row(data.coinsV1)),
      coinLog: data[logField],
      masterTotal: numeric(row(data.coinsV1).masterTotal),
      days,
      percent: percent(days, 365),
      updated: numeric(book.updatedAt),
      savedAt,
      previousReach,
      ...typingLog,
      progress,
      learned,
      lastStudy: Math.max(progress.learned ? numeric(book.updatedAt) : 0, typingLog.last),
    }
  })
  const shared = reading(typing.family)
  const last = Math.max(0, shared.last, ...people.map((p) => p.lastStudy))
  const completed = people.reduce((sum, p) => sum + p.days, 0)
  return {
    uid,
    backfilled: doc.typingSummaryVersion === 1,
    name: txt(doc.nickname),
    login: txt(doc.loginId),
    joined: txt(doc.createdAt),
    people,
    shared,
    last,
    percent: percent(completed, 365 * people.length),
    completed,
    written: shared.written + people.reduce((s, p) => s + p.written, 0),
  }
}
export function percent(n: number, total: number) {
  if (!total) return 0
  return n >= total ? 100 : Math.min(99.9, Math.round((n * 1000) / total) / 10)
}
function reading(value: unknown) {
  const summary = row(value)
  const written = numeric(summary.written)
  return {
    written,
    last: numeric(summary.last),
    accuracy: written ? Math.min(100, Math.round(numeric(summary.correct) / written)) : 0,
  }
}
export type FamilySummary = ReturnType<typeof summarizeFamily>

export function normalizeMember(value: string) {
  return value
    .normalize('NFKC')
    .replace(/[\s\u200b-\u200d\ufeff]+/gu, '')
    .toLowerCase()
}

export function matchesFamily(m: FamilySummary, term: string) {
  const query = normalizeMember(term)
  return (
    !query ||
    [m.login, m.name, ...m.people.map((p) => p.name)].some((value) => normalizeMember(value).includes(query))
  )
}

export function memberCounts(rows: FamilySummary[], now: number) {
  const children = rows.flatMap((m) => m.people)
  return {
    profiles: children.length,
    learners: children.filter((c) => c.learned).length,
    active: children.filter((c) => c.learned && c.lastStudy >= now - 7 * DAY).length,
    families: rows.filter((m) => m.people.some((c) => c.learned) || m.shared.written > 0).length,
  }
}
