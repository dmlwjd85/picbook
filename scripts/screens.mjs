import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const controls = new URL('../hosting/screens/', import.meta.url)
const css = await readFile(new URL('button.css', controls), 'utf8')
const js = await readFile(new URL('button.js', controls), 'utf8')
const marker = '<style data-bichum-screen>'
const block = marker + css + '</style>\n<script type="module">\n' + js + '\n</script>\n'

// Install in the final hosting tree, including separately built Wordverse
// and offline readers. No dependency on the lab bundle or a second request.
export async function attachScreens(out) {
  async function visit(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        await visit(new URL(encodeURIComponent(entry.name) + '/', dir))
      } else if (entry.isFile() && /^(index|lab|playground|rhythm)\.html$/.test(entry.name)) {
        const url = new URL(entry.name, dir)
        const html = await readFile(url, 'utf8')
        if (html.includes('data-own-fullscreen') || html.includes(marker) || /<meta[^>]+http-equiv=["']?refresh/i.test(html)) continue
        if (!/<\/head>/i.test(html)) throw Error('Missing document head: ' + url.pathname)
        await writeFile(url, html.replace(/<\/head>/i, () => block + '</head>'))
      }
    }
  }
  await visit(out)
  // Catchhunter caches its own HTML on install. Invalidate only its previous
  // build when the embedded control changes.
  const sw = new URL('catchhunter/sw.js', out)
  const source = await readFile(sw, 'utf8')
  const version = createHash('sha256').update(block).digest('hex').slice(0, 12)
  await writeFile(sw, source.replace(/const VERSION="([a-z0-9]+)(?:-screen-[a-z0-9]+)?"/i, 'const VERSION="$1-screen-' + version + '"'))
}
