import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Diseno, Herraje } from '../pedido/tipos'
import { abarata, type Sitio } from './luz'
import { madera, type Madera } from './materiales'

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

/** Añade la luz de rincón y la veta (en metros, a lo largo de la pieza). */
function acaba(g: G, tumbada: boolean, n: number, ao?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number) {
  const q = g.index ? g.toNonIndexed() : g
  q.clearGroups()
  const p = q.attributes.position
  const nn = q.attributes.normal
  const u = new Float32Array(p.count * 2)
  const a = new Float32Array(p.count)
  const azar = Math.sin(n * 78.233 + 1.7) * 43758.5453
  const tono = new Float32Array(p.count).fill(azar - Math.floor(azar))
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    u[i * 2] = (tumbada ? y : x + z) + n * 0.37
    u[i * 2 + 1] = (tumbada ? x + z : y) + n * 0.61
    a[i] = ao ? ao(x, y, z, nn.getX(i), nn.getY(i), nn.getZ(i)) : 1
  }
  q.setAttribute('uv', new THREE.BufferAttribute(u, 2))
  if (!q.attributes.aAo) q.setAttribute('aAo', new THREE.BufferAttribute(a, 1))
  q.setAttribute('aPieza', new THREE.BufferAttribute(tono, 1))
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'aAo', 'aPieza'].includes(k)) q.deleteAttribute(k)
  return q
}

/** Anillos rectangulares por las dos caras: [cuánto entra, altura sobre la cara, luz]. */
function perfil(w: number, h: number, an: [number, number, number][], tapa = true) {
  const v: number[] = []
  const l: number[] = []
  const e = (d: number) => [[d - w / 2, d - h / 2], [w / 2 - d, d - h / 2], [w / 2 - d, h / 2 - d], [d - w / 2, h / 2 - d]]
  for (const s of [1, -1]) {
    const tri = (a: number[], b: number[], c: number[]) => {
      for (const q of s > 0 ? [a, b, c] : [a, c, b]) {
        v.push(q[0], q[1], q[2])
        l.push(q[3])
      }
    }
    const aro = ([d, z, o]: [number, number, number]) => e(d).map((q) => [q[0], q[1], (C + z) * s, o])
    for (let i = 0; i < an.length - 1; i++) {
      const a = aro(an[i])
      const b = aro(an[i + 1])
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4
        tri(a[k], a[j], b[j])
        tri(a[k], b[j], b[k])
      }
    }
    if (tapa) {
      const t = aro(an[an.length - 1])
      tri(t[0], t[1], t[2])
      tri(t[0], t[2], t[3])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.setAttribute('aAo', new THREE.Float32BufferAttribute(l, 1))
  g.computeVertexNormals()
  return g
}
const CUARTERON: [number, number, number][] = [[-0.003, -0.013, 0.25], [0.004, -0.013, 0.4], [0.007, -0.011, 0.75], [0.026, 0.0005, 0.95], [0.028, 0.0035, 1], [0.031, 0.004, 1]]
const MOLDURA: [number, number, number][] = [[-0.004, 0, 0.6], [0, 0.007, 0.95], [0.006, 0.011, 1], [0.014, 0.011, 1], [0.02, 0.006, 0.85], [0.028, -0.002, 0.65], [0.036, -0.011, 0.42], [0.046, -0.012, 0.7], [0.078, -0.004, 1], [0.082, -0.002, 1]]
const LISTON: [number, number, number][] = [[0, 0, 0.6], [0.003, 0.007, 0.95], [0.009, 0.0095, 1], [0.017, 0.0065, 0.95], [0.022, 0.0035, 0.85], [0.026, 0, 0.55]]

function piezas(d: Diseno) {
  const w = d.ancho / 1000
  const h = d.alto / 1000
  const sal: Record<Papel, G[]> = { marco: [], panel: [], metal: [] }
  let n = 0
  const caja = (papel: 'marco' | 'panel', x0: number, x1: number, y0: number, y1: number, g = GRUESO, r = 0.0025, z = 0, luz = 1) => {
    const a = x1 - x0
    const b = y1 - y0
    const q = acaba(canteada(a, b, g, 2, Math.min(r, g / 2.1, a / 2.1, b / 2.1)), a > b, n++, (_x, _y, _z, _nx, _ny, nz) => luz * (0.45 + 0.55 * Math.min(1, Math.abs(nz) * 1.05)))
    sal[papel].push(q.translate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2, z))
  }
  const aro = (papel: 'marco' | 'panel', p: [number, number, number][], x0: number, x1: number, y0: number, y1: number, tapa = true) =>
    sal[papel].push(acaba(perfil(x1 - x0, y1 - y0, p, tapa), x1 - x0 > y1 - y0, n++).translate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2, 0))
  const metal = (g: G, x: number, y: number, z: number) => sal.metal.push(acaba(g, false, 0).translate(x, y, z))
  const m = d.modelo
  const filas = Math.max(1, Math.round(d.filas))

  if (m === 'castellana') {
    const mo = Math.min(0.118, w * 0.14), tr = 0.058, pe = 0.052, z0 = 0.105
    caja('marco', 0, mo, 0, h)
    caja('marco', w - mo, w, 0, h)
    caja('marco', mo, w - mo, 0, z0)
    const alto = (h - z0 - mo * 0.9 - tr * (filas - 1)) / filas
    for (let i = 0; i < filas; i++) {
      const y = z0 + i * (alto + tr)
      const nn = (filas - i) % 2 ? 3 : 2
      const an = (w - 2 * mo - pe * (nn - 1)) / nn
      for (let k = 0; k < nn; k++) {
        const x = mo + k * (an + pe)
        aro('panel', CUARTERON, x, x + an, y, y + alto)
        if (k) caja('marco', x - pe, x, y, y + alto)
      }
      caja('marco', mo, w - mo, y + alto, i === filas - 1 ? h : y + alto + tr)
    }
  } else if (m === 'blanca') {
    const mo = Math.min(0.115, w * 0.14), z0 = 0.17, tr = 0.09
    const f = [1.6, 0.42, 1.75, 0.62]
    const libre = h - z0 - mo - tr * 3
    caja('marco', 0, mo, 0, h)
    caja('marco', w - mo, w, 0, h)
    caja('marco', mo, w - mo, 0, z0)
    let y = z0
    f.forEach((k, i) => {
      const y1 = y + (libre * k) / 4.39
      aro('panel', MOLDURA, mo, w - mo, y, y1)
      caja('marco', mo, w - mo, y1, i === 3 ? h : y1 + tr)
      y = y1 + tr
    })
  } else if (m === 'lacadas') {
    const mo = Math.min(0.13, w * 0.16), s = 0.0034
    // Las líneas fresadas son juntas con un fondo rehundido
    caja('marco', 0.004, w - 0.004, 0.004, h - 0.004, GRUESO - 0.014, 0.001, 0, 0.12)
    caja('marco', 0, mo - s, 0, h, GRUESO, 0.0016)
    caja('marco', w - mo + s, w, 0, h, GRUESO, 0.0016)
    for (let i = 0; i < filas; i++) caja('panel', mo + s, w - mo - s, (h * i) / filas + (i ? s : 0), (h * (i + 1)) / filas - (i < filas - 1 ? s : 0), GRUESO, 0.0016)
  } else if (m === 'seguridad') {
    caja('panel', 0.0035, w - 0.0035, 0.0035, h - 0.0035, GRUESO, 0.001)
    caja('marco', 0, 0.0035, 0, h, GRUESO - 0.004, 0.001)
    caja('marco', w - 0.0035, w, 0, h, GRUESO - 0.004, 0.001)
    caja('marco', 0.0035, w - 0.0035, h - 0.0035, h, GRUESO - 0.004, 0.001)
    caja('marco', 0.0035, w - 0.0035, 0, 0.0035, GRUESO - 0.004, 0.001)
  } else {
    // Entrada: liston alrededor, parejas de cuarterones y un zócalo
    const mo = Math.min(0.1, w * 0.115)
    const zo = h * 0.165
    caja('marco', 0, w, 0, h, GRUESO - 0.012, 0.002)
    const marco4 = (x0: number, x1: number, y0: number, y1: number, g: number) => {
      caja('marco', x0, x0 + g, y0, y1)
      caja('marco', x1 - g, x1, y0, y1)
      caja('marco', x0 + g, x1 - g, y0, y0 + g)
      caja('marco', x0 + g, x1 - g, y1 - g, y1)
    }
    marco4(0, w, 0, h, mo)
    caja('marco', mo, w - mo, zo + mo * 0.6, zo + mo * 1.5)
    aro('panel', CUARTERON, mo, w - mo, mo, zo + mo * 0.6)
    const [x0, x1, y0, y1] = [mo, w - mo, zo + mo * 1.5, h - mo]
    aro('panel', LISTON, x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, false)
    const pe = 0.062, rem = 0.036
    const [a, b] = [x0 + rem, x1 - rem]
    marco4(x0, x1, y0, y1, rem)
    const cab = (y1 - y0) * 0.15
    aro('marco', CUARTERON, a, b, y1 - rem - cab, y1 - rem)
    caja('marco', a, b, y1 - rem - cab - pe, y1 - rem - cab)
    const top = y1 - rem - cab - pe
    const alto = (top - y0 - rem - pe * (filas - 1)) / filas
    for (let i = 0; i < filas; i++) {
      const y = y0 + rem + i * (alto + pe)
      const c = w / 2
      aro('marco', CUARTERON, a, c - pe / 2, y, y + alto)
      aro('marco', CUARTERON, c + pe / 2, b, y, y + alto)
      caja('marco', c - pe / 2, c + pe / 2, y, y + alto)
      if (i < filas - 1) caja('marco', a, b, y + alto, y + alto + pe)
    }
  }

  // Herrajes. `lado` es el canto de la cerradura
  const lado = d.mano === 'izquierda' ? 1 : -1
  const cx = lado * (w / 2 - 0.062)
  const cy = Math.min(1.04, h * 0.51)
  const eje = new THREE.Vector3(cx, cy + 0.045, 0)
  const giran: G[] = []
  const disco = (r: number, g: number) => new THREE.CylinderGeometry(r, r, g, 48).rotateX(Math.PI / 2)
  const torno = (p: [number, number][]) => new THREE.LatheGeometry([...p].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 48).rotateX(Math.PI / 2)
  for (const s of [1, -1]) {
    const z = s * C
    if (d.tirador === 'barra' && s > 0) {
      const l = Math.min(1.1, h * 0.5)
      const bx = lado * (w / 2 - 0.105)
      metal(new THREE.CapsuleGeometry(0.0145, l, 10, 28), bx, cy + 0.06, z + 0.068)
      for (const k of [-1, 1]) {
        metal(disco(0.0085, 0.06), bx, cy + 0.06 + k * l * 0.4, z + 0.034)
        metal(disco(0.017, 0.004), bx, cy + 0.06 + k * l * 0.4, z + 0.002)
      }
      metal(canteada(0.044, 0.074, 0.009, 4, 0.0044), cx + lado * 0.012, cy, z + 0.004)
      metal(disco(0.0085, 0.012), cx + lado * 0.012, cy, z + 0.006)
    } else if (d.tirador === 'pomo' && s > 0) {
      const px = m === 'entrada' ? 0 : cx
      metal(torno([[0, 0.066], [0.016, 0.0655], [0.029, 0.059], [0.034, 0.047], [0.03, 0.035], [0.016, 0.025], [0.013, 0.014], [0.019, 0.008], [0.042, 0.006], [0.046, 0.003], [0.046, 0]]).rotateX(Math.PI).rotateX(Math.PI), px, cy, z + (m === 'entrada' ? -0.001 : 0))
      metal(canteada(0.036, 0.09, 0.007, 4, 0.0034), cx + lado * 0.008, cy - (px === cx ? 0.1 : 0), z + 0.003)
      metal(disco(0.0085, 0.01), cx + lado * 0.008, cy - (px === cx ? 0.1 : 0) + 0.014, z + 0.006)
    } else {
      metal(disco(0.026, 0.008), cx, cy + 0.045, z + s * 0.004)
      metal(disco(0.026, 0.008), cx, cy - 0.045, z + s * 0.004)
      metal(disco(0.0085, 0.012), cx, cy - 0.045, z + s * 0.006)
      giran.push(
        acaba(disco(0.0105, 0.05), false, 0).translate(0, 0, z + s * 0.03),
        acaba(new THREE.CapsuleGeometry(0.0095, 0.112, 8, 24).rotateZ(Math.PI / 2), false, 0).translate(-lado * 0.05, 0, z + s * 0.055),
      )
    }
  }
  if (d.mirilla) {
    const y = Math.min(1.52, h * 0.74)
    metal(torno([[0, 0.003], [0.007, 0.003], [0.009, 0.007], [0.0135, 0.006], [0.015, 0]]), 0, y, C)
  }
  const nb = m === 'seguridad' ? 5 : h > 2.2 ? 4 : 3
  for (let i = 0; i < nb; i++) metal(new THREE.CylinderGeometry(0.0075, 0.0075, 0.1, 20), -lado * (w / 2 + 0.004), 0.2 + ((h - 0.4) * i) / (nb - 1), C + 0.004)

  const une = (g: G[]) => (g.length ? mergeGeometries(g)! : new THREE.BufferGeometry())
  return { marco: une(sal.marco), panel: une(sal.panel), metal: une(sal.metal), manilla: une(giran), eje, w, h, lado }
}

function marcoDePared(w: number, h: number) {
  const g: G[] = []
  const pon = (a: number, b: number, f: number, x: number, y: number, z: number) => g.push(acaba(canteada(a, b, f, 2, 0.003), a > b, g.length).translate(x, y, z))
  const t = 0.075
  for (const s of [-1, 1]) {
    pon(0.035, h + 0.006, 0.12, s * (w / 2 + 0.0215), (h + 0.006) / 2, -0.03)
    pon(t, h + t, 0.018, s * (w / 2 + 0.012 + t / 2), (h + t) / 2, 0.034)
  }
  pon(w + 0.078, 0.035, 0.12, 0, h + 0.0215, -0.03)
  pon(w + 0.024, t, 0.018, 0, h + 0.012 + t / 2 - 0.006, 0.034)
  return mergeGeometries(g)!
}

const METALES: Record<Herraje, [string, number, number]> = { laton: ['#e2b061', 1, 0.2], acero: ['#cdd2d4', 1, 0.26], negro: ['#1b1d1e', 0.6, 0.36] }

export function crearHoja(vetas: THREE.Texture, d: Diseno, sitio: Sitio | null = null): Hoja {
  const marco = madera(vetas, d.marco, sitio)
  const panel = madera(vetas, d.panel, sitio)
  const metal = new THREE.MeshStandardMaterial({ dithering: true })
  // Un brillo puntual sin tope deja manchas en el reflejo del suelo
  metal.onBeforeCompile = (s) => {
    if (sitio) abarata(s, sitio)
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(2.));\n#include <opaque_fragment>')
  }
  metal.customProgramCacheKey = () => `metal-${sitio?.suya}`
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
  const [a, b, c, man, cer] = [malla(marco.mat), malla(panel.mat), malla(metal), malla(metal), malla(marco.mat)]
  dentro.add(a, b, c, eje)
  eje.add(man)
  cer.visible = false
  raiz.add(cer)
  let mide = 0
  let lado = 1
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
      const forma = ya || (['modelo', 'ancho', 'alto', 'filas', 'mano', 'tirador', 'mirilla'] as const).some((k) => v[k] !== n[k])
      h.ahora = n
      tono += 0.41
      marco.cambia(n.marco, ya)
      panel.cambia(n.panel, ya)
      const [col, me, ru] = METALES[n.herraje]
      metal.color.set(col)
      metal.metalness = me
      metal.roughness = ru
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
    manilla: (x) => { eje.rotation.z = lado * 0.62 * x },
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
      for (const m of [marco.mat, panel.mat, metal]) m.dispose()
    },
  }
  h.pon(d, true)
  return h
}
