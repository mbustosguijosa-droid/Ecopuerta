// Junta la web entera en un solo archivo HTML para enseñarla sin publicarla.
// Uso: SALIDA=carpeta node scripts/vista-previa.mjs
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
const dir = process.env.SALIDA
// Safari no reproduce vídeos metidos en la página como texto: se convierten al abrirla
const videos = {
  name: 'videos', enforce: 'pre',
  load(id) {
    if (!id.endsWith('.mp4')) return
    return `const b=atob(${JSON.stringify(readFileSync(id, 'base64'))});const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);export default URL.createObjectURL(new Blob([u],{type:'video/mp4'}))`
  },
}
// En la vista previa no hay servidor: el envío se simula y no sale ningún dato de la página
const simulado = {
  name: 'envio-simulado', enforce: 'pre',
  transform(codigo, id) {
    if (id.endsWith('/pedido/Solicitud.tsx')) {
      const copia = /<Aviso clase="bien" titulo="Te mandamos una copia">[^<]*<\/Aviso>/
      if (!copia.test(codigo)) throw new Error('Ha cambiado Solicitud.tsx: el aviso simulado no encaja')
      return codigo.replace(copia, '<Aviso titulo="Esto es una vista previa">No se ha enviado nada ni se han guardado tus datos.</Aviso>')
    }
    if (!id.endsWith('/pedido/envio.ts')) return
    const antes = 'pide = fetch.bind(globalThis) as typeof fetch'
    if (!codigo.includes(antes)) throw new Error('Ha cambiado envio.ts: el envío simulado no encaja')
    return codigo.replace(antes, "pide = (async () => { await new Promise((s) => setTimeout(s, 900)); return new Response(JSON.stringify({ ok: true, referencia: 'ECO-PRUEBA', fecha: new Date().toISOString(), prueba: true, correo: 'enviado' })) }) as unknown as typeof fetch")
  },
}
await build({
  configFile: false, logLevel: 'warn', publicDir: false, plugins: [videos, simulado, react()],
  build: { outDir: dir, emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, target: 'es2022', chunkSizeWarningLimit: 1e5, rollupOptions: { output: { inlineDynamicImports: true } } },
})
const as = readdirSync(`${dir}/assets`)
const lee = (x) => readFileSync(`${dir}/assets/${as.find((n) => n.endsWith(x))}`, 'utf8')
let h = readFileSync(`${dir}/index.html`, 'utf8')
h = h.replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="(stylesheet|icon)"[^>]*>/g, '')
h = h.replace('</head>', () => `<meta name="claude:search" content="Vista previa de la web de Ecopuerta Factory, una carpintería familiar: portada en 3D con una puerta que se abre y se cruza, galería de puertas que se recorre arrastrando, configurador para hacer una puerta a medida, trabajos con fotos reales, vídeos del taller y correo."><style>${lee('.css')}</style></head>`)
h = h.replace('</body>', () => `<script type="module">${lee('.js').replaceAll('</script', '<\\/script')}</script></body>`).replace(/^<!doctype html>/i, '<!DOCTYPE html>')
rmSync(`${dir}/assets`, { recursive: true })
writeFileSync(`${dir}/index.html`, h)
