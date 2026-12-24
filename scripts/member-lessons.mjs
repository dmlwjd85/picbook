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
} finally {
  await server.close()
}
