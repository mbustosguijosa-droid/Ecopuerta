import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { NombreAcabado } from './acabados'
import { cargarVeta, ease, entre, madera, suave } from './modelos'

/** Los cuatro pasos en una sola escena: se dibuja la puerta en su hueco, se mide, se monta pieza a pieza y se cuelga. */
export type Dibujo = 'castellana' | 'molduras' | 'fresada'
export type Banco = {
  /** 0..4: la parte entera es el paso y los decimales, por dónde va */
  progreso: (p: number, ya?: boolean) => void
  puerta: (d: Dibujo, ancho: number, alto: number) => void
  acabado: (n: NombreAcabado) => void
  abrir: (si: boolean) => void
  puntero: (x: number) => void
  ver: (si: boolean) => void
  parar: () => void
}

const G = 0.045
const muelle = (v: number, a: number, dt: number, k: number) => a + (v - a) * Math.exp(-k * dt)
type Trozo = { t: 'liso' | 'panel'; papel: 'montante' | 'travesano' | 'peinazo' | 'panel'; x0: number; x1: number; y0: number; y1: number }

function trazar(d: Dibujo, w: number, h: number): Trozo[] {
  const p: Trozo[] = []
  const m = d === 'castellana' ? 0.115 : 0.1
  const pon = (t: Trozo['t'], papel: Trozo['papel'], x0: number, x1: number, y0: number, y1: number) => p.push({ t, papel, x0, x1, y0, y1 })
  pon('liso', 'montante', 0, m, 0, h)
  pon('liso', 'montante', w - m, w, 0, h)
  if (d === 'fresada') {
    const n = 5
    for (let i = 0; i < n; i++) pon('liso', 'travesano', m + 0.003, w - m - 0.003, (h * i) / n + (i ? 0.003 : 0), (h * (i + 1)) / n - (i < n - 1 ? 0.003 : 0))
    return p
  }
  // Tramos de abajo arriba, en partes del alto que queda libre
  const filas = d === 'castellana' ? Array(Math.round(h / 0.27)).fill(1) : [1.6, 0.55, 1.75, 0.75]
  const tr = d === 'castellana' ? 0.062 : 0.075
  const libre = h - tr * (filas.length + 1) - 0.04
  const suma = filas.reduce((a: number, b: number) => a + b, 0)
  let y = tr + 0.04
  pon('liso', 'travesano', m, w - m, 0, y)
  filas.forEach((f: number, i: number) => {
    const y1 = y + (libre * f) / suma
    const n = d === 'castellana' ? (i % 2 ? 3 : 2) : 1
    const pe = 0.055
    const an = (w - 2 * m - pe * (n - 1)) / n
    for (let k = 0; k < n; k++) {
      const x = m + k * (an + pe)
      pon('panel', 'panel', x, x + an, y, y1)
      if (k) pon('liso', 'peinazo', x - pe, x, y, y1)
    }
    pon('liso', 'travesano', m, w - m, y1, i === filas.length - 1 ? h : y1 + tr)
    y = y1 + tr
  })
  return p
}

/** Tablero con el centro levantado y el borde en pendiente. */
function panel(w: number, h: number) {
  const c = G / 2
  const cara = (s: number) => [[0, 0.007], [0.004, c - 0.015], [0.024, c - 0.001], [0.03, c + 0.002]].map(([d, z]) => [d, z * s])
  const v: number[] = []
  const e = (d: number) => [[d - w / 2, d - h / 2], [w / 2 - d, d - h / 2], [w / 2 - d, h / 2 - d], [d - w / 2, h / 2 - d]]
  for (const s of [1, -1]) {
    const an = cara(s)
    const tri = (a: number[], b: number[], q: number[]) => v.push(...(s > 0 ? [...a, ...b, ...q] : [...a, ...q, ...b]))
    for (let i = 0; i < an.length - 1; i++) {
      const a = e(an[i][0]).map((q) => [...q, an[i][1]])
      const b = e(an[i + 1][0]).map((q) => [...q, an[i + 1][1]])
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4
        tri(a[k], a[j], b[j])
        tri(a[k], b[j], b[k])
      }
    }
    const t = e(an[3][0]).map((q) => [...q, an[3][1]])
    tri(t[0], t[1], t[2])
    tri(t[0], t[2], t[3])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
}

/** La veta sigue el largo de la pieza; las medidas van en metros. */
function veta(g: THREE.BufferGeometry, tumbada: boolean, n: number) {
  const p = g.attributes.position
  const u = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + p.getZ(i)
    const y = p.getY(i)
    u[i * 2] = (tumbada ? y : x) + n * 0.37
    u[i * 2 + 1] = (tumbada ? x : y) + n * 0.61
  }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2))
  return g
}

export async function crearBanco(lienzo: HTMLCanvasElement, alPintar: (p: number, cotas: [number, number][]) => void): Promise<Banco> {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' })
  const dpr = Math.min(devicePixelRatio, 2)
  r.setPixelRatio(dpr)
  r.toneMapping = THREE.NeutralToneMapping
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  const escena = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(r)
  escena.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture
  escena.environmentIntensity = 0.55
  pm.dispose()
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 40)
  const sol = new THREE.DirectionalLight('#fff0d8', 2.3)
  sol.position.set(-2.6, 4.6, 4.6)
  sol.target.position.set(0, 0.9, 0)
  sol.castShadow = true
  sol.shadow.mapSize.setScalar(innerWidth < 768 ? 1024 : 2048)
  Object.assign(sol.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.2, near: 1, far: 14 })
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.012
  sol.shadow.radius = 5
  escena.add(sol, sol.target)

  const vetas = await cargarVeta(Math.min(8, r.capabilities.getMaxAnisotropy()))
  const marco = madera(vetas, null, 'pino')
  const relleno = madera(vetas, null, 'sapelli')
  const tabla = madera(vetas, null, 'roble')
  const hierro = new THREE.MeshStandardMaterial({ color: '#f2bd55', metalness: 0.55, roughness: 0.34 })
  const mPared = new THREE.MeshStandardMaterial({ color: '#1f6076', roughness: 0.95 })
  const mBlanco = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.6 })

  // La habitación
  const muros = [0, 1, 2].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mPared))
  for (const q of muros) q.receiveShadow = true
  const zocalos = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(6, 0.13, 0.016), mBlanco))
  const suelo = new THREE.Mesh(veta(new THREE.PlaneGeometry(14, 12), true, 1), tabla.mat)
  suelo.rotation.x = -Math.PI / 2
  suelo.receiveShadow = true
  // Molduras de la pared, a los dos lados del hueco, y el interruptor
  const lados = [-1, 1].map((s) => {
    const g = new THREE.Group()
    for (let i = 0; i < 3; i++)
      for (const [y, al] of [[0.3, 0.62], [1.1, 1.75]]) {
        const cx = s * (0.27 + 0.4 + i * 0.98)
        for (const [x, yy, an, b] of [[cx, y, 0.82, 0.026], [cx, y + al, 0.82, 0.026], [cx - 0.4, y + al / 2, 0.026, al], [cx + 0.4, y + al / 2, 0.026, al]]) {
          const q = new THREE.Mesh(new RoundedBoxGeometry(an, b, 0.022, 2, 0.008), mPared)
          q.position.set(x, yy, 0.006)
          q.castShadow = q.receiveShadow = true
          g.add(q)
        }
      }
    escena.add(g)
    return g
  })
  const placa = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.075, 0.012, 3, 0.005), mBlanco)
  const tecla = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.044, 0.014, 2, 0.004), mBlanco)
  tecla.position.z = 0.006
  placa.add(tecla)
  placa.castShadow = true
  escena.add(placa)

  // La casa que hay detrás: a oscuras hasta que se cuelga la puerta
  const casa = new THREE.Group()
  const oscuros: { m: THREE.MeshStandardMaterial; c: THREE.Color }[] = []
  const deCasa = (c: string, x: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...x })
    oscuros.push({ m, c: new THREE.Color(c) })
    return m
  }
  const cosa = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const q = new THREE.Mesh(g, m)
    q.position.set(x, y, z)
    q.receiveShadow = true
    casa.add(q)
    return q
  }
  const FONDO = -2.1
  const mFondo = deCasa('#f0b44c'), mLienzo = deCasa('#f4efe2'), mAzul = deCasa('#1f6076'), mTeja = deCasa('#c8553a'), mHoja = deCasa('#2f6b46', { side: THREE.DoubleSide }), mMesa = deCasa('#8a5630'), mNegro = deCasa('#1a2a31')
  cosa(new THREE.PlaneGeometry(9, 6), mFondo, 0, 2, FONDO)
  cosa(new THREE.BoxGeometry(9, 0.14, 0.03), mLienzo, 0, 0.07, FONDO + 0.015)
  // Consola, cuadro y planta
  cosa(new RoundedBoxGeometry(0.92, 0.045, 0.3, 2, 0.01), mMesa, 0.24, 0.8, FONDO + 0.2)
  cosa(new THREE.BoxGeometry(0.84, 0.12, 0.26), mMesa, 0.24, 0.72, FONDO + 0.2)
  for (const x of [-0.16, 0.64]) for (const z of [0.09, 0.31]) cosa(new THREE.CylinderGeometry(0.018, 0.012, 0.68, 10), mMesa, x, 0.34, FONDO + z)
  cosa(new RoundedBoxGeometry(0.5, 0.64, 0.03, 2, 0.006), mNegro, 0.12, 1.52, FONDO + 0.02)
  cosa(new THREE.PlaneGeometry(0.46, 0.6), mLienzo, 0.12, 1.52, FONDO + 0.037)
  cosa(new THREE.PlaneGeometry(0.17, 0.36), mAzul, 0.08, 1.45, FONDO + 0.039)
  cosa(new THREE.CircleGeometry(0.075, 40), mTeja, 0.23, 1.68, FONDO + 0.04)
  cosa(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.075, 0.06], [0.07, 0.13], [0.035, 0.18], [0.045, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 32), mTeja, 0.44, 0.823, FONDO + 0.2)
  const hoja = new THREE.SphereGeometry(1, 14, 10).scale(0.035, 0.12, 0.007).translate(0, 0.12, 0)
  for (let i = 0; i < 11; i++) {
    const q = cosa(hoja, mHoja, 0.44, 1.0 + (i % 3) * 0.05, FONDO + 0.2)
    q.rotation.set(Math.sin(i * 2.4) * 0.6, i * 2.4, Math.cos(i * 1.7) * 0.85)
  }
  const alfombra = cosa(new THREE.CircleGeometry(0.75, 64), mAzul, 0, 0.004, -1.15)
  alfombra.rotation.x = -Math.PI / 2
  const aro = cosa(new THREE.RingGeometry(0.6, 0.64, 64), mLienzo, 0, 0.006, -1.15)
  aro.rotation.x = -Math.PI / 2
  // Lámpara de techo
  const mBombilla = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })
  cosa(new THREE.CylinderGeometry(0.004, 0.004, 2, 6), mNegro, -0.2, 3.05, -1.35)
  cosa(new THREE.SphereGeometry(0.105, 32, 20), mBombilla, -0.2, 1.97, -1.35)
  // Su luz va pintada en la pared: una luz de verdad, sin sombra, se colaría por las juntas de la puerta
  const halo = document.createElement('canvas')
  halo.width = halo.height = 256
  const hc = halo.getContext('2d')!
  const gr = hc.createRadialGradient(128, 128, 4, 128, 128, 128)
  gr.addColorStop(0, '#fff')
  gr.addColorStop(0.35, '#a8a8a8')
  gr.addColorStop(1, '#4a4a4a')
  hc.fillStyle = gr
  hc.fillRect(0, 0, 256, 256)
  const tHalo = new THREE.CanvasTexture(halo)
  tHalo.repeat.set(9 / 3.6, 6 / 3.6)
  tHalo.offset.set(0.5 - (4.5 - 0.28) / 3.6, 0.5 - (1 + 2.05) / 3.6)
  mFondo.emissiveMap = tHalo
  const canto = [0, 1, 2].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2), mBlanco))
  const tapa = [0, 1, 2].map(() => new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 1, 0.003), mBlanco))
  for (const q of tapa) q.castShadow = q.receiveShadow = true
  escena.add(...muros, ...zocalos, suelo, casa, ...canto, ...tapa)

  // Paso 1: el dibujo a tiza y el lápiz
  const tiza = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, transparent: true }), 420)
  tiza.frustumCulled = false
  const lapiz = new THREE.Group()
  const seis = (a: number, b: number, l: number, y: number, m: THREE.Material) => {
    const q = new THREE.Mesh(new THREE.CylinderGeometry(a, b, l, 6), m)
    q.position.y = y
    q.castShadow = true
    lapiz.add(q)
  }
  const mate = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, flatShading: true })
  seis(0.03, 0.03, 0.6, 0.41, mate('#ffc93c'))
  seis(0.03, 0.009, 0.085, 0.0675, mate('#ecc994'))
  seis(0.009, 0.001, 0.025, 0.0125, mate('#20262a'))
  seis(0.031, 0.031, 0.05, 0.735, mate('#d9dee0'))
  seis(0.029, 0.029, 0.05, 0.785, mate('#e2745c'))
  escena.add(tiza, lapiz)

  // Paso 2: dos metros, uno a lo ancho y otro a lo alto
  const regla = document.createElement('canvas')
  regla.width = 256
  regla.height = 64
  const c = regla.getContext('2d')!
  c.fillStyle = '#ffd23f'
  c.fillRect(0, 0, 256, 64)
  c.fillStyle = '#14232b'
  for (let i = 0; i < 10; i++) c.fillRect(i * 25.6, 0, i ? 3 : 7, i === 5 ? 38 : i ? 24 : 64)
  const metros = [0, 1].map((k) => {
    const g = new THREE.Group()
    const t = new THREE.CanvasTexture(regla)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    const cinta = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.045).translate(0.5, 0, 0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }))
    const caja = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.15, 0.07, 3, 0.03), mate('#14232b'))
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.076, 28).rotateX(Math.PI / 2), mate('#ffc93c'))
    caja.add(disco)
    for (const q of [cinta, caja]) q.castShadow = true
    g.add(cinta, caja)
    g.rotation.z = k ? Math.PI / 2 : 0
    escena.add(g)
    return { g, cinta, caja, t }
  })

  // Pasos 3 y 4: la puerta
  const eje = new THREE.Group()
  escena.add(eje)
  type Pieza = { q: THREE.Mesh; en: THREE.Vector3; de: THREE.Vector3; giro: THREE.Vector3; a: number; b: number }
  let piezas: Pieza[] = []
  let trazos: [number, number, number, number][] = [] // x, y, largo, ¿vertical?
  const herrajes = new THREE.Group()
  eje.add(herrajes)

  let manilla: THREE.Mesh | null = null
  let dib: Dibujo = 'castellana'
  let W = 0.82, H = 2.03, w = W, h = H, hechaW = 0, hechaH = 0
  let fin: NombreAcabado = 'nogal'
  let P = 0, p = 0, X = 0, x = 0, ab = 0, abV = 0, abierta = false
  let an = 1, al = 1, cuadro = 0, antes = 0, visto = false, vivo = true
  let tinte = 1

  const construye = () => {
    hechaW = w
    hechaH = h
    for (const q of piezas) {
      eje.remove(q.q)
      q.q.geometry.dispose()
    }
    const ts = trazar(dib, w, h)
    let s = 5
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (let i = 0; i < 6; i++) azar()
    piezas = ts.map((t, i) => {
      const a = t.x1 - t.x0
      const b = t.y1 - t.y0
      const g = t.t === 'panel' ? panel(a + 0.006, b + 0.006) : new RoundedBoxGeometry(a, b, G, 2, 0.003)
      const q = new THREE.Mesh(veta(g, t.papel === 'travesano' || (t.t === 'panel' && a > b), i), (t.t === 'panel' ? relleno : marco).mat)
      q.castShadow = q.receiveShadow = true
      eje.add(q)
      const en = new THREE.Vector3((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, 0)
      const cx = en.x - w / 2
      const alto = en.y / h
      const [de, m0] = t.papel === 'montante' ? [new THREE.Vector3(Math.sign(cx) * 0.55, 0, 0.1), 0.5]
        : t.papel === 'travesano' ? [new THREE.Vector3(0, 0, 0.75 + azar() * 0.1), alto * 0.2]
        : t.papel === 'peinazo' ? [new THREE.Vector3(azar() * 0.2, 0.1, 1), 0.12 + alto * 0.2]
        : [new THREE.Vector3(cx * 1.5 + azar() * 0.1, azar() * 0.12, 1.2 + azar() * 0.2), 0.2 + alto * 0.2]
      return { q, en, de, giro: new THREE.Vector3(azar() * 0.5, azar() * 0.6, azar() * 0.3), a: m0, b: m0 + 0.34 }
    })
    // El contorno se dibuja primero; luego, cada pieza
    trazos = [[0, 0, h, 1], [0, h, w, 0], [w, 0, h, 1]]
    for (const t of ts) if (t.t === 'panel' || dib === 'fresada') trazos.push([t.x0, t.y0, t.x1 - t.x0, 0], [t.x1, t.y0, t.y1 - t.y0, 1], [t.x0, t.y1, t.x1 - t.x0, 0], [t.x0, t.y0, t.y1 - t.y0, 1])

    for (const s of [-1, 1]) {
      const m = muros[s < 0 ? 0 : 1]
      m.scale.set(6, 6, 1)
      m.position.set(s * (w / 2 + 3), 3, 0)
      lados[s < 0 ? 0 : 1].position.x = (s * w) / 2
      zocalos[s < 0 ? 0 : 1].position.set(s * (w / 2 + 3), 0.065, 0.008)
    }
    placa.position.set(w / 2 + 0.17, 1.06, 0.006)
    muros[2].scale.set(w + 0.1, 4, 1)
    muros[2].position.set(0, h + 2, -0.0004)
    canto[0].position.set(-w / 2 - 0.5, h / 2, -0.102)
    canto[1].position.set(w / 2 + 0.5, h / 2, -0.102)
    canto[2].position.set(0, h + 0.5, -0.102)
    canto[0].scale.y = canto[1].scale.y = h
    canto[2].scale.x = 3
    herrajes.clear()
    const pon = (g: THREE.BufferGeometry, x: number, y: number, z: number) => {
      const q = new THREE.Mesh(g, hierro)
      q.position.set(x, y, z)
      q.castShadow = true
      herrajes.add(q)
      return q
    }
    for (const y of [0.22, h / 2, h - 0.22]) pon(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 16), 0, y, G / 2 + 0.007)
    pon(new RoundedBoxGeometry(0.045, 0.2, 0.008, 2, 0.003), w - 0.055, 1.0, G / 2 + 0.004)
    pon(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 16).rotateX(Math.PI / 2), w - 0.055, 1.04, G / 2 + 0.03)
    manilla = pon(new RoundedBoxGeometry(0.15, 0.024, 0.016, 4, 0.008).translate(-0.06, 0, 0), w - 0.055, 1.04, G / 2 + 0.056)
  }

  const M = new THREE.Matrix4()
  const Q = new THREE.Quaternion()
  const Z = new THREE.Vector3(0, 0, 1)
  const noche = new THREE.Color('#0f3140')
  const encendida = new THREE.Color('#fff3cf')
  const v = new THREE.Vector3()
  const pinta = (dt: number) => {
    w = muelle(w, W, dt, 12)
    h = muelle(h, H, dt, 12)
    if (Math.abs(w - W) + Math.abs(h - H) < 0.0006) { w = W; h = H }
    if (w !== hechaW || h !== hechaH) construye()
    const d1 = entre(p, 0, 0.62) // se dibuja
    const d2 = suave(entre(p, 1, 1.45)) * (1 - suave(entre(p, 1.93, 2.08))) // se mide
    const d3 = entre(p, 1.98, 2.62) // se monta
    const d4 = suave(entre(p, 3, 3.38)) // se cuelga

    const tot = trazos.length
    const cabeza = 0.12 + d1 * (tot - 0.12)
    for (let i = 0; i < 420; i++) {
      const t = trazos[i]
      const k = t ? entre(cabeza, i, i + 1) : 0
      if (!t || !k) { tiza.setMatrixAt(i, M.makeScale(0, 0, 0)); continue }
      M.compose(v.set(t[0] - w / 2, t[1], 0.012), Q.setFromAxisAngle(Z, t[3] ? Math.PI / 2 : 0), new THREE.Vector3(t[2] * k, i < 3 ? 0.013 : 0.008, 1))
      tiza.setMatrixAt(i, M)
    }
    tiza.instanceMatrix.needsUpdate = true
    ;(tiza.material as THREE.MeshBasicMaterial).opacity = 1 - suave(entre(p, 2.1, 2.4))
    tiza.visible = p < 2.4
    const ult = trazos[Math.min(tot - 1, Math.floor(cabeza))]
    const kk = Math.min(1, cabeza - Math.min(tot - 1, Math.floor(cabeza)))
    const fuera = suave(entre(p, 0.66, 0.95))
    lapiz.visible = fuera < 1
    lapiz.position.set(ult[0] - w / 2 + (ult[3] ? 0 : ult[2] * kk) + fuera * 1.6, ult[1] + (ult[3] ? ult[2] * kk : 0) + fuera * 0.4, 0.02 + fuera * 0.5)
    lapiz.rotation.set(0.62, 0, -0.62 + Math.sin(p * 90) * 0.05)

    metros.forEach(({ g, cinta, caja, t }, k) => {
      const largo = Math.max(0.001, (k ? h : w) * suave(entre(d2, k * 0.25, 0.75 + k * 0.25)))
      g.visible = d2 > 0.01
      g.position.set(k ? -w / 2 - 0.12 : -w / 2, k ? 0 : h + 0.12, 0.05)
      cinta.scale.x = largo
      t.repeat.x = largo * 10
      caja.position.set(largo + 0.07, k ? 0 : 0.03, 0.01)
    })

    // La puerta se monta delante de la pared y luego entra en su sitio
    eje.visible = p > 1.98
    const lado = 1 - d4
    const giro = -0.42 * lado + x * 0.12 * lado
    abV += (((abierta ? 1 : d4 === 1 ? 0.16 : 0) - ab) * 40 - abV * 8) * dt
    ab = Math.max(0, ab + abV * dt)
    const a = giro - ab * 1.32 * entre(p, 3.3, 3.42)
    eje.position.set(-w / 2 + (w / 2) * (1 - Math.cos(giro)) * lado, 0.008 + 0.1 * lado, -0.022 + 0.75 * lado + (w / 2) * Math.sin(giro) * lado)
    eje.rotation.y = -a
    for (const z of piezas) {
      const k = 1 - ease(entre(d3, z.a, z.b))
      z.q.visible = d3 > z.a - 0.02
      z.q.position.copy(z.en).addScaledVector(z.de, k)
      z.q.rotation.set(z.giro.x * k, z.giro.y * k, z.giro.z * k)
    }
    herrajes.visible = d4 > 0.3
    // La manilla baja mientras la hoja se mueve
    if (manilla) manilla.rotation.z = 0.6 * Math.min(1, Math.abs(abV) * 0.7)
    herrajes.position.z = 0.4 * (1 - suave(entre(d4, 0.3, 1)))
    tinte = Math.min(1, tinte + dt / 0.9)
    const mano = tinte < 1 ? suave(tinte) : suave(entre(p, 2.6, 2.86))
    marco.u.uPaso.value = relleno.u.uPaso.value = mano
    const t4 = suave(entre(p, 3.15, 3.5))
    const tw = 0.075
    tapa.forEach((q) => (q.visible = t4 > 0.01))
    tapa[0].scale.set(tw, (h + 0.01) * t4 || 0.001, 0.02); tapa[0].position.set(-w / 2 - tw / 2, ((h + 0.01) * t4) / 2, 0.012)
    tapa[1].scale.copy(tapa[0].scale); tapa[1].position.set(w / 2 + tw / 2, tapa[0].position.y, 0.012)
    tapa[2].scale.set((w + tw * 2) * t4 || 0.001, tw, 0.022); tapa[2].position.set(0, h + tw / 2, 0.012)

    // Al colgarla se enciende la casa
    const luz = suave(entre(p, 3.28, 3.44))
    for (const { m, c } of oscuros) {
      m.color.copy(c).lerp(noche, 0.985 * (1 - luz))
      m.emissive.copy(c)
      m.emissiveIntensity = (m === mFondo ? 0.62 : 0.22) * luz
    }
    mBombilla.color.copy(noche).lerp(encendida, luz)
    tecla.rotation.x = luz > 0.5 ? 0.16 : -0.16
    const asp = an / al
    const cerca = suave(entre(p, 0.95, 1.3)) * (1 - suave(entre(p, 1.95, 2.3)))
    const D = Math.max(5.55 * Math.max(1, h / 2.03), 4.4 / asp) + 0.35 * cerca + 0.5 * suave(entre(p, 1.95, 2.2)) * (1 - d4)
    cam.position.set(x * 0.35 + 0.25 * suave(entre(p, 3.2, 3.6)), 1.32, D)
    cam.lookAt(0, 1.13, 0)
    r.render(escena, cam)
    const cota = (a: number, b: number): [number, number] => {
      v.set(a, b, 0.06).project(cam)
      return [((v.x + 1) / 2) * an, ((1 - v.y) / 2) * al]
    }
    alPintar(p, [cota(0, h + 0.12), cota(-w / 2 - 0.12, h * 0.56)])
  }

  const bucle = (ms: number) => {
    cuadro = 0
    const dt = Math.min(0.034, Math.max(0, ms - antes) / 1000 || 0.016)
    antes = ms
    p = muelle(p, P, dt, 7)
    if (Math.abs(p - P) < 0.0006) p = P
    x = muelle(x, X, dt, 4)
    pinta(dt)
    const meta = abierta ? 1 : p >= 3.38 ? 0.16 : 0
    if (Math.abs(p - P) + Math.abs(x - X) + Math.abs(w - W) + Math.abs(h - H) + Math.abs(ab - meta) + Math.abs(abV) > 0.003 || tinte < 1) pide()
  }
  const pide = () => {
    if (vivo && visto && !cuadro) cuadro = requestAnimationFrame(bucle)
  }
  const medir = () => {
    an = lienzo.clientWidth || 1
    al = lienzo.clientHeight || 1
    r.setSize(an, al, false)
    cam.aspect = an / al
    cam.updateProjectionMatrix()
    pinta(0.0001)
    pide()
  }
  marco.pon(0, 'crudo')
  relleno.pon(0, 'crudo')
  marco.pon(1, fin)
  relleno.pon(1, fin)
  construye()
  const ro = new ResizeObserver(medir)
  ro.observe(lienzo)
  medir()
  return {
    progreso(a, ya) {
      P = a
      if (ya) p = a
      if (a < 3.2) abierta = false
      pide()
    },
    puerta(d, a, b) {
      if (d !== dib) { dib = d; hechaW = 0 }
      W = a
      H = b
      pide()
    },
    acabado(n) {
      if (n === fin) return
      // La mano nueva baja sobre la anterior; al volver atrás, la madera sigue en crudo
      const desde = p > 2.86 ? fin : 'crudo'
      fin = n
      for (const m of [marco, relleno]) {
        m.pon(0, desde)
        m.pon(1, n)
      }
      if (p > 2.6) {
        tinte = 0
        setTimeout(() => { for (const m of [marco, relleno]) m.pon(0, 'crudo') }, 1100)
      }
      pide()
    },
    abrir(si) { abierta = si; pide() },
    puntero(a) { X = a; pide() },
    ver(si) { visto = si; pide() },
    parar() {
      vivo = false
      cancelAnimationFrame(cuadro)
      ro.disconnect()
      escena.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
      r.dispose()
    },
  }
}
