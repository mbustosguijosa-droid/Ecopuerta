import type { Contacto, ErrorContacto } from './contacto.ts'
import type { Aviso } from './diseno.ts'
import type { Diseno } from './tipos'

/** Contrato entre la web y POST /api/pedido */
export type Pedido = {
  /** Identifica este envío: si se repite, el servidor devuelve la misma referencia */
  clave: string
  version: string
  diseno: Diseno
  contacto: Contacto
  consentimiento: boolean
  imagen: string | null
  /** Casilla que las personas no ven. Si llega rellena, es un robot. */
  web: string
}
export type Hecho = { ok: true; referencia: string; fecha: string; prueba: boolean; correo: 'enviado' | 'pendiente' }
export type Fallo = { ok: false; codigo: 'datos' | 'version' | 'repetido' | 'limite' | 'tamano' | 'servicio' | 'red'; texto: string; errores?: (ErrorContacto | Aviso)[] }
export type Respuesta = Hecho | Fallo

const TEXTO: Record<Fallo['codigo'], string> = {
  datos: 'Hay algún dato que revisar.',
  version: 'Las opciones han cambiado desde que abriste la página. Vuelve a cargarla; tu puerta se queda guardada.',
  repetido: 'Este envío ya se hizo con otros datos. Vuelve a enviarlo.',
  limite: 'Has hecho varios envíos seguidos. Espera un rato y vuelve a probar.',
  tamano: 'El envío pesa demasiado. Vuelve a probar.',
  servicio: 'No hemos podido guardar tu solicitud. Tus datos siguen aquí: vuelve a probar en un momento.',
  red: 'No hay respuesta. Mira tu conexión y vuelve a probar: tus datos siguen aquí.',
}
export const fallo = (codigo: Fallo['codigo'], errores?: Fallo['errores']): Fallo => ({ ok: false, codigo, texto: TEXTO[codigo], ...(errores && { errores }) })

/** randomUUID solo existe en páginas seguras; así también va en la red de casa */
function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  return [...b].map((v, i) => (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + v.toString(16).padStart(2, '0')).join('')
}

export type SinClave = Omit<Pedido, 'clave'>
/**
 * Un solo envío por solicitud, aunque se pulse diez veces.
 * La clave se conserva al reintentar y cambia solo si cambian la puerta o los datos.
 */
export function crearEnviador({ url = '/api/pedido', pide = fetch.bind(globalThis) as typeof fetch, espera = 20000 } = {}) {
  let clave = '', de = '', enVuelo: Promise<Respuesta> | null = null, hecho: Hecho | null = null
  return function enviar(p: SinClave): Promise<Respuesta> {
    const huella = JSON.stringify([p.diseno, p.contacto])
    // Si sale otra puerta mientras se manda la anterior, espera su turno: nunca se confirma la que no es
    if (enVuelo) return huella === de ? enVuelo : enVuelo.then(() => enviar(p))
    if (huella !== de) { de = huella; clave = uuid(); hecho = null }
    // Si ya llegó, solo se repite para volver a mandar el correo que quedó pendiente
    if (hecho?.correo === 'enviado') return Promise.resolve(hecho)
    enVuelo = (async (): Promise<Respuesta> => {
      const corte = new AbortController()
      const t = setTimeout(() => corte.abort(), espera)
      try {
        const r = await pide(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave, ...p } satisfies Pedido), signal: corte.signal })
        const x = (await r.json().catch(() => null)) as Respuesta | null
        if (r.ok && x?.ok && typeof x.referencia === 'string') return (hecho = x)
        if (x && !x.ok && x.codigo in TEXTO) {
          if (x.codigo === 'repetido') de = ''
          return fallo(x.codigo, x.errores)
        }
        return fallo('servicio')
      } catch {
        return fallo('red')
      } finally {
        clearTimeout(t)
        enVuelo = null
      }
    })()
    return enVuelo
  }
}
