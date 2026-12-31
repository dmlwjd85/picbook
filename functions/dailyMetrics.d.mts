export type Digest = {
  sales: number; paid: number; refunds: number; cancelled: number; joined: number; active: number
}
type Doc = Record<string, unknown>
type Key = { id: string; data: Doc }
export const DAY: number
export function reportEnd(now: number): number
export function reportId(end: number): string
export function activeReaders(data: Doc, end: number): number
export function buildDigest(end: number, joined: number, families: Doc[], sales: Key[], refunds: Key[]): Digest
