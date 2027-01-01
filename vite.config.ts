import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages: https://dmlwjd85.github.io/picbook/
const builtAt = Date.now()
export default defineConfig({
  define: { __BICHUM_BUILD__: builtAt },
  plugins: [react(), {
    name: 'bichum-release',
    generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: 'release.json', source: JSON.stringify({ builtAt }) })
      // Everything /diary/ loads, for its offline copy. build-hosting.mjs reads
      // this list and leaves it out of the published files.
      const chunks = Object.values(bundle).filter((v) => v.type === 'chunk')
      const files = new Set<string>()
      const follow = (name: string) => {
        const chunk = chunks.find((v) => v.fileName === name)
        if (!chunk || files.has(name)) return
        files.add(name)
        ;[...chunk.imports, ...chunk.dynamicImports].forEach(follow)
      }
      chunks.filter((v) => v.facadeModuleId?.endsWith('/diary.html')).forEach((v) => follow(v.fileName))
      this.emitFile({ type: 'asset', fileName: 'diary-files.json', source: JSON.stringify([...files]) })
    },
  }],
  base: '/picbook/',
  build: { rollupOptions: { input: { app: 'index.html', lab: 'lab.html', explore: 'explore.html', diary: 'diary.html', playground: 'playground.html', tools: 'tools.html', stories: 'stories.html' } } },
})
