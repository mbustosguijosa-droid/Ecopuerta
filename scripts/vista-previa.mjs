// Junta la web entera en un solo archivo HTML para enseñarla sin publicarla.
// Uso: SALIDA=carpeta node scripts/vista-previa.mjs
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
const dir = process.env.SALIDA
await build({
  configFile: false, logLevel: 'warn', publicDir: false, plugins: [react()],
  build: { outDir: dir, emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, target: 'es2022', chunkSizeWarningLimit: 1e5, rollupOptions: { output: { inlineDynamicImports: true } } },
})
const as = readdirSync(`${dir}/assets`)
const lee = (x) => readFileSync(`${dir}/assets/${as.find((n) => n.endsWith(x))}`, 'utf8')
let h = readFileSync(`${dir}/index.html`, 'utf8')
h = h.replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="(stylesheet|icon)"[^>]*>/g, '')
h = h.replace('</head>', () => `<meta name="claude:search" content="Vista previa de la web de Ecopuerta Factory, una carpintería familiar: portada en 3D con una puerta que se desmonta pieza a pieza y se abre, galería de modelos que se giran y cambian de acabado, casillas que se abren con todo lo que hacen, buscador, pasos y correo."><style>${lee('.css')}</style></head>`)
h = h.replace('</body>', () => `<script type="module">${lee('.js').replaceAll('</script', '<\\/script')}</script></body>`).replace(/^<!doctype html>/i, '<!DOCTYPE html>')
rmSync(`${dir}/assets`, { recursive: true })
writeFileSync(`${dir}/index.html`, h)
