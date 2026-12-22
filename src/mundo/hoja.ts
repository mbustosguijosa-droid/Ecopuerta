import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Diseno, Herraje } from '../pedido/tipos'
import type { Sitio } from './luz'
import { madera, metal as metalDe, type Madera } from './materiales'
import { ANCHO_VETA, LARGO_VETA, type Vetas } from './vetas'

/** Una puerta dibujada con sus medidas. Es la misma en la portada, en la galería y en el configurador. */
export type Hoja = {
  raiz: THREE.Group // apoyada en el suelo, centrada, con la cara hacia +z
  marco: Madera
  panel: Madera
  ahora: Diseno
  pon: (d: Diseno, ya?: boolean) => void
  /** Radianes; en positivo se abre hacia quien mira */
  abre: (rad: number) => void
  /** 0 suelta, 1 bajada */
  manilla: (x: number) => void
  cerco: (si: boolean) => void
  angulo: () => number
  /** Cambia mientras cambia el color */
  tono: () => number
  /** Distancia a la que un rayo da en la hoja, como si fuera una tabla lisa */
  toca: (rayo: THREE.Ray) => number
  /** Sube cada vez que cambia la forma */
  version: () => number
  avanza: (dt: number) => boolean
  tirar: () => void
}

export const GRUESO = 0.045
const C = GRUESO / 2
type Papel = 'marco' | 'panel' | 'metal'
type G = THREE.BufferGeometry

const moldes = new Map<number, { signo: Int8Array; normal: Float32Array }>()
/**
 * La misma pieza de cantos redondeados que da RoundedBoxGeometry, sin sus cuentas: esquinas y normales son
 * iguales en todas las medidas, así que se calculan una vez y luego solo se estiran. Un deslizador lo agradece.
 */
function canteada(w: number, h: number, f: number, partes: number, radio: number) {
  let m = moldes.get(partes)
  if (!m) {
    const q = new RoundedBoxGeometry(1, 1, 1, partes, 0.1)
    m = { signo: Int8Array.from(q.attributes.position.array, Math.sign), normal: q.attributes.normal.array as Float32Array }
    moldes.set(partes, m)
  }
  const r = Math.min(w / 2, h / 2, f / 2, radio)
  const medio = [w / 2 - r, h / 2 - r, f / 2 - r]
  const v = new Float32Array(m.normal.length)
  for (let i = 0; i < v.length; i++) v[i] = medio[i % 3] * m.signo[i] + m.normal[i] * r
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(v, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal.slice(), 3))
  return g
}

const azar = (n: number) => {
  const q = Math.sin(n * 78.233 + 1.7) * 43758.5453
  return q - Math.floor(q)
}
/** Cada tabla sale de un sitio del tronco: una de las seis tiras del dibujo, centrada, y a una altura cualquiera. */
const deTronco = (n: number) => [((Math.floor(azar(n) * 6) + 0.5) / 6) * ANCHO_VETA, azar(n + 0.37) * LARGO_VETA, azar(n + 0.71) * 0.999]

/** Añade la luz de rincón y la veta, a lo largo de la pieza: tumbada en los travesaños, de pie en los largueros. */
function acaba(g: G, tumbada: boolean, n: number, ao?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number) {
  const q = g.index ? g.toNonIndexed() : g
  q.clearGroups()
  const p = q.attributes.position
  const nn = q.attributes.normal
  const u = new Float32Array(p.count * 2)
  const a = new Float32Array(p.count)
  const [du, dv, tono] = deTronco(n)
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    u[i * 2] = ((tumbada ? y : x + z) + du) / ANCHO_VETA
    u[i * 2 + 1] = ((tumbada ? x + z : y) + dv) / LARGO_VETA
    a[i] = ao ? ao(x, y, z, nn.getX(i), nn.getY(i), nn.getZ(i)) : 1
  }
  q.setAttribute('uv', new THREE.BufferAttribute(u, 2))
  if (!q.attributes.aAo) q.setAttribute('aAo', new THREE.BufferAttribute(a, 1))
  q.setAttribute('aPieza', new THREE.BufferAttribute(new Float32Array(p.count).fill(tono + (tumbada ? 1 : 0)), 1))
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'aAo', 'aPieza'].includes(k)) q.deleteAttribute(k)
  return q
}

type XY = [number, number]
/** Un tramo del contorno, con hacia dónde queda el interior en cada punta */
type Tramo = { a: XY; b: XY; na: XY; nb: XY }
/** El contorno metido `d` hacia dentro. Siempre con los mismos tramos, para poder coser un anillo con el siguiente */
type Contorno = (d: number) => Tramo[]

const recto = (w: number, h: number): Contorno => (d) => {
  const [x, y] = [w / 2 - d, h / 2 - d]
  const t = (a: XY, b: XY, n: XY): Tramo => ({ a, b, na: n, nb: n })
  return [t([-x, -y], [x, -y], [0, 1]), t([x, -y], [x, y], [-1, 0]), t([x, y], [-x, y], [0, -1]), t([-x, y], [-x, -y], [1, 0])]
}
const PASOS = 12
const curva = (c: XY, r: number, a0: number, a1: number, haciaFuera: boolean, n = PASOS): Tramo[] =>
  Array.from({ length: n }, (_, i) => {
    const en = (k: number) => a0 + ((a1 - a0) * k) / n
    const p = (t: number): XY => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]
    const q = (t: number): XY => (haciaFuera ? [Math.cos(t), Math.sin(t)] : [-Math.cos(t), -Math.sin(t)])
    return { a: p(en(i)), b: p(en(i + 1)), na: q(en(i)), nb: q(en(i + 1)) }
  })
/** Un rectángulo con una esquina comida por un círculo, para dejar sitio al pomo o a la mirilla */
const conMuesca = (w: number, h: number, c: XY, r: number): Contorno => (d) => {
  const [sx, sy] = [Math.sign(c[0]), Math.sign(c[1])]
  const [x, y, R] = [w / 2 - d, h / 2 - d, r + d]
  // Se calcula en la esquina de arriba a la derecha y se refleja a la que toque
  const [cx, cy] = [Math.abs(c[0]), Math.abs(c[1])]
  const arriba: XY = [cx - Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)), y]
  const lado: XY = [x, cy - Math.sqrt(Math.max(0, R * R - (x - cx) ** 2))]
  const ang = (p: XY) => (Math.atan2(p[1] - cy, p[0] - cx) + Math.PI * 2) % (Math.PI * 2)
  const t = (a: XY, b: XY, n: XY): Tramo => ({ a, b, na: n, nb: n })
  const l = [t([-x, -y], [x, -y], [0, 1]), t([x, -y], lado, [-1, 0]), ...curva([cx, cy], R, ang(lado), ang(arriba), true), t(arriba, [-x, y], [0, -1]), t([-x, y], [-x, -y], [1, 0])]
  const f = (p: XY): XY => [p[0] * sx, p[1] * sy]
  const m = l.map((q) => ({ a: f(q.a), b: f(q.b), na: f(q.na), nb: f(q.nb) }))
  return sx * sy > 0 ? m : m.map((q) => ({ a: q.b, b: q.a, na: q.nb, nb: q.na }))
}
/** Un óvalo de lados rectos: el escudo de la cerradura */
const ovalo = (w: number, h: number): Contorno => (d) => {
  const [r, y] = [w / 2 - d, h / 2 - w / 2]
  const t = (a: XY, b: XY, n: XY): Tramo => ({ a, b, na: n, nb: n })
  return [...curva([0, y], r, 0, Math.PI, false, 20), t([-r, y], [-r, -y], [1, 0]), ...curva([0, -y], r, Math.PI, Math.PI * 2, false, 20), t([r, -y], [r, y], [-1, 0])]
}

/** [cuánto entra, altura sobre la cara, luz que le llega] */
type Punto = [number, number, number]
/** Ningún canto de madera es un filo: cada esquina del perfil se mata con un radio pequeño, que es lo que recoge la luz. */
function mata(p: Punto[], r = 0.0011): Punto[] {
  return p.flatMap((q, i) => {
    if (!i || i === p.length - 1) return [q]
    const [a, b] = [p[i - 1], p[i + 1]]
    const [la, lb] = [Math.hypot(a[0] - q[0], a[1] - q[1]), Math.hypot(b[0] - q[0], b[1] - q[1])]
    const giro = Math.abs(Math.atan2((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0]), (q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1])))
    if (giro < 0.3) return [q]
    const [ka, kb] = [Math.min(0.45, r / la), Math.min(0.45, r / lb)]
    const [A, B] = [q.map((v, k) => v + (a[k] - v) * ka), q.map((v, k) => v + (b[k] - v) * kb)]
    return [0, 1, 2].map((k) => {
      const t = k / 2
      return q.map((v, j) => A[j] * (1 - t) ** 2 + 2 * v * t * (1 - t) + B[j] * t * t) as Punto
    })
  })
}

/**
 * Pasa un perfil por un contorno, como la fresa por el canto. `lados`: cada lado es un listón aparte, cortado a
 * inglete y con su veta; si no, todo es una tabla maciza. `una`: solo por la cara de fuera.
 */
function perfil(c: Contorno, an: Punto[], { tapa = true, lados = false, una = false, tumbada = false, n = 0, base = C } = {}) {
  const v: number[] = [], no: number[] = [], l: number[] = [], uv: number[] = [], pz: number[] = []
  const anillos = an.map((q) => c(q[0]))
  const N = an.length
  // Hacia dónde mira cada tramo del perfil, y suavizado con el vecino si la esquina es redonda
  const cara = an.slice(1).map((q, i) => {
    const [d, z] = [q[0] - an[i][0], q[1] - an[i][1]]
    const k = Math.hypot(d, z) || 1
    return [-z / k, d / k]
  })
  const en = (i: number, punta: 0 | 1) => {
    const a = cara[i], b = cara[i + (punta ? 1 : -1)]
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.62) return a
    const k = Math.hypot(a[0] + b[0], a[1] + b[1])
    return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]
  }
  const T = anillos[0].length
  const de = Array.from({ length: T }, (_, k) => {
    const { na } = anillos[0][k]
    const h = lados ? Math.abs(na[1]) > 0.5 : tumbada
    return { h, t: deTronco(lados ? n + k * 0.13 : n) }
  })
  for (const s of una ? [1] : [1, -1]) {
    const pon = (p: XY, m: XY, i: number, nn: number[], k: number) => {
      const [x, y, z] = [p[0], p[1], (base + an[i][1]) * s]
      v.push(x, y, z)
      no.push(m[0] * nn[0], m[1] * nn[0], nn[1] * s)
      l.push(an[i][2])
      const { h, t } = de[k]
      // En un listón la veta corre por su largo; a lo ancho cuenta lo que entra el perfil
      const cruza = lados ? an[i][0] - an[N - 1][0] / 2 : h ? y : x
      uv.push((cruza + t[0]) / ANCHO_VETA, ((h ? x : y) + t[1]) / LARGO_VETA)
      pz.push(t[2] + (h ? 1 : 0))
    }
    for (let i = 0; i < N - 1; i++) {
      const [n0, n1] = [en(i, 0), en(i, 1)]
      for (let k = 0; k < T; k++) {
        const [q, r] = [anillos[i][k], anillos[i + 1][k]]
        const e = [() => pon(q.a, q.na, i, n0, k), () => pon(q.b, q.nb, i, n0, k), () => pon(r.b, r.nb, i + 1, n1, k), () => pon(r.a, r.na, i + 1, n1, k)]
        for (const j of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) e[j]()
      }
    }
    if (tapa) for (let k = 0; k < T; k++) {
      const q = anillos[N - 1][k]
      const p: XY[] = s > 0 ? [q.a, q.b, [0, 0]] : [q.b, q.a, [0, 0]]
      for (const x of p) pon(x, [0, 0], N - 1, [0, 1], k)
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [k, a, t] of [['position', v, 3], ['normal', no, 3], ['aAo', l, 1], ['uv', uv, 2], ['aPieza', pz, 1]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, t))
  return g
}

/** El marco de pino de la castellana, achaflanado alrededor de cada cuarterón */
const CH = 0.011
const CHAFLAN = mata([[0, 0, 0.98], [CH - 0.0005, -0.0092, 0.72], [CH, -0.0175, 0.35]], 0.001)
/** Su cuarterón: rebaje oscuro, bisel ancho y el campo en alto */
const CUARTERON = mata([[-0.001, -0.0165, 0.3], [0.002, -0.0165, 0.34], [0.0135, -0.0165, 0.55], [0.0245, -0.0042, 0.82], [0.0262, -0.0036, 0.8], [0.0275, -0.0018, 1], [0.034, -0.0016, 1]], 0.0013)
const MOLDURA = mata([[-0.002, 0, 0.9], [0.002, 0, 0.8], [0.0045, 0.0055, 0.95], [0.012, 0.0075, 1], [0.017, 0.004, 0.85], [0.021, 0.001, 0.62], [0.024, -0.0085, 0.42], [0.031, -0.0095, 0.55], [0.036, -0.0095, 0.75], [0.062, -0.0035, 0.96], [0.0645, -0.0015, 1], [0.07, -0.0015, 1]], 0.0014)
const LISTON = mata([[0, -0.001, 0.6], [0.0012, 0.0045, 0.9], [0.0055, 0.0085, 1], [0.0105, 0.0095, 1], [0.0135, 0.0065, 0.85], [0.016, 0.006, 0.82], [0.0215, 0.0045, 0.95], [0.025, -0.001, 0.55]], 0.0012)
/** Tablero en relieve de la de entrada: apenas unos milímetros, con el canto redondo */
const PLACA = mata([[-0.0012, -0.0005, 0.34], [0.0012, 0.0002, 0.45], [0.0022, 0.0036, 0.75], [0.0078, 0.0068, 0.97], [0.015, 0.007, 1]], 0.0016)
const ZOCALO = mata([[-0.0002, -0.0005, 0.4], [0.001, 0.0035, 0.7], [0.0085, 0.0078, 0.95], [0.016, 0.008, 1]], 0.002)

function piezas(d: Diseno) {
  const w = d.ancho / 1000
  const h = d.alto / 1000
  const sal: Record<Papel, G[]> = { marco: [], panel: [], metal: [] }
  let n = 1
  /** `entera`: la chapa no sale de un tronco al azar, va centrada en la hoja y la cubre sin repetirse */
  type Caja = { g?: number; r?: number; luz?: number; tumbada?: boolean; entera?: boolean }
  const caja = (papel: 'marco' | 'panel', x0: number, x1: number, y0: number, y1: number, { g = GRUESO, r = 0.0009, luz = 1, tumbada = x1 - x0 > y1 - y0, entera = false }: Caja = {}) => {
    const [a, b] = [x1 - x0, y1 - y0]
    const q = acaba(canteada(a, b, g, 2, Math.min(r, g / 2.1, a / 2.1, b / 2.1)), tumbada, n++, (_x, _y, _z, _nx, _ny, nz) => luz * (0.4 + 0.6 * Math.min(1, Math.abs(nz) * 1.05)))
    if (entera) {
      const [p, u, z] = [q.attributes.position, q.attributes.uv, q.attributes.aPieza]
      for (let i = 0; i < p.count; i++) {
        u.setXY(i, (p.getX(i) + 0.55) / ANCHO_VETA, (p.getY(i) + b / 2 + 0.05) / LARGO_VETA)
        z.setX(i, 0.5)
      }
    }
    sal[papel].push(q.translate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2, 0))
  }
  const aro = (papel: Papel, p: Punto[], x0: number, x1: number, y0: number, y1: number, mas: Parameters<typeof perfil>[2] & { c?: Contorno } = {}) =>
    sal[papel].push(perfil(mas.c ?? recto(x1 - x0, y1 - y0), p, { tumbada: x1 - x0 > y1 - y0, n: n++, ...mas }).translate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2, 0))
  const metal = (g: G, x: number, y: number, z: number) => sal.metal.push(acaba(g, false, 0).translate(x, y, z))
  const m = d.modelo
  const filas = Math.max(1, Math.round(d.filas))
  /** Dónde caben la mirilla y el pomo sin pisar un cuarterón */
  let mirilla = Math.min(1.52, h * 0.74)
  let pomo = Math.min(1.04, h * 0.51)

  if (m === 'castellana') {
    const mo = Math.min(0.128, w * 0.142), tr = 0.08, pe = 0.076, z0 = 0.135
    const alto = (h - z0 - mo * 0.98 - tr * (filas - 1)) / filas
    const huecos = Array.from({ length: filas }, (_, i) => [z0 + i * (alto + tr), z0 + i * (alto + tr) + alto])
    // Dos largueros de arriba abajo; los travesaños entran en ellos y los peinazos, en los travesaños
    caja('marco', 0, mo - CH, 0, h)
    caja('marco', w - mo + CH, w, 0, h)
    for (let i = 0; i <= filas; i++) caja('marco', mo - CH, w - mo + CH, i ? huecos[i - 1][1] + CH : 0, i < filas ? huecos[i][0] - CH : h)
    huecos.forEach(([y0, y1], i) => {
      const nn = (filas - i) % 2 ? 3 : 2
      const an = (w - 2 * mo - pe * (nn - 1)) / nn
      for (let k = 0; k < nn; k++) {
        const x = mo + k * (an + pe)
        aro('marco', CHAFLAN, x - CH, x + an + CH, y0 - CH, y1 + CH, { tapa: false, lados: true })
        // Los pequeños llevan la veta de pie y los apaisados, tumbada
        aro('panel', CUARTERON, x, x + an, y0, y1, { tumbada: nn === 2 })
        if (k) caja('marco', x - pe + CH, x - CH, y0 - CH, y1 + CH, { tumbada: false })
      }
    })
    const ejes = huecos.slice(1).map(([y0], i) => (y0 + huecos[i][1]) / 2)
    mirilla = ejes.reduce((a, y) => (Math.abs(y - 1.53) < Math.abs(a - 1.53) ? y : a), 9)
  } else if (m === 'blanca') {
    const mo = Math.min(0.105, w * 0.13), z0 = 0.17, tr = 0.075
    const f = [1.6, 0.42, 1.75, 0.76]
    const suma = f.reduce((a, b) => a + b)
    const libre = h - z0 - mo - tr * 3
    // Va lacada de una pieza: las juntas no se ven
    const junta = { r: 0.0002 }
    caja('marco', 0, mo, 0, h, junta)
    caja('marco', w - mo, w, 0, h, junta)
    caja('marco', mo, w - mo, 0, z0, junta)
    let y = z0
    f.forEach((k, i) => {
      const y1 = y + (libre * k) / suma
      aro('panel', MOLDURA, mo, w - mo, y, y1)
      caja('marco', mo, w - mo, y1, i === 3 ? h : y1 + tr, junta)
      y = y1 + tr
    })
  } else if (m === 'lacadas') {
    const mo = Math.min(0.13, w * 0.16), s = 0.0026
    // Las líneas fresadas son juntas con un fondo rehundido
    caja('marco', 0.004, w - 0.004, 0.004, h - 0.004, { g: GRUESO - 0.011, luz: 0.16 })
    caja('marco', 0, mo - s, 0, h, { r: 0.0018 })
    caja('marco', w - mo + s, w, 0, h, { r: 0.0018 })
    for (let i = 0; i < filas; i++) caja('panel', mo + s, w - mo - s, (h * i) / filas + (i ? s : 0), (h * (i + 1)) / filas - (i < filas - 1 ? s : 0), { r: 0.0018 })
  } else if (m === 'seguridad') {
    // Una chapa entera por cara, el canto y, protegiéndolo, un perfil metálico de cuatro milímetros
    const t = 0.0042
    caja('panel', t, w - t, t, h - t, { r: 0.0005, tumbada: false, entera: true })
    caja('marco', 0.0006, w - 0.0006, 0.0006, h - 0.0006, { g: GRUESO - 0.004 })
    for (const s of [1, -1]) {
      const p = perfil(recto(w, h), mata([[0, -0.006, 0.7], [0.0002, 0.0006, 1], [t - 0.0003, 0.0006, 1], [t, -0.001, 0.5]], 0.0005), { tapa: false, lados: true, una: true })
      sal.metal.push((s > 0 ? p : p.rotateY(Math.PI)).translate(0, h / 2, 0))
    }
  } else {
    // Entrada: bastidor a inglete, listón, y dentro un tablero con sus cuarterones en relieve; abajo, el zócalo
    const mo = Math.min(0.115, w * 0.135)
    const zo = h * 0.137
    aro('marco', mata([[0, -0.0015, 0.5], [0.0012, 0, 1], [mo - 0.012, 0, 1]], 0.0008), 0, w, 0, h, { tapa: false, lados: true })
    caja('marco', 0.0004, w - 0.0004, 0.0004, h - 0.0004, { g: GRUESO - 0.003, luz: 0.98 })
    aro('panel', ZOCALO, mo + 0.004, w - mo - 0.004, 0.048, 0.048 + zo, { tumbada: true })
    const [x0, x1, y0, y1] = [mo - 0.014, w - mo + 0.014, 0.048 + zo + 0.045, h - mo - 0.01]
    aro('panel', LISTON, x0, x1, y0, y1, { tapa: false, lados: true })
    const rem = 0.041, paso = 0.037, pe = 0.058
    const [a, b] = [x0 + 0.025 + rem * 0.72, x1 - 0.025 - rem * 0.72]
    const [ya, yb] = [y0 + 0.025 + rem * 0.62, y1 - 0.025 - rem * 0.62]
    const cab = (yb - ya) * 0.132, pie = (yb - ya) * 0.116
    aro('marco', PLACA, a, b, yb - cab, yb, { tumbada: false })
    aro('marco', PLACA, a, b, ya, ya + pie, { tumbada: false })
    // Las parejas de abajo son más altas que las de arriba
    const peso: number[] = Array.from({ length: filas }, (_, i) => (i < filas / 2 ? 1 : 1.42))
    const libre = yb - ya - cab - pie - paso * (filas + 1)
    const alto = peso.map((q) => (libre * q) / peso.reduce((t, x) => t + x, 0))
    const c = w / 2
    let y = yb - cab - paso
    const cruces: number[] = []
    const parejas = alto.map((q) => {
      const p = [y - q, y]
      y -= q + paso
      cruces.push(y + paso / 2)
      return p
    })
    cruces.pop()
    // El pomo va en el cruce de abajo y la mirilla, en el de arriba, cada uno con su rodaja
    const ruedas = cruces.length ? [[cruces[cruces.length - 1], 0.071], ...(cruces.length > 1 ? [[cruces[0], 0.034]] : [])] : []
    if (ruedas.length) pomo = ruedas[0][0]
    mirilla = ruedas[1]?.[0] ?? (yb - cab + parejas[0][1]) / 2
    for (const [p0, p1] of parejas) for (const [xa, xb] of [[a, c - pe / 2], [c + pe / 2, b]]) {
      const en = ruedas.find(([q]) => Math.abs(q - p0) < paso || Math.abs(q - p1) < paso)
      const [mx, my] = [(xa + xb) / 2, (p0 + p1) / 2]
      aro('marco', PLACA, xa, xb, p0, p1, { tumbada: false, c: en && conMuesca(xb - xa, p1 - p0, [c - mx, en[0] - my], en[1]) })
    }
    for (const [q, r] of ruedas) sal.marco.push(perfil(ovalo((r - 0.011) * 2, (r - 0.011) * 2 + 1e-5), PLACA, { una: true, n: n++ }).translate(0, q, 0))
  }

  // Herrajes. `lado` es el canto de la cerradura
  const lado = d.mano === 'izquierda' ? 1 : -1
  const cx = lado * (w / 2 - 0.06)
  const cy = Math.min(1.04, h * 0.51)
  const eje = new THREE.Vector3(cx, cy + 0.045, 0)
  const giran: G[] = []
  const cuadrada = d.herraje === 'negro'
  const torno = (p: [number, number][], n = 48) => new THREE.LatheGeometry([...p].reverse().map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(Math.PI / 2)
  const disco = (r: number, g: number) => torno([[0, g / 2], [r - 0.0012, g / 2], [r - 0.0003, g / 2 - 0.0004], [r, g / 2 - 0.0013], [r, -g / 2]])
  const chapa = (c: Contorno, g: number, r = 0.002) => perfil(c, mata([[0, 0, 0.6], [0.0002, g - r, 0.95], [r, g, 1], [r + 0.001, g, 1]], r), { una: true, base: 0 })
  /** Bombillo: aro, giro y el ojo de la llave, que es solo una sombra */
  const bombillo = (x: number, y: number, z: number, s: number, gira = false) => {
    // El cilindro de una puerta con barra da la vuelta al abrir: va con las piezas que giran
    if (gira) eje.set(x, y, 0)
    const pon = (g: G, dz: number) => (gira ? giran.push(acaba(g, false, 0).translate(0, 0, z + s * dz)) : metal(s > 0 ? g : g.rotateY(Math.PI), x, y, z + s * dz))
    pon(torno([[0, 0.0035], [0.0075, 0.0035], [0.0082, 0.003], [0.0085, 0.0012], [0.0105, 0.0012], [0.0112, 0.0026], [0.0125, 0.003], [0.0148, 0.0022], [0.0155, 0]]), 0)
    const ojo = acaba(perfil(ovalo(0.0022, 0.0085), [[0, 0, 0.03], [0.0004, 0.0001, 0.03]], { una: true, base: 0 }), false, 0)
    ojo.setAttribute('aAo', new THREE.BufferAttribute(new Float32Array(ojo.attributes.position.count).fill(0.03), 1))
    ;(gira ? giran : sal.metal).push((s > 0 ? ojo : ojo.rotateY(Math.PI)).translate(gira ? 0 : x, gira ? 0 : y, z + s * 0.0037))
  }
  /** Escudo de seguridad ovalado, como el de las fotos: base, resalte y el bombillo arriba */
  const escudo = (x: number, y: number, z: number, s: number, gira = false) => {
    const pon = (g: G, dy: number, dz: number) => metal(s > 0 ? g : g.rotateY(Math.PI), x, y + dy, z + s * dz)
    pon(chapa(ovalo(0.054, 0.098), 0.0075, 0.003), 0, 0)
    pon(torno([[0, 0.005], [0.0185, 0.005], [0.0205, 0.0042], [0.0215, 0.0025], [0.0215, 0]]), 0.018, 0.0072)
    bombillo(x, y + 0.018, z + s * 0.0122, s, gira)
  }
  for (const s of [1, -1]) {
    const z = s * C
    if (d.tirador === 'barra' && s > 0) {
      const l = Math.min(0.8, h * 0.37)
      const bx = lado * (w / 2 - 0.125)
      metal(torno([[0, l / 2], [0.0137, l / 2], [0.0154, l / 2 - 0.0006], [0.016, l / 2 - 0.0022], [0.016, -l / 2 + 0.0022], [0.0154, -l / 2 + 0.0006], [0.0137, -l / 2], [0, -l / 2]], 40).rotateX(-Math.PI / 2), bx, cy + 0.06, z + 0.07)
      for (const k of [-1, 1]) {
        metal(disco(0.0088, 0.06), bx, cy + 0.06 + k * l * 0.4, z + 0.032)
        metal(disco(0.0155, 0.004), bx, cy + 0.06 + k * l * 0.4, z + 0.002)
      }
      escudo(cx + lado * 0.022, cy, z, s, true)
    } else if (d.tirador === 'pomo' && s > 0) {
      const px = m === 'entrada' ? 0 : cx
      metal(torno([[0, 0.067], [0.009, 0.0665], [0.018, 0.0645], [0.0255, 0.06], [0.031, 0.053], [0.033, 0.046], [0.0315, 0.038], [0.026, 0.0315], [0.0185, 0.0275], [0.0145, 0.023], [0.0135, 0.0175], [0.016, 0.0135], [0.0205, 0.012], [0.03, 0.0112], [0.0375, 0.0095], [0.041, 0.0065], [0.0425, 0.0035], [0.0425, 0]], 64), px, px ? cy : pomo, z + (px ? 0 : 0.0045))
      if (m === 'castellana' || m === 'entrada' || m === 'seguridad') escudo(cx + lado * 0.012, (px ? cy : pomo) - (px === cx ? 0.12 : 0), z, s)
      else {
        metal(disco(0.0255, 0.007), cx, cy - 0.09, z + 0.0035)
        bombillo(cx, cy - 0.09, z + 0.007, s)
      }
    } else {
      // Manilla: roseta, cuello y brazo. En negro es de líneas rectas; en latón y acero, redonda
      const roseta = (y: number) => {
        const g = cuadrada ? chapa(recto(0.052, 0.052), 0.0085, 0.0014) : torno([[0, 0.0085], [0.0215, 0.0085], [0.0245, 0.0072], [0.0262, 0.0045], [0.0268, 0.002], [0.0268, 0]])
        metal(s > 0 ? g : g.rotateY(Math.PI), cx, y, z)
      }
      roseta(cy + 0.045)
      const cierra = m === 'castellana' || m === 'entrada' || m === 'seguridad'
      // Las de paso solo llevan la manilla, como en sus fotos
      if (cierra) escudo(cx, cy - 0.075, z, s)
      const cuello = cuadrada ? canteada(0.018, 0.018, 0.052, 2, 0.0015) : disco(0.0098, 0.052)
      const brazo = cuadrada
        ? canteada(0.132, 0.02, 0.011, 2, 0.0015).translate(-lado * 0.057, 0, 0)
        : new THREE.CapsuleGeometry(0.0098, 0.112, 12, 32).rotateZ(Math.PI / 2).scale(1, 1.06, 0.82).translate(-lado * 0.0555, 0, 0)
      giran.push(acaba(s > 0 ? cuello : cuello.rotateY(Math.PI), false, 0).translate(0, 0, z + s * 0.031), acaba(brazo, false, 0).translate(0, 0, z + s * 0.055))
    }
  }
  if (d.mirilla) {
    const zz = m === 'entrada' ? C + 0.0045 : C
    const r = m === 'seguridad' ? 1.45 : 1
    metal(torno([[0, 0.0022], [0.0058, 0.0022], [0.0066, 0.0052], [0.0085, 0.0062], [0.0112, 0.0052], [0.0135, 0.0028], [0.014, 0]].map(([a, b]) => [a * r, b * r] as [number, number])), 0, mirilla, zz)
    const lente = acaba(new THREE.SphereGeometry(0.006 * r, 20, 12).scale(1, 1, 0.35), false, 0)
    lente.setAttribute('aAo', new THREE.BufferAttribute(new Float32Array(lente.attributes.position.count).fill(0.12), 1))
    sal.metal.push(lente.translate(0, mirilla, zz + 0.0024 * r))
  }
  // Pernios: tres cuerpos y sus remates
  const nb = m === 'seguridad' ? 5 : h > 2.2 ? 4 : 3
  const L = 0.052
  const pernio: [number, number][] = [[0, L + 0.006], [0.0035, L + 0.0052], [0.0055, L + 0.003], [0.0052, L + 0.0008], [0.0078, L], [0.0078, 0.0176], [0.0068, 0.017], [0.0068, 0.0164], [0.0078, 0.0158], [0.0078, -0.0158], [0.0068, -0.0164], [0.0068, -0.017], [0.0078, -0.0176], [0.0078, -L], [0.0052, -L - 0.0008], [0.0055, -L - 0.003], [0.0035, -L - 0.0052], [0, -L - 0.006]]
  for (let i = 0; i < nb; i++) metal(torno(pernio, 24).rotateX(-Math.PI / 2), -lado * (w / 2 + 0.004), 0.2 + ((h - 0.4) * i) / (nb - 1), C + 0.004)

  const une = (g: G[]) => (g.length ? mergeGeometries(g)! : new THREE.BufferGeometry())
  return { marco: une(sal.marco), panel: une(sal.panel), metal: une(sal.metal), manilla: une(giran), eje, vuelta: d.tirador === 'barra' ? 1.57 : 0.62, w, h, lado }
}

/** Cerco de la pared: la jamba por dentro y el tapajuntas, cortado a inglete, por fuera */
function marcoDePared(w: number, h: number) {
  const g: G[] = []
  const pon = (a: number, b: number, f: number, x: number, y: number, z: number) => g.push(acaba(canteada(a, b, f, 2, 0.002), a > b, g.length + 5, (_x, _y, _z, _nx, _ny, nz) => 0.6 + 0.4 * Math.max(0, nz)).translate(x, y, z))
  const t = 0.075
  for (const s of [-1, 1]) pon(0.035, h + 0.006, 0.12, s * (w / 2 + 0.0215), (h + 0.006) / 2, -0.03)
  pon(w + 0.078, 0.035, 0.12, 0, h + 0.0215, -0.03)
  // El lado de abajo queda metido en el suelo
  const [W, H] = [w + 0.024 + t * 2, h + 0.006 + t * 2]
  const moldura = mata([[0, -0.02, 0.6], [0.0004, -0.002, 0.9], [0.004, 0.001, 1], [0.03, 0.0015, 1], [0.052, 0.0015, 1], [0.0545, -0.001, 0.7], [0.057, -0.001, 0.75], [0.0595, 0.0012, 0.95], [0.072, 0.0005, 1], [t, -0.004, 0.85], [t + 0.0004, -0.018, 0.55]], 0.0016)
  g.push(perfil(recto(W, H), moldura, { tapa: false, lados: true, una: true, base: 0.043, n: 3 }).translate(0, h + 0.006 + t - H / 2, 0))
  return mergeGeometries(g)!
}

const METALES: Record<Herraje, [string, number, number]> = { laton: ['#e3aa55', 1, 0.17], acero: ['#d3d7d8', 1, 0.27], negro: ['#1a1c1d', 0.5, 0.36] }

export function crearHoja(vetas: Vetas, d: Diseno, sitio: Sitio): Hoja {
  const marco = madera(vetas, d.marco, sitio)
  // Los cuarterones de la castellana van teñidos más oscuros que el sapelli de la de entrada
  const hondo = d.modelo === 'castellana' ? 0.68 : 1
  const panel = madera(vetas, d.panel, sitio, hondo)
  // El cerco es el de su foto, sea cual sea la hoja: roble en la de seguridad y sapelli en las otras
  const cerco = madera(vetas, d.modelo === 'seguridad' ? 'roble' : d.modelo === 'castellana' || d.modelo === 'entrada' ? 'sapelli' : d.marco, sitio, d.modelo === 'seguridad' ? 0.84 : hondo)
  const metal = metalDe(sitio)
  // Las sombras las dan las caras que ven la luz: así un rebaje de un centímetro también hace la suya
  for (const q of [marco.mat, panel.mat, cerco.mat, metal]) q.shadowSide = THREE.FrontSide
  const raiz = new THREE.Group()
  const gira = new THREE.Group()
  const dentro = new THREE.Group()
  const eje = new THREE.Group()
  raiz.add(gira)
  gira.add(dentro)
  const malla = (m: THREE.Material) => {
    const q = new THREE.Mesh(new THREE.BufferGeometry(), m)
    q.castShadow = q.receiveShadow = true
    return q
  }
  const [a, b, c, man, cer] = [malla(marco.mat), malla(panel.mat), malla(metal), malla(metal), malla(cerco.mat)]
  dentro.add(a, b, c, eje)
  eje.add(man)
  cer.visible = false
  raiz.add(cer)
  let mide = 0
  let lado = 1
  let vuelta = 0.62 // cuánto gira lo que se acciona: la manilla baja y el cilindro da un cuarto
  let ang = 0
  let veces = 0
  let tono = 0
  const local = new THREE.Ray()
  const alReves = new THREE.Matrix4()
  const tabla = new THREE.Box3()
  const toque = new THREE.Vector3()
  const h: Hoja = {
    raiz, marco, panel, ahora: d,
    pon(n, ya) {
      const v = h.ahora
      const forma = ya || (['modelo', 'ancho', 'alto', 'filas', 'mano', 'tirador', 'mirilla', 'herraje'] as const).some((k) => v[k] !== n[k])
      h.ahora = n
      tono += 0.41
      marco.cambia(n.marco, ya)
      panel.cambia(n.panel, ya)
      const [col, me, ru] = METALES[n.herraje]
      metal.uniforms.uColor.value.set(col)
      metal.uniforms.uMetal.value.set(me, ru)
      if (!forma) return
      veces++
      const p = piezas(n)
      for (const [q, g] of [[a, p.marco], [b, p.panel], [c, p.metal], [man, p.manilla]] as const) {
        q.geometry.dispose()
        q.geometry = g
        q.visible = !!g.attributes.position
      }
      if (cer.visible || mide === 0) {
        cer.geometry.dispose()
        cer.geometry = marcoDePared(p.w, p.h)
      }
      mide = p.w
      lado = p.lado
      vuelta = p.vuelta
      eje.position.copy(p.eje)
      gira.position.x = (-lado * p.w) / 2
      dentro.position.x = (lado * p.w) / 2
      h.abre(ang)
    },
    abre(x) {
      ang = x
      gira.rotation.y = -lado * x
    },
    angulo: () => ang,
    tono: () => tono,
    toca(rayo) {
      dentro.updateWorldMatrix(true, false)
      local.copy(rayo).applyMatrix4(alReves.copy(dentro.matrixWorld).invert())
      tabla.min.set(-mide / 2, 0, -0.06)
      tabla.max.set(mide / 2, h.ahora.alto / 1000, 0.09)
      return local.intersectBox(tabla, toque) ? toque.distanceTo(local.origin) : Infinity
    },
    version: () => veces,
    manilla: (x) => { eje.rotation.z = lado * vuelta * x },
    cerco(si) {
      if (si && !cer.visible) {
        cer.geometry.dispose()
        cer.geometry = marcoDePared(h.ahora.ancho / 1000, h.ahora.alto / 1000)
      }
      cer.visible = si
    },
    avanza(dt) {
      const si = [marco.avanza(dt), panel.avanza(dt)].some(Boolean)
      if (si) tono += 0.37
      return si
    },
    tirar() {
      for (const q of [a, b, c, man, cer]) q.geometry.dispose()
      for (const m of [marco.mat, panel.mat, cerco.mat, metal]) m.dispose()
    },
  }
  h.pon(d, true)
  return h
}
