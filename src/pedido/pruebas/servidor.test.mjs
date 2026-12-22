import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { atender, huellaDe } from '../../../api/_nucleo.ts'
import { almacenSupabase } from '../../../api/_supabase.ts'
import { almacenLocal, correoLocal, reglasSql } from '../../../scripts/pedidos-prueba.mjs'
import { partida } from '../diseno.ts'
import { REGLAS } from '../reglas.ts'

const carpetas = []
after(() => Promise.all(carpetas.map((c) => rm(c, { recursive: true }))))
const nueva = async () => { const c = await mkdtemp(join(tmpdir(), 'eco-')); carpetas.push(c); return c }
const ANA = { nombre: 'Ana Prueba', correo: 'ana@ejemplo.test', telefono: '600 000 000', poblacion: 'Villa Inventada', observaciones: '<b>hola</b>' }
const cuerpo = (x = {}) => ({ clave: crypto.randomUUID(), version: REGLAS.version, diseno: partida('entrada'), contacto: ANA, consentimiento: true, imagen: null, web: '', ...x })
const pide = (x, h = {}, m = 'POST') => new Request('http://web.test/api/pedido', { method: m, headers: { 'content-type': 'application/json', ...h }, ...(m === 'POST' && { body: typeof x === 'string' ? x : JSON.stringify(x) }) })
const medios = async (mas = {}) => {
  const c = await nueva()
  return { c, almacen: almacenLocal(c), correo: correoLocal(c), taller: 'taller@ejemplo.test', secreto: 's', ip: '1', anotar: () => {}, ...mas }
}
const json = async (r) => [r.status, await r.json()]

test('guarda, numera y deja la ficha escrita', async () => {
  const m = await medios()
  const [s, x] = await json(await atender(pide(cuerpo()), m))
  assert.equal(s, 200)
  assert.match(x.referencia, /^ECO-\d{4}-0001$/)
  assert.deepEqual([x.prueba, x.correo], [true, 'enviado'])
  const en = join(m.c, x.referencia)
  assert.deepEqual((await readdir(en)).sort(), ['correo-cliente.json', 'correo-taller.json', 'ficha-cliente.html', 'ficha-taller.html', 'pedido.json'])
  assert.ok((await readFile(join(en, 'ficha-taller.html'), 'utf8')).includes('&#60;b&#62;hola'))
  // La copia no reenvía texto libre
  assert.ok(!(await readFile(join(en, 'ficha-cliente.html'), 'utf8')).includes('hola'))
  assert.match(JSON.parse(await readFile(join(en, 'correo-taller.json'), 'utf8')).asunto, /^\[PRUEBA\]/)
})

test('la misma clave a la vez: un pedido; claves distintas: números seguidos', async () => {
  const m = await medios()
  const p = cuerpo()
  const r = await Promise.all([p, p, p, cuerpo(), cuerpo()].map(async (x) => (await json(await atender(pide(x), m)))[1].referencia.slice(-4)))
  assert.deepEqual([...new Set(r)].sort(), ['0001', '0002', '0003'])
  assert.equal((await json(await atender(pide({ ...p, contacto: { ...ANA, nombre: 'Otra' } }), m)))[1].codigo, 'repetido')
})

test('límite de envíos seguidos', async () => {
  const m = await medios()
  for (let i = 0; i < 5; i++) assert.equal((await atender(pide(cuerpo()), m)).status, 200)
  assert.equal((await atender(pide(cuerpo()), m)).status, 429)
})

test('rechaza lo que no vale', async () => {
  const m = await medios()
  const st = async (...a) => (await atender(pide(...a), m)).status
  assert.equal(await st({}, {}, 'GET'), 405)
  assert.equal(await st(cuerpo(), { origin: 'https://otra.test' }), 403)
  assert.equal(await st(cuerpo(), { 'content-type': 'text/plain' }), 415)
  assert.equal(await st('{'), 400)
  assert.equal(await st('null'), 400)
  assert.equal(await st(cuerpo({ imagen: 'x'.repeat(800000) })), 413)
  assert.equal(await st(cuerpo({ version: 'vieja' })), 409)
  assert.equal(await st(cuerpo({ clave: '1' })), 400)
  assert.equal(await st(cuerpo({ web: 'robot' })), 503)
  assert.equal(await st(cuerpo({ consentimiento: 'true' })), 400)
  const [, x] = await json(await atender(pide(cuerpo({ diseno: { ...partida('entrada'), ancho: 2000 } })), m))
  assert.equal(x.errores[0].campo, 'ancho')
  assert.deepEqual(await readdir(m.c), [])
})

test('si falla el correo, el pedido queda guardado, no se repite al reintentar y el registro no lleva datos', async () => {
  const notas = []
  const m = await medios({ anotar: (t) => notas.push(t) })
  const p = cuerpo()
  const [, a] = await json(await atender(pide(p), { ...m, correo: { enviar: async () => { throw new Error(ANA.correo) } } }))
  assert.equal(a.correo, 'pendiente')
  const [, b] = await json(await atender(pide(p), m))
  assert.deepEqual([b.referencia, b.correo], [a.referencia, 'enviado'])
  let n = 0
  await atender(pide(p), { ...m, correo: { enviar: async () => { n++ } } })
  assert.equal(n, 0)
  assert.ok(notas.length && !/ana|600|Villa/i.test(notas.join()))
})

test('la huella no es la dirección y cambia cada día', async () => {
  const a = await huellaDe('10.0.0.1', 's', '2030-01-01')
  assert.match(a, /^[0-9a-f]{64}$/)
  assert.notEqual(a, await huellaDe('10.0.0.1', 's', '2030-01-02'))
})

test('Supabase: traduce los rechazos y no deja escapar otros mensajes', async () => {
  const con = (s, x) => almacenSupabase('https://x.test/', 'anon', 's', async () => new Response(JSON.stringify(x), { status: s }))
  await assert.rejects(con(400, { message: 'limite' }).crear({}), { codigo: 'limite' })
  await assert.rejects(con(500, { message: 'detalle interno' }).crear({}), { codigo: 'servicio', message: 'servicio' })
})

test('las reglas del SQL son las mismas que las de la web', async () => {
  const sql = await readFile(new URL('../../../supabase/pedidos.sql', import.meta.url), 'utf8')
  assert.equal(sql, reglasSql(sql), 'Ejecuta: node scripts/pedidos-prueba.mjs --reglas')
})

test('lo que escribe el cliente llega entero al correo del taller y sin poder ejecutar nada', async () => {
  const cartas = []
  const m = await medios({ correo: { enviar: async (c) => { cartas.push(c) } } })
  const observaciones = Array.from({ length: 40 }, (_, i) => `línea ${i}`).join('\n') + '<img src=x>'
  assert.equal((await atender(pide(cuerpo({ contacto: { ...ANA, observaciones } })), m)).status, 200)
  assert.match(cartas[0].html, /línea 39/)
  assert.doesNotMatch(cartas[0].html, /<img src=x>/)
  assert.doesNotMatch(cartas[1].html, /línea 39/)
})
