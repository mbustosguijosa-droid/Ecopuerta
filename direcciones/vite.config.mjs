import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
// Las tres propuestas en un solo archivo, sin dependencias externas. No forma parte de la web pública.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: false,
  css: { postcss: { plugins: [] } },
  build: { outDir: process.env.SALIDA, emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, target: 'es2022' },
  plugins: [{
    name: 'un-archivo', enforce: 'post',
    generateBundle(_, b) {
      const h = b['index.html']
      let s = String(h.source)
      for (const [n, a] of Object.entries(b)) {
        if (a.type === 'chunk') { s = s.replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/, ''); s = s.replace('</body>', () => `<script type="module">${a.code.replaceAll('</script', '<\\/script')}</script></body>`); delete b[n] }
        else if (n.endsWith('.css')) { s = s.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${a.source}</style>`); delete b[n] }
      }
      h.source = s
    },
  }],
})
