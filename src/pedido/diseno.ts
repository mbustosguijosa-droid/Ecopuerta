import { ACABADOS_WEB, HERRAJES, MADERAS, MODELOS, NOMBRE_TIRADOR, REGLAS, TIRADORES, nombreAcabado, type ReglaModelo } from './reglas.ts'
import type { Diseno, Modelo } from './tipos'

/** Lógica pura del diseño: sin pantalla, sin red. La usan la web, el servidor y las pruebas. */
export type Campo = keyof Diseno
export type Aviso = { campo: Campo; texto: string }
export type Ajuste = { d: Diseno; cambios: Aviso[] }

const regla = (m: Modelo): ReglaModelo => REGLAS.modelos[m]
export const partida = (modelo: Modelo): Diseno => ({ ...regla(modelo).partida })
export const iguales = (a: Diseno, b: Diseno) => (Object.keys(a) as Campo[]).every((k) => a[k] === b[k])

/** Cuántas filas caben: las del modelo, sin que ninguna quede demasiado baja */
export function filasPosibles(d: Pick<Diseno, 'modelo' | 'alto'>) {
  const f = regla(d.modelo).filas
  return f && { min: f.min, max: Math.max(f.min, Math.min(f.max, Math.floor(d.alto / f.altoPorFila))), de: f.de, altoPorFila: f.altoPorFila }
}

const NOMBRE = { ancho: 'El ancho', alto: 'El alto' } as const
function errorMedida(campo: 'ancho' | 'alto', v: number, m: Modelo) {
  const { min, max, paso } = regla(m)[campo]
  if (!Number.isInteger(v)) return 'Escribe los milímetros enteros, sin decimales.'
  if (v < min) return `${NOMBRE[campo]} mínimo es ${min} mm. Escribe ${min} o más.`
  if (v > max) return `${NOMBRE[campo]} máximo es ${max} mm. Escribe ${max} o menos.`
  if ((v - min) % paso) {
    const abajo = v - ((v - min) % paso)
    return `Va de ${paso} en ${paso} mm. Prueba con ${abajo} o ${abajo + paso}.`
  }
  return null
}

/** Lista vacía si la puerta se puede pedir. Cada texto dice cómo arreglarlo. */
export function validar(d: Diseno): Aviso[] {
  const r = regla(d.modelo)
  if (!r) return [{ campo: 'modelo', texto: 'Elige uno de los diseños.' }]
  const e: Aviso[] = []
  const mal = (campo: Campo, texto: string) => e.push({ campo, texto })
  for (const c of ['ancho', 'alto'] as const) {
    const t = errorMedida(c, d[c], d.modelo)
    if (t) mal(c, t)
  }
  if (!r.marco.includes(d.marco)) mal('marco', r.porque.acabado ?? `Elige otro acabado: ${r.marco.map(nombreAcabado).join(', ')}.`)
  if (r.panel ? !r.panel.includes(d.panel) : d.panel !== d.marco)
    mal('panel', r.panel ? r.porque.acabado ?? 'Elige otro acabado para esta parte.' : 'Esta puerta es de una sola pieza: lleva el mismo acabado entera.')
  const f = filasPosibles(d)
  if (f) {
    if (!Number.isInteger(d.filas) || d.filas < f.min) mal('filas', `Pon ${f.min} filas o más.`)
    else if (d.filas > f.max) mal('filas', f.max < r.filas!.max ? `Con ${d.alto} mm de alto caben ${f.max} filas. Quita alguna o haz la hoja más alta.` : `Pon ${f.max} filas o menos.`)
  } else if (d.filas !== r.partida.filas) mal('filas', 'El dibujo de este diseño es fijo.')
  if (d.mano !== 'izquierda' && d.mano !== 'derecha') mal('mano', 'Di en qué lado van las bisagras.')
  if (!r.tiradores.includes(d.tirador)) mal('tirador', r.porque.tirador ?? 'Elige otro tirador.')
  if (!r.herrajes.includes(d.herraje)) mal('herraje', 'Elige otro metal.')
  if (d.mirilla && !r.mirilla) mal('mirilla', r.porque.mirilla ?? 'Este diseño va sin mirilla.')
  for (const i of REGLAS.imposibles)
    if (
      (!i.modelos || i.modelos.includes(d.modelo)) && (!i.tirador || i.tirador === d.tirador) &&
      (i.altoMenorQue === undefined || d.alto < i.altoMenorQue) && (i.anchoMenorQue === undefined || d.ancho < i.anchoMenorQue)
    ) mal(i.campo, i.texto)
  return e
}

/** Solo la primera frase del motivo: el aviso tiene que leerse de un vistazo */
const frase = (s = '') => /^[^.]*\.?/.exec(s)![0]

/** Lleva un diseño a lo posible y cuenta cada cambio. Nunca toca nada en silencio. */
export function ajustar(x: Diseno): Ajuste {
  const r = regla(x.modelo)
  const d = { ...x }
  const cambios: Aviso[] = []
  const pon = <C extends Campo>(campo: C, v: Diseno[C], texto: string) => {
    if (d[campo] === v) return
    d[campo] = v
    cambios.push({ campo, texto })
  }
  for (const c of ['ancho', 'alto'] as const) {
    const { min, max, paso } = r[c]
    const v = d[c]
    if (!Number.isFinite(v)) { pon(c, r.partida[c], `${NOMBRE[c]} no se entendía. Hemos puesto ${r.partida[c]} mm.`); continue }
    const lim = Math.min(max, Math.max(min, v))
    const n = min + Math.round((lim - min) / paso) * paso
    pon(c, n, v > max ? `${NOMBRE[c]} pasa de ${v} a ${n} mm: es el máximo de este diseño.` : v < min ? `${NOMBRE[c]} pasa de ${v} a ${n} mm: es el mínimo de este diseño.` : `${NOMBRE[c]} pasa de ${v} a ${n} mm.`)
  }
  if (!r.marco.includes(d.marco)) pon('marco', r.partida.marco, `El acabado pasa a ${nombreAcabado(r.partida.marco).toLowerCase()}. ${frase(r.porque.acabado)}`.trim())
  if (!r.panel) d.panel = d.marco // de una sola pieza: no es un cambio que se note
  else if (!r.panel.includes(d.panel)) pon('panel', r.partida.panel, `${r.partes.find((q) => q[0] === 'panel')![1]}: pasa a ${nombreAcabado(r.partida.panel).toLowerCase()}.`)
  const f = filasPosibles(d)
  if (!f) d.filas = r.partida.filas // dibujo fijo
  else if (!Number.isInteger(d.filas)) pon('filas', Math.min(r.partida.filas, f.max), 'Hemos puesto las filas de siempre.')
  else {
    const n = Math.min(f.max, Math.max(f.min, d.filas))
    pon('filas', n, d.filas > n ? `Las filas pasan de ${d.filas} a ${n}: con ${d.alto} mm de alto no caben más.` : `Las filas pasan de ${d.filas} a ${n}: es el mínimo de este diseño.`)
  }
  if (!r.herrajes.includes(d.herraje)) pon('herraje', r.partida.herraje, 'Hemos cambiado el metal de los herrajes.')
  const mal = (t: Diseno['tirador']) => validar({ ...d, tirador: t }).find((e) => e.campo === 'tirador')
  const no = mal(d.tirador)
  if (no) {
    const t = [r.partida.tirador, ...r.tiradores].find((q) => !mal(q))
    if (t) pon('tirador', t, `El tirador pasa a ${NOMBRE_TIRADOR[t].toLowerCase()}. ${no.texto}`)
  }
  if (d.mirilla && !r.mirilla) pon('mirilla', false, `Quitamos la mirilla. ${frase(r.porque.mirilla)}`.trim())
  return { d, cambios }
}

/** Cambia algo y arregla lo que dependa de ello. En los modelos de una pieza, el panel sigue al marco. */
export function cambiar(d: Diseno, parche: Partial<Diseno>): Ajuste {
  const n = { ...d, ...parche }
  // Cada diseño cuenta sus filas a su manera: al cambiar se empieza por las suyas
  if (n.modelo !== d.modelo) n.filas = Math.min(regla(n.modelo).partida.filas, filasPosibles(n)?.max ?? 99)
  if (!regla(n.modelo).panel) n.panel = n.marco
  return ajustar(n)
}

/** null si se puede elegir; si no, por qué */
export function impide<C extends Campo>(d: Diseno, campo: C, v: Diseno[C]): string | null {
  const n = { ...d, [campo]: v }
  if (!regla(n.modelo).panel && campo === 'marco') n.panel = n.marco
  return validar(n).find((e) => e.campo === campo)?.texto ?? null
}

/** Una puerta distinta y siempre posible. Respeta el modelo, las medidas y la apertura, que dependen de la casa. */
export function sorprender(d: Diseno, azar: () => number = Math.random): Diseno {
  const r = regla(d.modelo)
  const una = <T,>(a: readonly T[]) => a[Math.min(a.length - 1, Math.floor(azar() * a.length))]
  const f = filasPosibles(d)
  for (let i = 0; i < 40; i++) {
    const marco = una(r.marco)
    const n: Diseno = {
      ...d, marco, // Madera con madera, o un solo lacado: que además queden bien juntas
      panel: r.panel ? una(r.panel.filter((p) => p === marco || (MADERAS.includes(p) && MADERAS.includes(marco)))) : marco,
      filas: f ? f.min + Math.min(f.max - f.min, Math.floor(azar() * (f.max - f.min + 1))) : d.filas,
      tirador: una(r.tiradores.filter((t) => !impide(d, 'tirador', t))), herraje: una(r.herrajes), mirilla: r.mirilla && azar() > 0.4,
    }
    if (n.marco !== d.marco && !validar(n).length) return n
  }
  return ajustar(d).d
}

const CAMPOS: Campo[] = ['modelo', 'ancho', 'alto', 'marco', 'panel', 'filas', 'mano', 'tirador', 'herraje', 'mirilla']
const es = <T extends string>(lista: readonly T[], v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v)
const entero = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 10000

/** Convierte algo de fuera (enlace, almacén del navegador, petición) en un Diseno, o null si no lo es. No comprueba límites. */
export function leerDiseno(x: unknown): Diseno | null {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const k = Object.keys(o)
  if (k.length !== CAMPOS.length || !CAMPOS.every((c) => k.includes(c))) return null
  const { modelo, ancho, alto, marco, panel, filas, mano, tirador, herraje, mirilla } = o
  if (!es(MODELOS, modelo) || !entero(ancho) || !entero(alto) || !entero(filas) || !es(ACABADOS_WEB, marco) || !es(ACABADOS_WEB, panel)) return null
  if (!es(['izquierda', 'derecha'] as const, mano) || !es(TIRADORES, tirador) || !es(HERRAJES, herraje) || typeof mirilla !== 'boolean') return null
  return { modelo, ancho, alto, marco, panel, filas, mano, tirador, herraje, mirilla }
}

/** Texto corto para compartir: v1.entrada.825.2030.sapelli.sapelliclaro.3.i.pomo.laton.1 */
export const serializar = (d: Diseno) =>
  ['v1', d.modelo, d.ancho, d.alto, d.marco, d.panel, d.filas, d.mano[0], d.tirador, d.herraje, d.mirilla ? 1 : 0].join('.')

const TEXTO = /^v1\.([a-z]{1,20})\.(\d{1,4})\.(\d{1,4})\.([a-z]{1,20})\.([a-z]{1,20})\.(\d{1,2})\.([id])\.([a-z]{1,20})\.([a-z]{1,20})\.([01])$/
/** Lee un texto que puede venir de cualquiera. Lo que no se pueda fabricar se ajusta y se cuenta. */
export function leer(texto: string): Ajuste | null {
  const t = texto.length <= 200 && TEXTO.exec(texto)
  if (!t) return null
  const d = leerDiseno({
    modelo: t[1], ancho: +t[2], alto: +t[3], marco: t[4], panel: t[5], filas: +t[6],
    mano: t[7] === 'i' ? 'izquierda' : 'derecha', tirador: t[8], herraje: t[9], mirilla: t[10] === '1',
  })
  return d && ajustar(d)
}

/** El enlace va detrás de #: no viaja al servidor ni queda en sus registros */
export const enlace = (d: Diseno, base: string) => `${base.split('#')[0]}#mi-puerta=${serializar(d)}`
export const leerEnlace = (hash: string) => {
  const t = /^#?mi-puerta=([^&#]+)/.exec(hash)
  return t ? leer(t[1]) : null
}
