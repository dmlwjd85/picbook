import { readers, type Reader } from './familyProfile'
import { summarizeFamily } from './membership'
import lessons from '../data/memberLessons.json'
import catalog from '../data/growthStars.json'

export function growthRecord(data: Record<string, unknown>, child: Reader) {
  const current = readers(data.wordverseV1).find((r) => r.id === child.id)
  if (!current || current.name !== child.name || current.createdAt !== child.createdAt)
    throw Error('child changed')
  // Project only one profile. Shared typing, wallet and guest data never belong to a child.
  const field = (key: string) => (data[key] as Record<string, unknown> | undefined)?.[child.id]
  const [person] = summarizeFamily('', {
    wordverseV1: { [child.id]: field('wordverseV1') },
    typingSummary: { [child.id]: field('typingSummary') },
  }).people
  const { progress: p, name, balance, written, accuracy } = person
  const wallet = (field('wordverseV1') as { coinsV1?: { got?: number; used?: number } }).coinsV1
  const count = (n?: number) => (n && Number.isSafeInteger(n) && n > 0 ? n : 0)
  const found = new Set<number>()
  const stars = []
  const days = []
  for (const { day, solved } of p.records) {
    const [title, ...words] = lessons[day - 1]
    const slots = catalog.days[day - 1].slice()
    if (day === 1 && p.below) {
      ;[words[0], words[1]] = [words[1], words[0]]
      ;[slots[0], slots[1]] = [slots[1], slots[0]]
    }
    if (day === 100 && p.legacy100) {
      words[2] = '귀가'
      slots[2] = catalog.legacy
    }
    for (let i = 0; i < solved; i++) {
      for (const id of slots[i]) {
        if (found.has(id)) continue
        found.add(id)
        const { char, meaning, grade } = catalog.stars[id]
        stars.push({ char, meaning, color: catalog.colors[grade], day, word: words[i] })
      }
    }
    days.push({ day, title, words: words.slice(0, solved) })
  }
  const chapters = catalog.chapters.map(({ title, start, end }) => ({
    title,
    total: end - start,
    completed: p.records.filter((r) => r.day > start && r.day <= end && r.solved === 6).length,
  }))
  return {
    name,
    balance,
    earned: count(wallet?.got),
    used: count(wallet?.used),
    written,
    accuracy,
    days,
    stars,
    chapters,
    completed: p.days,
    reached: p.reached,
    solved: p.answers,
    total: catalog.stars.length,
    tracks: [
      { name: '청소년편', ...p.teen },
      { name: '성인편', ...p.adult },
      { name: '성인 교양편', ...p.culture },
    ].filter((t) => t.started),
  }
}
export type GrowthRecord = ReturnType<typeof growthRecord>

export function growthFilename(name: string, date: string) {
  const safe = name.normalize('NFC').replace(/[\\/:*?"<>|]/g, '_')
  return '비춤-성장기록-' + safe + '-' + date + '.pdf'
}
