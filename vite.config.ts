import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages: https://dmlwjd85.github.io/picbook/
const builtAt = Date.now()
export default defineConfig({
  define: { __BICHUM_BUILD__: builtAt },
  plugins: [react(), {
    name: 'bichum-release',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'release.json', source: JSON.stringify({ builtAt }) })
    },
  }],
  base: '/picbook/',
  build: { rollupOptions: { input: { app: 'index.html', lab: 'lab.html', diary: 'diary.html', playground: 'playground.html', tools: 'tools.html' } } },
})
