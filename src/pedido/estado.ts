import { useCallback, useEffect, useRef, useState } from 'react'
import { VACIO, type Contacto } from './contacto.ts'
import { ajustar, cambiar, iguales, leerDiseno, leerEnlace, partida, sorprender, type Ajuste, type Campo } from './diseno.ts'
import { crearEnviador } from './envio.ts'
import type { Diseno, Modelo } from './tipos'

const CAJON = 'ecopuerta:puertas:1'
type Guardado = Partial<Record<Modelo, unknown>>
const leerCajon = (): Guardado => {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(CAJON) ?? '{}')
    return typeof x === 'object' && x !== null ? (x as Guardado) : {}
  } catch { return {} }
}
function guarda(d: Diseno) {
  try { localStorage.setItem(CAJON, JSON.stringify({ ...leerCajon(), [d.modelo]: d })) } catch { /* sin sitio o en privado: se sigue sin guardar */ }
}

/** Primero, la puerta de un enlace; luego, la que dejó a medias; si no, la de partida. */
function empieza(modelo: Modelo): Ajuste {
  const e = leerEnlace(location.hash)
  if (e) return e
  if (location.hash.startsWith('#mi-puerta')) {
    const texto = 'Este enlace no se entiende: puede estar cortado o ser antiguo. Pide que te lo manden otra vez. Mientras, esta es la puerta de partida.'
    return { d: partida(modelo), cambios: [{ campo: 'modelo', texto }] }
  }
  const d = leerDiseno(leerCajon()[modelo])
  return d?.modelo === modelo ? ajustar(d) : { d: partida(modelo), cambios: [] }
}

/**
 * Lo que escribe la persona vive solo en memoria: aguanta cerrar y volver a abrir el configurador,
 * pero no queda escrito en un ordenador que puede ser de otro.
 */
export const memoria = { contacto: VACIO as Contacto, consentimiento: false, enviar: crearEnviador() }

export function usePuerta(modelo: Modelo) {
  const [ini] = useState(() => empieza(modelo))
  const [d, setD] = useState(ini.d)
  const [nota, setNota] = useState<string[]>(ini.cambios.map((c) => c.texto))
  const pila = useRef<Diseno[]>([])
  const [antes, setAntes] = useState(0)
  // Arrastrar una regla es un solo gesto: se deshace de una vez y las filas vuelven si se vuelve
  const gesto = useRef<{ campo: string; base: Diseno; t: number } | null>(null)
  const actual = useRef(d)

  useEffect(() => {
    if (location.hash.startsWith('#mi-puerta')) history.replaceState(history.state, '', location.pathname + location.search)
  }, [])
  useEffect(() => {
    actual.current = d
    guarda(d)
  }, [d])

  const pon = useCallback((n: Diseno, textos: string[] = [], base = actual.current) => {
    setNota(textos)
    if (iguales(n, actual.current)) return
    if (base === actual.current) {
      pila.current = [...pila.current.slice(-49), base]
      setAntes(pila.current.length)
    }
    actual.current = n
    setD(n)
  }, [])

  const cambia = useCallback((parche: Partial<Diseno>) => {
    const campo = Object.keys(parche).join() as Campo
    const medida = campo === 'ancho' || campo === 'alto'
    const t = performance.now()
    const g = medida && gesto.current?.campo === campo && t - gesto.current.t < 900 ? gesto.current : null
    const base = g?.base ?? actual.current
    const a = cambiar(base, parche)
    pon(a.d, a.cambios.map((c) => c.texto), base)
    gesto.current = medida ? { campo, base, t } : null
  }, [pon])

  const deshacer = useCallback(() => {
    gesto.current = null
    const u = pila.current.pop()
    if (!u) return
    setAntes(pila.current.length)
    actual.current = u
    setD(u)
    setNota([])
  }, [])
  const sorprende = useCallback(() => {
    gesto.current = null
    pon(sorprender(actual.current))
  }, [pon])

  return { d, nota, cambia, deshacer, puedeDeshacer: antes > 0, sorprende, callar: useCallback(() => setNota([]), []) }
}

/** La foto del mundo, en JPEG y ligera, para la ficha y el envío. null si no se pudo hacer. */
export async function fotoLigera(pide: () => Promise<Blob>, lado = 900): Promise<string | null> {
  try {
    const b = await pide()
    const url = URL.createObjectURL(b)
    try {
      const i = new Image()
      i.src = url
      await i.decode()
      const k = Math.min(1, lado / Math.max(i.naturalWidth, i.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(i.naturalWidth * k)
      c.height = Math.round(i.naturalHeight * k)
      const x = c.getContext('2d')!
      x.fillStyle = '#fff'
      x.fillRect(0, 0, c.width, c.height)
      x.drawImage(i, 0, 0, c.width, c.height)
      for (const q of [0.86, 0.7, 0.5]) {
        const s = c.toDataURL('image/jpeg', q)
        if (s.length < 400_000) return s
      }
    } finally { URL.revokeObjectURL(url) }
  } catch { /* sin foto: la ficha lleva igualmente el alzado */ }
  return null
}
