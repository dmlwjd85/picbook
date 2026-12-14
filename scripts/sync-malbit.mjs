// Usage: node scripts/sync-malbit.mjs <trusted Wordverse checkout>
// Bundle only the public editorial dictionary. No runtime requests or student data.
import { buildSync } from 'esbuild'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'

const root = process.argv[2]
if (!root) throw Error('Wordverse 저장소 경로를 지정하세요.')
const { outputFiles } = buildSync({
  entryPoints: [resolve(root, 'src/lexicon.ts')],
  bundle: true, write: false, platform: 'node', format: 'esm',
})
const { senses } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
const rows = []
for (const { char, root, gloss, rank, links } of senses) {
  if (!root || !gloss || !Number.isInteger(rank) || rank < 0 || rank > 9) throw Error(char + root)
  rows.push([char + root.normalize('NFC'), gloss, rank + 1, [...new Set(links.map(row => row[0]))]])
}
const content = rows.map(row => '  ' + JSON.stringify(row)).join(',\n')
writeFileSync(new URL('../src/data/malbitBase.json', import.meta.url), '[\n' + content + '\n]\n')
console.log(rows.length + '개 말빛 의미를 반영했습니다.')
