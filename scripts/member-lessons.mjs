// From the picbook checkout: node scripts/member-lessons.mjs ../wordverse
// Only public lesson labels and words, never a reader or a journal.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const base = resolve(process.argv[2] || '../wordverse', 'src')
const pages = (dir) =>
  readdirSync(resolve(base, dir))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(resolve(base, dir, f), 'utf8')).days)
const intro = pages('course')
const labels = pages('letters').map((page, i) => {
  const day = intro[i] ?? page
  const targets = day.targets ?? day.missions.map((m) => m.target)
  if (!day.name || i + 1 !== day.id || targets.length !== 6) throw Error('Check day ' + (i + 1))
  return JSON.stringify([day.name, ...targets.map((t) => t.split('/')[0])])
})
if (labels.length !== 365) throw Error('Expected the full year')
writeFileSync(
  new URL('../src/data/memberLessons.json', import.meta.url),
  '[\n  ' + labels.join(',\n  ') + '\n]\n',
)

// Read the official calendars in their original order. The stored progress keys
// are word/root pairs and are independent of colour or the date of study.
import { createServer } from 'vite'
const server = await createServer({
  root: base,
  plugins: [
    {
      name: 'read-lesson-stars',
      transform(code, id) {
        if (id.endsWith('/expedition.ts'))
          return code.replace('function targetStars(', 'export function targetStars(')
      },
    },
  ],
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { teenDays } = await server.ssrLoadModule('/teenSchedule.ts')
  const { adultCalendar, conceptKey } = await server.ssrLoadModule('/generalTerms.ts')
  const { cultureCalendar } = await server.ssrLoadModule('/culture.ts')
  const tracks = {
    teen: teenDays.map((t) => t.key),
    adult: adultCalendar.map(conceptKey),
    culture: cultureCalendar.map(conceptKey),
  }
  for (const [name, keys] of Object.entries(tracks))
    if (keys.length !== 365 || new Set(keys).size !== 365) throw Error('Check calendar: ' + name)
  writeFileSync(
    new URL('../src/data/memberTracks.json', import.meta.url),
    JSON.stringify(tracks, null, 2) + '\n',
  )
  // Recover the exact stars earned for an answer, including contextual senses.
  // Only export the private helper in this local Vite session, never in the app.
  const { yearIndex } = await server.ssrLoadModule('/year.ts')
  const packs = (dir) =>
    readdirSync(resolve(base, dir))
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => JSON.parse(readFileSync(resolve(base, dir, f), 'utf8')))
  const schedule = yearIndex(packs('course'), packs('letters'))
  globalThis.__SCHEDULE__ = schedule
  const { targetStars, totalStars, earnedFrom } = await server.ssrLoadModule('/expedition.ts')
  const { colors } = await server.ssrLoadModule('/lexicon.ts')
  const ids = new Map()
  const stars = []
  const encode = (target) =>
    targetStars(target).map((s) => {
      if (!ids.has(s.id)) {
        ids.set(s.id, stars.length)
        stars.push({ char: s.char, meaning: s.displayGloss, grade: s.rank })
      }
      return ids.get(s.id)
    })
  const days = schedule.targets.map((row) => row.map(encode))
  const legacy = encode('귀가/돌아가다')
  if (ids.size !== totalStars) throw Error('Star count changed')
  const chapters = schedule.chapters.map(({ title, start, end }) => ({ title, start, end }))
  function verify(day, below, day100Word) {
    const row = days[day].slice()
    if (below) [row[0], row[1]] = [row[1], row[0]]
    if (day100Word) row[2] = legacy
    for (let count = 1; count <= 6; count++) {
      const steps = Array(day).fill(0).concat(count)
      const ref = [...earnedFrom({ steps, below, day100Word }).stars].map((s) => ids.get(s.id))
      if (ref.join() !== [...new Set(row.slice(0, count).flat())].join())
        throw Error('Inconsistent star list on day ' + (day + 1))
    }
  }
  days.forEach((_, i) => verify(i))
  verify(0, true)
  verify(99, false, '귀가')
  writeFileSync(
    new URL('../src/data/growthStars.json', import.meta.url),
    JSON.stringify({ chapters, colors, stars, days, legacy }) + '\n',
  )
} finally {
  delete globalThis.__SCHEDULE__
  await server.close()
}
