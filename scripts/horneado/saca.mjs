// Guarda en un archivo la geometría que se hornea. Necesita la web en marcha (npm run dev) y Playwright.
// Uso: node scripts/horneado/saca.mjs http://127.0.0.1:5173 carpeta-temporal
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , web, dir] = process.argv
const b = await chromium.launch()
const p = await b.newPage()
p.on('pageerror', (e) => console.error(e.stack))
await p.goto(`${web}/scripts/horneado/hornear.html`)
await p.waitForFunction('window.salida', null, { timeout: 60000 })
writeFileSync(`${dir}/escena.json`, JSON.stringify(await p.evaluate('window.salida')))
console.log('Lámina', await p.evaluate('window.salida.lamina'))
await b.close()
