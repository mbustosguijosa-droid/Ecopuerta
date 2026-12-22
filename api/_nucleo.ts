import { leerContacto, validarContacto, type Contacto, type ErrorContacto } from '../src/pedido/contacto.ts'
import { leerDiseno, validar, type Aviso } from '../src/pedido/diseno.ts'
import { fallo, type Fallo, type Hecho } from '../src/pedido/envio.ts'
import { escapar, ficha, renglones } from '../src/pedido/ficha.ts'
import { leerImagen } from '../src/pedido/imagen.ts'
import { REGLAS } from '../src/pedido/reglas.ts'
import type { Diseno } from '../src/pedido/tipos'

/** Lo que hace el servidor con un pedido, sin saber dónde se guarda ni quién manda el correo. */
export type Nuevo = { clave: string; version: string; diseno: Diseno; contacto: Contacto; huella: string }
export type Guardado = { referencia: string; fecha: string; prueba: boolean; avisado: boolean }
export type Almacen = { crear: (p: Nuevo) => Promise<Guardado>; avisado: (clave: string) => Promise<void> }
export type Carta = { para: string; responderA?: string; asunto: string; html: string; adjunto: { nombre: string; html: string }; clave: string }
export type Correo = { enviar: (c: Carta) => Promise<void> }
/** Lo que el almacén rechaza con motivo */
export class Rechazo extends Error {
  codigo: Fallo['codigo']
  constructor(codigo: Fallo['codigo']) {
    super(codigo)
    this.codigo = codigo
  }
}

export const TOPE_PETICION = 700_000
const ESTADO: Record<Fallo['codigo'], number> = { datos: 400, version: 409, repetido: 409, limite: 429, tamano: 413, servicio: 503, red: 503 }
const responde = (x: Hecho | Fallo) =>
  new Response(JSON.stringify(x), { status: x.ok ? 200 : ESTADO[x.codigo], headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
const no = (c: Fallo['codigo'], errores?: (ErrorContacto | Aviso)[]) => responde(fallo(c, errores))

/** Lee el cuerpo sin pasar del tope, diga lo que diga la cabecera */
async function leerCuerpo(r: Request): Promise<string | null> {
  if (Number(r.headers.get('content-length')) > TOPE_PETICION) return null
  const lector = r.body?.getReader()
  if (!lector) return ''
  const partes: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) break
    n += value.length
    if (n > TOPE_PETICION) { await lector.cancel(); return null }
    partes.push(value)
  }
  const todo = new Uint8Array(n)
  let i = 0
  for (const p of partes) { todo.set(p, i); i += p.length }
  return new TextDecoder().decode(todo)
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('')
/** Sirve para contar envíos sin guardar la dirección de nadie: cambia cada día y no se puede deshacer sin el secreto */
export async function huellaDe(ip: string, secreto: string, dia = new Date().toISOString().slice(0, 10)) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${dia}|${ip}`)))
}

function cartas(d: Diseno, c: Contacto, g: Guardado, imagen: string | null, taller: string, clave: string): Carta[] {
  const html = ficha({ diseno: d, contacto: c, referencia: g.referencia, fecha: new Date(g.fecha), imagen })
  const adjunto = { nombre: `${g.referencia}.html`, html }
  const marca = g.prueba ? '<p style="font-weight:bold;color:#a3271f">PRUEBA, NO FABRICAR. El taller todavía no ha confirmado las medidas y opciones de la web.</p>' : ''
  const lista = `<ul>${renglones(d).map(([a, b]) => `<li>${escapar(a)}: <b>${escapar(b)}</b></li>`).join('')}</ul>`
  const nota = '<p>Las medidas son de la hoja, no del hueco. El taller las confirma antes de fabricar.</p>'
  const asunto = `${g.prueba ? '[PRUEBA] ' : ''}`
  const viste = (h: string) => `<div style="font:16px/1.5 Arial,sans-serif;color:#06281f;background:#fff">${h}</div>`
  return [
    {
      para: taller, responderA: c.correo, asunto: `${asunto}Solicitud ${g.referencia}: ${REGLAS.modelos[d.modelo].nombre}, ${d.ancho} × ${d.alto} mm`, adjunto, clave: `${clave}-taller`,
      html: viste(`${marca}<p>Solicitud <b>${g.referencia}</b>. La ficha completa va adjunta: ábrela para imprimirla.</p>${lista}${nota}<p>${escapar(c.nombre)}<br>${escapar(c.correo)}<br>${escapar(c.telefono)}<br>${escapar(c.poblacion)}</p><p>Observaciones:</p><p style="white-space:pre-wrap">${escapar(c.observaciones || 'Ninguna.')}</p>`),
    },
    {
      // En la copia no se repite nada que haya escrito quien la pide: así no sirve para mandar mensajes a otros
      para: c.correo, responderA: taller, asunto: `${asunto}Hemos recibido tu puerta, ${g.referencia}`, clave: `${clave}-cliente`,
      adjunto: { nombre: adjunto.nombre, html: ficha({ diseno: d, contacto: null, referencia: g.referencia, fecha: new Date(g.fecha), imagen }) },
      html: viste(`${marca}<p>Hola:</p><p>Nos ha llegado tu puerta, con la referencia <b>${g.referencia}</b>. Es esta:</p>${lista}${nota}<p>La miramos y te escribimos a este correo. Si se te ha olvidado algo, responde a este mensaje.</p><p>Si no has sido tú, responde a este correo y borramos tus datos.</p><p>Ecopuerta Factory</p>`),
    },
  ]
}

export type Medios = { almacen: Almacen; correo: Correo; taller: string; secreto: string; ip: string; anotar?: (que: string) => void }

export async function atender(r: Request, { almacen, correo, taller, secreto, ip, anotar = console.error }: Medios): Promise<Response> {
  if (r.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
  const origen = r.headers.get('origin')
  const casa = r.headers.get('x-forwarded-host') ?? r.headers.get('host') ?? new URL(r.url).host
  if (origen && (!URL.canParse(origen) || new URL(origen).host !== casa)) return new Response(null, { status: 403 })
  if (!r.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return new Response(null, { status: 415 })
  let x: Record<string, unknown>
  try {
    const t = await leerCuerpo(r)
    if (t === null) return no('tamano')
    x = JSON.parse(t)
    if (typeof x !== 'object' || x === null) return no('datos')
  } catch { return no('datos') }

  // Al robot se le contesta como si nada fallara en su lado
  if (x.web !== '') return no('servicio')
  if (typeof x.clave !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x.clave)) return no('datos')
  if (x.version !== REGLAS.version) return no('version')
  const diseno = leerDiseno(x.diseno)
  const contacto = leerContacto(x.contacto)
  if (!diseno || !contacto) return no('datos')
  const errores = [...validar(diseno), ...validarContacto(contacto, x.consentimiento === true)]
  if (errores.length) return no('datos', errores)
  const imagen = leerImagen(x.imagen) // si no vale, se sigue sin ella

  let g: Guardado
  try {
    g = await almacen.crear({ clave: x.clave, version: REGLAS.version, diseno, contacto, huella: await huellaDe(ip, secreto) })
  } catch (e) {
    // En los registros solo entran códigos: nunca datos de la persona
    const c = e instanceof Rechazo ? e.codigo : 'servicio'
    anotar(`pedido: no guardado (${c})`)
    return no(c)
  }
  let mandado = g.avisado
  if (!mandado)
    try {
      for (const c of cartas(diseno, contacto, g, imagen, taller, x.clave)) await correo.enviar(c)
      mandado = true
      await almacen.avisado(x.clave)
    } catch {
      anotar(`pedido ${g.referencia}: ${mandado ? 'correo enviado, sin anotar' : 'correo pendiente'}`)
    }
  return responde({ ok: true, referencia: g.referencia, fecha: g.fecha, prueba: g.prueba, correo: mandado ? 'enviado' : 'pendiente' })
}
