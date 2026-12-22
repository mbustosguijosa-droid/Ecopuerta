// Comprueba supabase/pedidos.sql en un PostgreSQL de usar y tirar. Se salta si no hay ninguno:
//   PG_PRUEBA="postgresql://postgres@localhost:5433/postgres" node --test 'src/pedido/pruebas/*.test.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { ajustar, partida, validar } from '../diseno.ts'
import { ACABADOS_WEB, HERRAJES, MODELOS, REGLAS, TIRADORES } from '../reglas.ts'

const URL_PG = process.env.PG_PRUEBA
const corre = promisify(execFile)
const psql = async (...a) => (await corre('psql', [URL_PG, '-qAtX', '-v', 'ON_ERROR_STOP=1', ...a], { maxBuffer: 1e8 })).stdout.trim()
const ANA = { nombre: 'Ana Prueba', correo: 'ana@ejemplo.test', telefono: '600 000 000', poblacion: 'Villa Inventada', observaciones: "'; drop table taller.pedidos; --" }
const lit = (x) => `'${(typeof x === 'string' ? x : JSON.stringify(x)).replaceAll("'", "''")}'`
// Por la entrada, que una orden tan larga no cabe como argumento
const largo = async (sql) => { const p = corre('psql', [URL_PG, '-qAtX', '-v', 'ON_ERROR_STOP=1'], { maxBuffer: 1e8 }); p.child.stdin.end(sql); return (await p).stdout.trim() }
const crear = ({ s = 'secreto', clave = crypto.randomUUID(), v = REGLAS.version, d = partida('entrada'), c = ANA, h = 'a'.repeat(64) } = {}) =>
  psql('-c', `set role anon; select public.crear_pedido(${lit(s)}, ${lit(clave)}, ${lit(v)}, ${lit(d)}, ${lit(c)}, ${lit(h)})`).then(JSON.parse)
const otra = (i) => ({ h: i.toString(16).padStart(64, '0'), c: { ...ANA, correo: `ana${i}@ejemplo.test` } })

test('supabase/pedidos.sql', { skip: !URL_PG && 'sin PG_PRUEBA' }, async (t) => {
  const f = fileURLToPath(new URL('../../../supabase/pedidos.sql', import.meta.url))
  await psql('-c', "drop schema if exists taller cascade", '-c', "do $$ begin create role anon; exception when duplicate_object then null; end $$", '-c', "do $$ begin create role authenticated; exception when duplicate_object then null; end $$",
    '-c', 'grant usage on schema public to anon; alter default privileges in schema public grant execute on functions to anon, authenticated')
  await psql('-f', f)
  await psql('-f', f) // se puede repetir

  await t.test('cerrado hasta poner el secreto', () => assert.rejects(crear(), /acceso/))
  await psql('-c', "update taller.ajustes set secreto_hash = encode(sha256(convert_to('secreto', 'UTF8')), 'hex')")
  await t.test('sin el secreto no entra', () => assert.rejects(crear({ s: 'otro' }), /acceso/))
  await t.test('nadie anónimo lee ni escribe', async () => {
    for (const q of ['select * from taller.pedidos', 'insert into taller.contador values (1,1)', "select taller.secreto_vale('secreto')", 'select * from taller.ajustes'])
      await assert.rejects(psql('-c', `set role anon; ${q}`), /permission denied/)
    await assert.rejects(psql('-c', `set role authenticated; select public.pedido_avisado('secreto', gen_random_uuid())`), /permission denied/)
  })
  await t.test('repetir la clave no crea otro', async () => {
    const clave = crypto.randomUUID()
    const a = await crear({ clave })
    assert.match(a.referencia, /^ECO-\d{4}-0001$/)
    assert.equal(a.prueba, true)
    assert.equal((await crear({ clave })).referencia, a.referencia)
    await assert.rejects(crear({ clave, c: { ...ANA, nombre: 'Otra' } }), /repetido/)
    await psql('-c', `set role anon; select public.pedido_avisado('secreto', '${clave}')`)
    assert.equal((await crear({ clave })).avisado, true)
  })
  await t.test('veinte a la vez: veinte números seguidos', async () => {
    const r = await Promise.all(Array.from({ length: 20 }, (_, i) => crear(otra(i + 1))))
    assert.deepEqual(r.map((x) => +x.referencia.slice(-4)).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 2))
  })
  await t.test('límite por conexión', async () => {
    for (let i = 0; i < 5; i++) await crear({ ...otra(99), c: { ...ANA, correo: `b${i}@ejemplo.test` } })
    await assert.rejects(crear({ ...otra(99), c: { ...ANA, correo: 'c@ejemplo.test' } }), /limite/)
  })
  await t.test('pasa de 9999 sin romperse', async () => {
    await psql('-c', 'update taller.contador set n = 9999')
    assert.match((await crear(otra(500))).referencia, /-10000$/)
  })
  await t.test('rechaza datos y versiones malas', async () => {
    await assert.rejects(crear({ ...otra(600), v: 'vieja' }), /version/)
    await assert.rejects(crear({ ...otra(601), d: { ...partida('entrada'), ancho: 5000 } }), /datos/)
    await assert.rejects(crear({ ...otra(602), c: { ...ANA, correo: 'no' } }), /datos/)
    await assert.rejects(crear({ ...otra(603), c: { ...ANA, observaciones: 'x'.repeat(801) } }), /datos/)
    await assert.rejects(crear({ ...otra(604), h: 'corta' }), /datos/)
  })
  await t.test('decide igual que la web en miles de puertas', async () => {
    const una = (a) => a[Math.floor(Math.random() * a.length)]
    const ds = Array.from({ length: 4000 }, () => {
      const m = una(MODELOS)
      const x = { ...partida(m), ancho: una([500, 700, 749, 750, 825, 1000, 1001]), alto: una([1799, 1900, 1960, 2000, 2160, 2300, 2401]), filas: una([0, 3, 5, 6, 8, 9]), tirador: una(TIRADORES), herraje: una(HERRAJES), mirilla: Math.random() < 0.5, mano: una(['izquierda', 'derecha']) }
      x.marco = una(ACABADOS_WEB)
      x.panel = Math.random() < 0.7 ? x.marco : una(ACABADOS_WEB)
      return Math.random() < 0.4 ? ajustar(x).d : x
    })
    ds.push({ ...partida('entrada'), ancho: '825' }, { ...partida('entrada'), extra: 1 }, { ...partida('entrada'), modelo: 'armario' }, { ...partida('entrada'), mirilla: 'true' })
    const js = ds.map((d, i) => (i < 4000 ? validar(d).length === 0 : false))
    const pg = await largo(`select string_agg(coalesce(taller.diseno_vale(e.v, r.datos), false)::int::text, '' order by e.n) from jsonb_array_elements(${lit(ds)}::jsonb) with ordinality e(v, n), taller.reglas r where r.activa`)
    assert.equal(pg, js.map(Number).join(''))
    assert.ok(js.filter(Boolean).length > 500)
  })
})
