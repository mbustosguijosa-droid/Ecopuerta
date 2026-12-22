// Servidor de prueba en tu ordenador: la web de desarrollo y POST /api/pedido, con el mismo código que irá a producción.
// No usa claves, no llama a nadie y no manda correos: guarda todo en pedidos.local/ (ignorada por git).
//   node scripts/pedidos-prueba.mjs [puerto]          abre http://localhost:5320/configurador.html
//   node scripts/pedidos-prueba.mjs --reglas          copia src/pedido/reglas.ts en supabase/pedidos.sql
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Rechazo, atender } from '../api/_nucleo.ts'
import { validarContacto } from '../src/pedido/contacto.ts'
import { validar } from '../src/pedido/diseno.ts'
import { REGLAS } from '../src/pedido/reglas.ts'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')

export const reglasSql = (sql) => {
  const json = JSON.stringify(REGLAS)
  if (json.includes('$reglas$')) throw new Error('Texto no válido en las reglas')
  const v = REGLAS.version.replaceAll("'", "''")
  const trozo = `-- INICIO REGLAS
insert into taller.reglas (version, datos) values ('${v}', $reglas$${json}$reglas$::jsonb)
  on conflict (version) do update set datos = excluded.datos;
update taller.reglas set activa = (version = '${v}');
-- FIN REGLAS`
  return sql.replace(/-- INICIO REGLAS[\s\S]*-- FIN REGLAS/, () => trozo)
}

/** Hace lo mismo que supabase/pedidos.sql, con archivos. */
export function almacenLocal(carpeta) {
  let cola = Promise.resolve()
  const deUnoEnUno = (f) => (cola = cola.then(f, f))
  const todos = async () => {
    await mkdir(carpeta, { recursive: true })
    const n = (await readdir(carpeta)).filter((x) => /^ECO-\d{4}-\d{4,}$/.test(x)).sort()
    return Promise.all(n.map(async (x) => JSON.parse(await readFile(join(carpeta, x, 'pedido.json'), 'utf8'))))
  }
  const escribe = async (p) => {
    await mkdir(join(carpeta, p.referencia), { recursive: true })
    await writeFile(join(carpeta, p.referencia, 'pedido.json'), JSON.stringify(p, null, 2))
  }
  const sale = (p) => ({ referencia: p.referencia, fecha: p.creado, prueba: p.prueba, avisado: !!p.avisado })
  return {
    crear: (n) => deUnoEnUno(async () => {
      const hay = await todos()
      const ya = hay.find((p) => p.clave === n.clave)
      if (ya) {
        if (JSON.stringify([ya.diseno, ya.contacto]) !== JSON.stringify([n.diseno, n.contacto])) throw new Rechazo('repetido')
        return sale(ya)
      }
      if (n.version !== REGLAS.version) throw new Rechazo('version')
      if (validar(n.diseno).length || validarContacto(n.contacto, true).length) throw new Rechazo('datos')
      const hora = Date.now() - 3600e3
      const ultimos = hay.filter((p) => Date.parse(p.creado) > hora)
      if (ultimos.filter((p) => p.huella === n.huella).length >= 5 || ultimos.length >= 40) throw new Rechazo('limite')
      const anio = new Intl.DateTimeFormat('es', { year: 'numeric', timeZone: 'Europe/Madrid' }).format(new Date())
      const ultimo = Math.max(0, ...hay.filter((p) => p.referencia.startsWith(`ECO-${anio}-`)).map((p) => +p.referencia.split('-')[2]))
      const p = { ...n, referencia: `ECO-${anio}-${String(ultimo + 1).padStart(4, '0')}`, creado: new Date().toISOString(), prueba: !REGLAS.confirmado, avisado: null }
      await escribe(p)
      return sale(p)
    }),
    avisado: (clave) => deUnoEnUno(async () => {
      const p = (await todos()).find((x) => x.clave === clave)
      if (p) await escribe({ ...p, avisado: new Date().toISOString() })
    }),
  }
}

/** En vez de mandar el correo, lo deja escrito al lado del pedido. */
export const correoLocal = (carpeta) => ({
  async enviar(c) {
    const donde = join(carpeta, c.adjunto.nombre.replace(/\.html$/, ''))
    const quien = c.clave.endsWith('-taller') ? 'taller' : 'cliente'
    await writeFile(join(donde, `correo-${quien}.json`), JSON.stringify({ ...c, adjunto: c.adjunto.nombre }, null, 2))
    await writeFile(join(donde, `ficha-${quien}.html`), c.adjunto.html)
  },
})

async function servir(puerto) {
  const { createServer: vite } = await import('vite')
  const carpeta = join(RAIZ, 'pedidos.local')
  const medios = { almacen: almacenLocal(carpeta), correo: correoLocal(carpeta), taller: 'taller@ejemplo.test', secreto: 'solo-para-probar' }
  const http = createServer()
  const web = await vite({ root: RAIZ, server: { middlewareMode: true, hmr: false, watch: { ignored: ['**/pedidos.local/**'] } }, appType: 'mpa' })
  http.on('request', async (q, s) => {
    if (!q.url.startsWith('/api/pedido')) return web.middlewares(q, s)
    const conCuerpo = q.method !== 'GET' && q.method !== 'HEAD'
    const r = await atender(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, ...(conCuerpo && { body: q, duplex: 'half' }) }), { ...medios, ip: q.socket.remoteAddress ?? '' })
    s.writeHead(r.status, Object.fromEntries(r.headers))
    s.end(Buffer.from(await r.arrayBuffer()))
  })
  http.listen(puerto, () => console.log(`Prueba en http://localhost:${puerto}/configurador.html · los pedidos quedan en pedidos.local/`))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reglas')) {
    const f = join(RAIZ, 'supabase/pedidos.sql')
    await writeFile(f, reglasSql(await readFile(f, 'utf8')))
    console.log('Reglas copiadas en supabase/pedidos.sql')
  } else await servir(Number(process.argv[2]) || 5320)
}
