/** Datos de quien pide. Los comprueba la web y los vuelve a comprobar el servidor. */
export type Contacto = { nombre: string; correo: string; telefono: string; poblacion: string; observaciones: string }
export type CampoContacto = keyof Contacto | 'consentimiento'
export type ErrorContacto = { campo: CampoContacto; texto: string }
export const VACIO: Contacto = { nombre: '', correo: '', telefono: '', poblacion: '', observaciones: '' }
export const TOPE = { nombre: 80, correo: 120, telefono: 25, poblacion: 80, observaciones: 800 } as const
const CLAVES = Object.keys(TOPE) as (keyof Contacto)[]

/** Quita lo invisible (órdenes de control y marcas de dirección) y los espacios de más. Las observaciones guardan sus líneas. */
export function limpiar(c: Contacto): Contacto {
  const raro = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu
  const una = (s: string) => s.replace(raro, ' ').replace(/\s+/g, ' ').trim()
  return {
    nombre: una(c.nombre), correo: una(c.correo), telefono: una(c.telefono), poblacion: una(c.poblacion),
    observaciones: c.observaciones.split(/\r?\n/).map((l) => l.replace(raro, ' ').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  }
}

export function validarContacto(x: Contacto, consentimiento: boolean): ErrorContacto[] {
  const c = limpiar(x)
  const e: ErrorContacto[] = []
  const mal = (campo: CampoContacto, texto: string) => e.push({ campo, texto })
  if (c.nombre.length < 2) mal('nombre', 'Dinos cómo te llamas.')
  if (!/^[^\s@<>",;:()[\]\\]+@[^\s@<>",;:()[\]\\]+\.[^\s@<>",;:()[\]\\.]{2,}$/.test(c.correo)) mal('correo', 'Le falta algo a tu correo, por ejemplo la arroba.')
  const cifras = c.telefono.replace(/\D/g, '').length
  if (!/^\+?[\d\s().-]+$/.test(c.telefono) || cifras < 9 || cifras > 15) mal('telefono', 'Escribe un teléfono de 9 cifras. Si es de fuera, con su prefijo.')
  if (c.poblacion.length < 2) mal('poblacion', 'Di en qué población va la puerta.')
  for (const k of CLAVES) if (c[k].length > TOPE[k] && !e.some((q) => q.campo === k)) mal(k, `Es demasiado largo. Caben ${TOPE[k]} letras.`)
  if (!consentimiento) mal('consentimiento', 'Marca la casilla para que podamos responderte.')
  return e
}

/** Algo de fuera, con exactamente los campos esperados */
export function leerContacto(x: unknown): Contacto | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  if (Object.keys(o).length !== CLAVES.length || !CLAVES.every((k) => typeof o[k] === 'string' && (o[k] as string).length <= 2000)) return null
  return limpiar(o as Contacto)
}
