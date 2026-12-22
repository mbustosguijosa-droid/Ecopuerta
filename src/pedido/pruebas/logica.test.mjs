import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COMO_LA_FOTO } from '../../mundo/fila.ts'
import { limpiar, validarContacto } from '../contacto.ts'
import { ajustar, cambiar, enlace, filasPosibles, impide, leer, leerDiseno, leerEnlace, partida, serializar, sorprender, validar } from '../diseno.ts'
import { alzado, hoja, planta } from '../dibujo.ts'
import { crearEnviador } from '../envio.ts'
import { ficha } from '../ficha.ts'
import { leerImagen } from '../imagen.ts'
import { ACABADOS_WEB, HERRAJES, MODELOS, REGLAS, TIRADORES } from '../reglas.ts'

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const ANA = { nombre: 'Ana Prueba', correo: 'ana@ejemplo.test', telefono: '600 000 000', poblacion: 'Villa Inventada', observaciones: '' }

test('la puerta de partida es la de la galería', () => {
  for (const m of MODELOS) assert.deepEqual(partida(m), COMO_LA_FOTO[m])
})

test('las puertas de partida se pueden hacer y las reglas siguen sin confirmar', () => {
  assert.equal(REGLAS.confirmado, false)
  for (const m of MODELOS) assert.deepEqual(validar(partida(m)), [], m)
})

test('límites: justo dentro vale, un milímetro fuera no, y dice cómo arreglarlo', () => {
  for (const m of MODELOS) for (const c of ['ancho', 'alto']) {
    const { min, max } = REGLAS.modelos[m][c]
    const err = (v) => validar({ ...partida(m), tirador: 'pomo', filas: REGLAS.modelos[m].filas?.min ?? partida(m).filas, [c]: v }).map((e) => [e.campo, e.texto])
    assert.deepEqual([err(min), err(max)], [[], []])
    assert.match(err(min - 1)[0][1], new RegExp(`Escribe ${min} o más`))
    assert.match(err(max + 1)[0][1], new RegExp(`Escribe ${max} o menos`))
    assert.equal(err(min + 0.5)[0][0], c)
    assert.equal(err(NaN)[0][0], c)
  }
})

test('filas: dependen del alto', () => {
  const d = { ...partida('castellana'), filas: 9, alto: 2160 }
  assert.deepEqual(validar(d), [])
  const a = cambiar(d, { alto: 1950 })
  assert.equal(a.d.filas, 8)
  assert.match(a.cambios[0].texto, /de 9 a 8/)
  assert.equal(filasPosibles(partida('blanca')), null)
  for (const m of MODELOS) for (const n of MODELOS) assert.ok(cambiar(partida(m), { modelo: n }).d.filas > 0)
  assert.equal(cambiar(partida('castellana'), { modelo: 'entrada' }).d.filas, 4)
})

test('combinaciones imposibles: se explican y se arreglan', () => {
  const d = { ...partida('seguridad'), alto: 1960 }
  assert.match(validar(d)[0].texto, /2000 mm/)
  assert.match(impide(d, 'tirador', 'barra'), /2000 mm/)
  const a = ajustar(d)
  assert.notEqual(a.d.tirador, 'barra')
  assert.equal(a.cambios[0].campo, 'tirador')
})

test('ajustar siempre acaba en una puerta posible, es estable y cuenta lo que cambia', () => {
  for (const m of MODELOS) for (const n of MODELOS) for (const [ancho, alto] of [[1, 1], [9999, 9999], [825, 2030], [700, 1950]]) for (const tirador of TIRADORES) for (const marco of ACABADOS_WEB) {
    const x = { ...partida(m), modelo: n, ancho, alto, tirador, marco }
    const a = ajustar(x)
    assert.deepEqual(validar(a.d), [])
    assert.deepEqual(ajustar(a.d), { d: a.d, cambios: [] })
    for (const c of ['ancho', 'alto', 'marco', 'tirador', 'herraje', 'mirilla']) if (a.d[c] !== x[c]) assert.ok(a.cambios.some((q) => q.campo === c), `${m}>${n} ${c}`)
  }
})

test('sorpréndeme: solo puertas posibles, distintas y con las mismas medidas', () => {
  let s = 1
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const m of MODELOS) {
    let d = partida(m)
    for (let i = 0; i < 300; i++) {
      const n = sorprender(d, azar)
      assert.deepEqual(validar(n), [])
      assert.notEqual(n.marco, d.marco)
      assert.deepEqual([n.modelo, n.ancho, n.alto, n.mano], [d.modelo, d.ancho, d.alto, d.mano])
      d = n
    }
  }
})

test('enlace: ida y vuelta', () => {
  for (const m of MODELOS) for (const h of HERRAJES) {
    const d = { ...partida(m), ancho: 811, herraje: h, mano: 'derecha' }
    assert.deepEqual(leerEnlace(new URL(enlace(d, 'https://ejemplo.test/a?b=1#otro')).hash), { d, cambios: [] })
  }
})

test('enlace: lo que viene de fuera no se cree', () => {
  const s = serializar(partida('entrada'))
  for (const t of ['', 'v1', s + '.x', s + '\n', s.replace('v1', 'v2'), s.replace('entrada', 'constructor'), s.replace('entrada', 'armario'), s.replace('sapelli', 'crudo'), s.replace('825', '-825'), s.replace('825', '8.5'), s.replace('825', '1e3'), s.replace('laton', '<svg>'), 'v1.' + 'a'.repeat(9999)])
    assert.equal(leer(t), null, t.slice(0, 60))
  const a = leer(s.replace('825', '9000'))
  assert.equal(a.d.ancho, 1000)
  assert.match(a.cambios[0].texto, /de 9000 a 1000/)
  assert.equal(leerEnlace('#pasos'), null)
})

test('leerDiseno: exige los campos justos', () => {
  const d = partida('entrada')
  assert.deepEqual(leerDiseno(JSON.parse(JSON.stringify(d))), d)
  for (const x of [null, [], 'a', {}, { ...d, extra: 1 }, { ...d, ancho: '825' }, { ...d, ancho: 82.5 }, { ...d, mirilla: 1 }, { ...d, modelo: '__proto__' }]) assert.equal(leerDiseno(x), null)
})

test('contacto', () => {
  assert.deepEqual(validarContacto(ANA, true), [])
  assert.deepEqual(validarContacto({ ...ANA, nombre: ' ', correo: 'ana@', telefono: '12', poblacion: '' }, false).map((e) => e.campo), ['nombre', 'correo', 'telefono', 'poblacion', 'consentimiento'])
  assert.equal(limpiar({ ...ANA, nombre: 'Ana\r\nBcc: x@y.z' }).nombre, 'Ana Bcc: x@y.z')
  assert.equal(limpiar({ ...ANA, observaciones: 'a\r\nb\u0000\u202e' }).observaciones, 'a\nb')
  assert.equal(validarContacto({ ...ANA, observaciones: 'x'.repeat(801) }, true)[0].campo, 'observaciones')
  assert.equal(validarContacto({ ...ANA, correo: 'a@b.es,c@d.es' }, true)[0].campo, 'correo')
})

test('ficha: escapa lo que escribe el cliente y lleva la marca de prueba', () => {
  const malo = `<script>alert(1)</script>"><img src=x onerror=alert(1)>'\``
  const h = ficha({ diseno: partida('castellana'), contacto: { ...ANA, nombre: malo, poblacion: malo, observaciones: malo }, referencia: malo, fecha: new Date(0), imagen: `${PNG}" onload="x` })
  assert.ok(!/<script|<img|onerror=alert\(1\)>/.test(h))
  assert.ok(h.includes('&#60;script&#62;'))
  assert.equal(h.match(/class="prueba"/g).length, 2)
  for (const t of ['PRUEBA, NO FABRICAR', '825 mm', '2030 mm', 'no las del hueco', 'El taller confirma las medidas antes de fabricar', '8 filas de cuarterones', 'Pino', 'Sapelli']) assert.ok(h.includes(t), t)
  assert.ok(ficha({ diseno: partida('entrada'), contacto: null, referencia: null, fecha: new Date(0), imagen: PNG }).includes(`src="${PNG}"`))
})

test('imagen: solo JPEG, PNG o WebP de verdad y de tamaño razonable', () => {
  assert.equal(leerImagen(PNG), PNG)
  for (const x of [null, 'https://ejemplo.test/a.png', PNG.replace('png', 'svg+xml'), PNG.replace('png', 'jpeg'), 'data:image/png;base64,' + 'A'.repeat(700000)]) assert.equal(leerImagen(x), null)
})

test('dibujos: a escala y con las bisagras en su lado', () => {
  for (const m of MODELOS) for (const mano of ['izquierda', 'derecha']) {
    const d = { ...partida(m), mano }
    const svg = alzado(d)
    assert.ok(!/NaN|undefined|Infinity/.test(svg + planta(d) + hoja(d)))
    const [, , a, b] = /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number)
    assert.equal(+/width="([\d.]+)mm/.exec(svg)[1], Math.round((a / 20) * 10) / 10)
    assert.equal(+/height="([\d.]+)mm/.exec(svg)[1], Math.round((b / 20) * 10) / 10)
    assert.ok(planta(d).includes(`<circle cx="${mano === 'izquierda' ? 0 : 825}"`))
  }
})

const puesto = { version: REGLAS.version, diseno: partida('entrada'), contacto: ANA, consentimiento: true, imagen: null, web: '' }
const bien = (correo = 'enviado') => new Response(JSON.stringify({ ok: true, referencia: 'ECO-2030-0001', fecha: 'x', prueba: true, correo }))

test('envío doble: diez pulsaciones, una petición', async () => {
  let n = 0
  const enviar = crearEnviador({ pide: async () => { n++; await new Promise((r) => setTimeout(r, 20)); return bien() } })
  const r = await Promise.all(Array.from({ length: 10 }, () => enviar(puesto)))
  assert.equal(n, 1)
  assert.ok(r.every((x) => x.referencia === 'ECO-2030-0001'))
  await enviar(puesto)
  assert.equal(n, 1)
})

test('reintento: misma clave tras un fallo y otra si cambian los datos', async () => {
  const claves = []
  const que = [() => { throw new TypeError('red') }, () => new Response('<html>', { status: 502 }), () => bien('pendiente'), () => bien(), () => bien()]
  const enviar = crearEnviador({ pide: async (_, o) => { claves.push(JSON.parse(o.body).clave); return que.shift()() } })
  assert.equal((await enviar(puesto)).codigo, 'red')
  assert.equal((await enviar(puesto)).codigo, 'servicio')
  assert.equal((await enviar(puesto)).correo, 'pendiente')
  assert.equal((await enviar(puesto)).correo, 'enviado')
  await enviar({ ...puesto, contacto: { ...ANA, poblacion: 'Otra' } })
  assert.equal(new Set(claves.slice(0, 4)).size, 1)
  assert.notEqual(claves[4], claves[0])
})

test('sin respuesta: corta y permite reintentar', async () => {
  const enviar = crearEnviador({ espera: 20, pide: (_, o) => new Promise((_r, no) => o.signal.addEventListener('abort', () => no(new Error('corte')))) })
  assert.equal((await enviar(puesto)).codigo, 'red')
})

test('otra puerta mientras se manda la primera: salen las dos y cada una recibe su respuesta', async () => {
  const anchos = []
  const enviar = crearEnviador({ pide: async (_, o) => { const x = JSON.parse(o.body); anchos.push(x.diseno.ancho); await new Promise((r) => setTimeout(r, 20)); return new Response(JSON.stringify({ ok: true, referencia: `R${x.diseno.ancho}`, fecha: '2030-01-01T00:00:00Z', prueba: true, correo: 'enviado' })) } })
  const otra = { ...puesto, diseno: { ...puesto.diseno, ancho: puesto.diseno.ancho + 10 } }
  const [a, b] = await Promise.all([enviar(puesto), enviar(otra)])
  assert.deepEqual(anchos, [puesto.diseno.ancho, otra.diseno.ancho])
  assert.deepEqual([a.referencia, b.referencia], anchos.map((n) => `R${n}`))
})

test('un enlace con algo añadido detrás se entiende igual', () => {
  const d = partida('castellana')
  assert.deepEqual(leerEnlace(new URL(enlace(d, 'https://web.test/')).hash + '&utm_source=x')?.d, d)
})
