import * as THREE from 'three'
import pinoUrl from './tex/pino.webp'
import pinoR from './tex/pino-r.webp'
import sapelliUrl from './tex/sapelli.webp'
import sapelliR from './tex/sapelli-r.webp'
import nogalUrl from './tex/nogal.webp'
import nogalR from './tex/nogal-r.webp'

/*
 * La puerta, pieza a pieza. Medidas en metros. Origen: centro de la hoja, cara vista hacia +z.
 * Está construida como una de verdad: largueros, peinazos, montantes y cuarterones sueltos.
 */
export const MODELOS = ['Castellana', 'Clásica', 'Fresada', 'Lisa'] as const
export const ACABADOS = ['Pino y sapelli', 'Sapelli', 'Nogal', 'Lacado blanco'] as const
export const TIRADORES = ['Pomo dorado', 'Manilla negra', 'Tirador de acero'] as const
export const BISAGRAS = ['A la izquierda', 'A la derecha'] as const
export type Diseno = {
  modelo: (typeof MODELOS)[number]
  acabado: (typeof ACABADOS)[number]
  tirador: (typeof TIRADORES)[number]
  bisagras: (typeof BISAGRAS)[number]
}
export const DISENO_INICIAL: Diseno = {
  modelo: 'Castellana',
  acabado: 'Pino y sapelli',
  tirador: 'Pomo dorado',
  bisagras: 'A la derecha',
}

export const ANCHO = 0.86
export const ALTO = 2.04
export const GRUESO = 0.045

export type Grupo = 'larguero' | 'peinazo' | 'montante' | 'cuarteron' | 'herraje'
type Veta = 'v' | 'h'
type Aro = [margen: number, z: number]

/** Une una serie de rectángulos concéntricos (margen hacia dentro, altura z) en una sola pieza. */
function perfil(w: number, h: number, aros: Aro[], veta: Veta, semilla: number): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  // La textura cubre 0,55 x 1,1 m; cada pieza sale de un trozo distinto de la tabla.
  const ou = (semilla * 0.377) % 1
  const ov = (semilla * 0.619) % 1
  const pon = (p: THREE.Vector3, n: THREE.Vector3) => {
    pos.push(p.x, p.y, p.z)
    nor.push(n.x, n.y, n.z)
    const lado = Math.abs(n.z) < 0.3
    const a = p.x + (lado && Math.abs(n.x) > 0.5 ? p.z : 0)
    const b = p.y + (lado && Math.abs(n.y) > 0.5 ? p.z : 0)
    if (veta === 'v') uv.push(a / 0.55 + ou, b / 1.1 + ov)
    else uv.push(b / 0.55 + ou, a / 1.1 + ov)
  }
  const n = new THREE.Vector3()
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize()
    if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) return
    for (const p of [a, b, c, a, c, d]) pon(p, n)
  }
  const esquinas = ([m, z]: Aro) => {
    const x = w / 2 - m
    const y = h / 2 - m
    return [
      new THREE.Vector3(-x, -y, z),
      new THREE.Vector3(x, -y, z),
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(-x, y, z),
    ]
  }
  const r = aros.map(esquinas)
  const [t0, t1, t2, t3] = r[0]
  quad(t1, t0, t3, t2) // trasera
  for (let i = 0; i < r.length - 1; i++)
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4
      quad(r[i][k], r[i][j], r[i + 1][j], r[i + 1][k])
    }
  const u = r[r.length - 1]
  quad(u[0], u[1], u[2], u[3])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

const G = GRUESO / 2
/** Tabla con los cantos redondeados. */
const tabla = (w: number, h: number, v: Veta, s: number, canto = 0.006, z = G) =>
  perfil(w, h, [[canto * 0.3, -z], [0, -z + canto * 0.3], [0, z - canto], [canto * 0.3, z - canto * 0.3], [canto, z]], v, s)
/** Cuarterón: pestaña, bisel ancho y centro en relieve. */
const cuarteron = (w: number, h: number, v: Veta, s: number) =>
  perfil(w, h, [[0, -0.014], [0, 0.002], [0.012, 0.002], [0.013, 0.005], [0.034, 0.013], [0.0345, 0.0165], [0.037, 0.018]], v, s)

type Pieza = { geo: THREE.BufferGeometry; x: number; y: number; z: number; grupo: Grupo; mat: 'marco' | 'panel' | 'ranura' }

function piezas(modelo: Diseno['modelo']): Pieza[] {
  const out: Pieza[] = []
  let s = 1
  const L = 0.115 // ancho del larguero
  const dentro = ANCHO - 2 * L
  const add = (grupo: Grupo, mat: Pieza['mat'], x: number, y: number, z: number, geo: THREE.BufferGeometry) =>
    out.push({ grupo, mat, x, y, z, geo })

  if (modelo === 'Castellana' || modelo === 'Clásica') {
    for (const lado of [-1, 1]) add('larguero', 'marco', lado * (ANCHO / 2 - L / 2), 0, 0, tabla(L, ALTO, 'v', s++))
    const filas = modelo === 'Castellana' ? [3, 2, 3, 2, 3, 2, 3, 2] : [1, 2, 2, 2, 1]
    const alturas = modelo === 'Castellana' ? filas.map(() => 1) : [0.8, 1.55, 1.55, 1.55, 1.5]
    const P = modelo === 'Castellana' ? 0.062 : 0.075
    const arriba = 0.1
    const abajo = 0.14
    const M = modelo === 'Castellana' ? 0.062 : 0.075
    const util = ALTO - arriba - abajo - P * (filas.length - 1)
    const total = alturas.reduce((a, b) => a + b, 0)
    add('peinazo', 'marco', 0, ALTO / 2 - arriba / 2, 0, tabla(dentro, arriba, 'h', s++))
    add('peinazo', 'marco', 0, -ALTO / 2 + abajo / 2, 0, tabla(dentro, abajo, 'h', s++))
    let y = ALTO / 2 - arriba
    filas.forEach((n, i) => {
      const h = (util * alturas[i]) / total
      const cy = y - h / 2
      const w = (dentro - M * (n - 1)) / n
      for (let k = 0; k < n; k++) {
        const x = -dentro / 2 + w / 2 + k * (w + M)
        add('cuarteron', 'panel', x, cy, 0, cuarteron(w - 0.002, h - 0.002, n === 3 || modelo === 'Clásica' ? 'v' : 'h', s++))
        if (k < n - 1) add('montante', 'marco', x + w / 2 + M / 2, cy, 0, tabla(M, h, 'v', s++))
      }
      y -= h
      if (i < filas.length - 1) {
        add('peinazo', 'marco', 0, y - P / 2, 0, tabla(dentro, P, 'h', s++))
        y -= P
      }
    })
    return out
  }

  if (modelo === 'Fresada') {
    add('larguero', 'ranura', 0, 0, -0.004, tabla(ANCHO - 0.004, ALTO - 0.004, 'v', s++, 0.002, G - 0.006))
    const f = 0.006
    const lat = 0.13
    for (const lado of [-1, 1]) add('larguero', 'marco', lado * (ANCHO / 2 - lat / 2), 0, 0, tabla(lat, ALTO, 'v', s++, 0.003))
    const n = 5
    const h = (ALTO - f * (n - 1)) / n
    for (let i = 0; i < n; i++)
      add('peinazo', 'marco', 0, ALTO / 2 - h / 2 - i * (h + f), 0, tabla(ANCHO - 2 * lat - 2 * f, h, 'v', s++, 0.003))
    return out
  }

  // Lisa: una sola hoja con el canto macizo
  add('larguero', 'marco', 0, 0, 0, tabla(ANCHO, ALTO, 'v', s++, 0.004))
  return out
}

// ---------- Materiales ----------
export type Texturas = Record<'pino' | 'sapelli' | 'nogal', { map: THREE.Texture; r: THREE.Texture }>

export async function cargarTexturas(aniso: number): Promise<Texturas> {
  const l = new THREE.TextureLoader()
  const una = async (u: string, color: boolean) => {
    const t = await l.loadAsync(u)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = aniso
    if (color) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const par = async (c: string, rug: string) => {
    const [map, r] = await Promise.all([una(c, true), una(rug, false)])
    return { map, r }
  }
  const [pino, sapelli, nogal] = await Promise.all([par(pinoUrl, pinoR), par(sapelliUrl, sapelliR), par(nogalUrl, nogalR)])
  return { pino, sapelli, nogal }
}

function madera(t: Texturas, k: keyof Texturas) {
  return new THREE.MeshPhysicalMaterial({
    map: t[k].map,
    bumpMap: t[k].r,
    bumpScale: k === 'pino' ? 0.6 : 0.9,
    roughness: 0.52,
    clearcoat: 0.35, // barniz
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.9,
  })
}

export function materiales(t: Texturas) {
  const blanco = new THREE.MeshPhysicalMaterial({ color: '#f1f1ee', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 })
  const ranura = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.9 })
  return {
    pino: madera(t, 'pino'),
    sapelli: madera(t, 'sapelli'),
    nogal: madera(t, 'nogal'),
    blanco,
    ranura,
    ranuraBlanca: new THREE.MeshStandardMaterial({ color: '#8d8d88', roughness: 0.9 }),
    laton: new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 1, roughness: 0.24 }),
    acero: new THREE.MeshStandardMaterial({ color: '#c9cccc', metalness: 1, roughness: 0.3 }),
    negro: new THREE.MeshStandardMaterial({ color: '#191a1b', metalness: 0.6, roughness: 0.42 }),
    hueco: new THREE.MeshStandardMaterial({ color: '#0b0a09', roughness: 1 }),
  }
}
export type Materiales = ReturnType<typeof materiales>

export function maderaDe(m: Materiales, a: Diseno['acabado'], parte: Pieza['mat'] | 'cerco'): THREE.Material {
  if (a === 'Lacado blanco') return parte === 'ranura' ? m.ranuraBlanca : m.blanco
  if (parte === 'ranura') return m.ranura
  if (a === 'Sapelli') return m.sapelli
  if (a === 'Nogal') return m.nogal
  return parte === 'panel' || parte === 'cerco' ? m.sapelli : m.pino
}

// ---------- Herrajes ----------
function herrajes(d: Diseno, m: Materiales, lado: number): THREE.Group {
  const g = new THREE.Group()
  const x = lado * (ANCHO / 2 - 0.058)
  const malla = (geo: THREE.BufferGeometry, mat: THREE.Material, px = 0, py = 0, pz = 0) => {
    const k = new THREE.Mesh(geo, mat)
    k.position.set(px, py, pz)
    k.castShadow = true
    g.add(k)
    return k
  }
  const escudo = (mat: THREE.Material, y: number) => {
    const f = new THREE.Shape()
    f.absarc(0, 0.034, 0.024, 0, Math.PI, false)
    f.absarc(0, -0.034, 0.024, Math.PI, 0, false)
    const e = malla(
      new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 5, curveSegments: 28 }),
      mat, x, y, G,
    )
    e.castShadow = true
    const c = malla(new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 32), mat, x, y + 0.012, G + 0.012)
    c.rotation.x = Math.PI / 2
    malla(new THREE.BoxGeometry(0.0028, 0.011, 0.002), m.hueco, x, y + 0.012, G + 0.0162)
  }
  if (d.tirador === 'Pomo dorado') {
    const p = [[0, 0], [0.034, 0], [0.034, 0.004], [0.028, 0.008], [0.013, 0.012], [0.0115, 0.028], [0.016, 0.034], [0.029, 0.044], [0.033, 0.056], [0.029, 0.068], [0.016, 0.076], [0, 0.078]]
    const c = new THREE.SplineCurve(p.map(([a, b]) => new THREE.Vector2(a, b)))
    const k = malla(new THREE.LatheGeometry(c.getPoints(60), 56), m.laton, x, 0.02, G)
    k.rotation.x = Math.PI / 2
    escudo(m.laton, -0.13)
  } else if (d.tirador === 'Manilla negra') {
    const r = malla(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 48), m.negro, x, 0.02, G + 0.004)
    r.rotation.x = Math.PI / 2
    const e = malla(new THREE.CylinderGeometry(0.0095, 0.0095, 0.05, 28), m.negro, x, 0.02, G + 0.03)
    e.rotation.x = Math.PI / 2
    const b = malla(new THREE.CapsuleGeometry(0.0095, 0.115, 10, 24), m.negro, x - lado * 0.056, 0.02, G + 0.054)
    b.rotation.z = Math.PI / 2
    escudo(m.negro, -0.12)
  } else {
    const b = malla(new THREE.CylinderGeometry(0.0125, 0.0125, 0.95, 36), m.acero, x, 0.05, G + 0.062)
    b.castShadow = true
    for (const y of [0.38, -0.28]) {
      const e = malla(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 20), m.acero, x, y, G + 0.03)
      e.rotation.x = Math.PI / 2
    }
    escudo(m.acero, -0.56)
  }
  return g
}

function bisagras(d: Diseno, m: Materiales, lado: number) {
  const g = new THREE.Group()
  const mat = d.tirador === 'Pomo dorado' ? m.laton : d.tirador === 'Manilla negra' ? m.negro : m.acero
  for (const y of [0.78, 0, -0.78]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.1, 20), mat)
    k.position.set(-lado * (ANCHO / 2 + 0.003), y, G + 0.004)
    k.castShadow = true
    g.add(k)
  }
  return g
}

// ---------- Hoja completa ----------
export type PiezaViva = { malla: THREE.Object3D; base: THREE.Vector3; grupo: Grupo; azar: number }

export function crearHoja(d: Diseno, m: Materiales) {
  const lado = d.bisagras === 'A la derecha' ? -1 : 1 // lado del tirador
  const hoja = new THREE.Group()
  const vivas: PiezaViva[] = piezas(d.modelo).map((p, i) => {
    const malla = new THREE.Mesh(p.geo, maderaDe(m, d.acabado, p.mat))
    malla.position.set(p.x, p.y, p.z)
    malla.castShadow = malla.receiveShadow = true
    hoja.add(malla)
    return { malla, base: malla.position.clone(), grupo: p.grupo, azar: Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 }
  })
  for (const h of [herrajes(d, m, lado), bisagras(d, m, lado)]) {
    hoja.add(h)
    vivas.push({ malla: h, base: h.position.clone(), grupo: 'herraje', azar: 0.5 })
  }
  return { hoja, vivas, lado }
}

/** Cerco y tapetas alrededor del hueco. */
export function crearCerco(d: Diseno, m: Materiales) {
  const g = new THREE.Group()
  const mat = maderaDe(m, d.acabado, 'cerco')
  const T = 0.085
  const hol = 0.006
  const perf = (w: number, h: number, v: Veta, s: number) =>
    perfil(w, h, [[0, -0.09], [0, 0.012], [0.004, 0.018], [0.018, 0.02], [0.022, 0.026], [0.03, 0.028]], v, s)
  const pon = (geo: THREE.BufferGeometry, x: number, y: number, z = 0) => {
    const k = new THREE.Mesh(geo, mat)
    k.position.set(x, y, z)
    k.castShadow = k.receiveShadow = true
    g.add(k)
  }
  for (const l of [-1, 1]) pon(perf(T, ALTO + hol + T, 'v', 60 + l), l * (ANCHO / 2 + hol + T / 2), (hol + T) / 2)
  pon(perf(ANCHO + 2 * hol, T, 'h', 63), 0, ALTO / 2 + hol + T / 2)
  return g
}

export function soltar(o: THREE.Object3D) {
  o.traverse((k) => k instanceof THREE.Mesh && (k.geometry as THREE.BufferGeometry).dispose())
  o.removeFromParent()
}
