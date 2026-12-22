import * as THREE from 'three'
import type { Diseno } from '../pedido/tipos'
import type { Lugar, Mundo, Vista } from './api'
import { DENTRO, FUERA, SALAS } from './colores'
import { crearFachada, halo } from './fachada'
import { COMO_LA_FOTO } from './fila'
import { crearHoja, type Hoja } from './hoja'
import { cargarVeta } from './materiales'
import { crearSala, sitio } from './sala'

const entre = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))
const suave = (x: number) => x * x * (3 - 2 * x)
const masSuave = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
const mezcla = THREE.MathUtils.lerp
const damp = THREE.MathUtils.damp

/** Un número que persigue a otro con peso, como una puerta que cierra sola. */
class Muelle {
  v = 0
  constructor(public x = 0, public meta = x, private k = 60, private c = 13) {}
  paso(dt: number) {
    this.v += ((this.meta - this.x) * this.k - this.v * this.c) * dt
    this.x += this.v * dt
    if (Math.abs(this.v) < 0.0005 && Math.abs(this.meta - this.x) < 0.0003) {
      this.x = this.meta
      this.v = 0
      return false
    }
    return true
  }
  ya(x: number) {
    this.x = this.meta = x
    this.v = 0
  }
}

export type Aviso = {
  /** g: por dónde va la fila; caja: la puerta de la portada en píxeles; llegada: 0 fuera, 1 en la galería */
  g: number
  llegada: number
  lugar: Lugar
  caja: [number, number, number, number]
}

export const ORDEN = ['entrada', 'seguridad', 'lacadas', 'blanca', 'castellana'] as const
const TIEMPO = 4.6 // segundos en cruzar
const PORTADA: Diseno = { ...COMO_LA_FOTO.castellana, ancho: 1040, alto: 2260, filas: 9 }

/** Un estudio de luces para los reflejos: paneles grandes y un ambiente frío. */
function ambiente(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  const caja = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: '#55676d', side: THREE.BackSide }))
  s.add(caja)
  const panel = (w: number, h: number, x: number, y: number, z: number, c: string, k: number) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    q.position.set(x, y, z)
    q.lookAt(0, 0, 0)
    s.add(q)
  }
  panel(4.5, 2, -2.5, 3.2, 1.5, '#fff1dc', 7)
  panel(1.3, 5, -5.2, 0.4, 2.2, '#ffe6c4', 5)
  panel(1.1, 5, 5.2, 0.6, 1.2, '#dff1ff', 3.4)
  // Detrás, el melocotón de las hornacinas: perfila los cantos
  panel(6, 1, 0, 2, -5.5, '#ffc19a', 1.8)
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: '#5e4a38' }))
  suelo.rotation.x = -Math.PI / 2
  suelo.position.y = -3.4
  s.add(suelo)
  const pm = new THREE.PMREMGenerator(r)
  const t = pm.fromScene(s, 0.02).texture
  pm.dispose()
  s.traverse((q) => {
    if (!(q instanceof THREE.Mesh)) return
    q.geometry.dispose()
    q.material.dispose()
  })
  return t
}

export async function crearMundo(lienzo: HTMLCanvasElement, alPintar: (a: Aviso) => void, quieto: boolean): Promise<Mundo & { enPunto: (x: number) => void }> {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' })
  r.toneMapping = THREE.AgXToneMapping
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  const aniso = Math.min(8, r.capabilities.getMaxAnisotropy())
  const vetas = await cargarVeta(aniso)
  const movil = matchMedia('(pointer:coarse)').matches
  const escena = new THREE.Scene()
  const cielo = new THREE.Color('#0c1a20')
  const niebla = new THREE.Fog(SALAS[0][0], 9, 24)
  escena.background = cielo.clone()
  escena.fog = niebla
  escena.environment = ambiente(r)
  const cam = new THREE.PerspectiveCamera(30, 1, 0.08, 70)

  // Fuera
  const casa = crearFachada(vetas, PORTADA.ancho / 1000, PORTADA.alto / 1000, FUERA)
  escena.add(casa.g)
  const puerta = crearHoja(vetas, PORTADA)
  puerta.cerco(true)
  puerta.raiz.position.y = 0.002
  escena.add(puerta.raiz)

  // Dentro
  const N = ORDEN.length
  const sala = crearSala(vetas, aniso, N, SALAS, DENTRO.luz, DENTRO.calida)
  escena.add(sala.g)
  const hojas: Hoja[] = ORDEN.map((m) => {
    const h = crearHoja(vetas, COMO_LA_FOTO[m])
    escena.add(h.raiz)
    return h
  })
  /** `vaiven`: lo que se balancea cada hoja con la fila; `atento`: cuánto le hace caso al cursor */
  const poses = hojas.map(() => ({ vaiven: new Muelle(0, 0, 95, 9.5), atento: new Muelle(0, 0, 70, 13) }))

  // La luz de casa que se escapa por la rendija
  const escapa = new THREE.SpotLight('#ffd49a', 0, 11, 0.5, 0.9, 1.1)
  escapa.position.set(-0.55, 2.35, -3.9)
  escapa.target.position.set(0.12, 0.1, 1.2)
  escapa.castShadow = true
  escapa.shadow.mapSize.setScalar(1024)
  escapa.shadow.camera.near = 0.8
  escapa.shadow.bias = -0.0004
  escapa.shadow.normalBias = 0.01
  escapa.shadow.radius = 4
  escena.add(escapa, escapa.target)

  // El foco de la galería sigue a la puerta que está delante
  const foco = new THREE.SpotLight(DENTRO.luz, 0, 16, 0.42, 0.85, 1.2)
  foco.castShadow = true
  foco.shadow.mapSize.setScalar(movil ? 1024 : 2048)
  foco.shadow.camera.near = 1
  foco.shadow.camera.far = 11
  foco.shadow.bias = -0.0003
  foco.shadow.normalBias = 0.014
  foco.shadow.radius = 6
  escena.add(foco, foco.target)
  const cenital = new THREE.HemisphereLight(FUERA.relleno, FUERA.calle, 0)
  const RELLENO = [FUERA.relleno, '#f4f7f6', FUERA.calle, '#8d7458'].map((q) => new THREE.Color(q))
  escena.add(cenital)

  // Motas de polvo en la luz
  const NP = 140
  const motas = new Float32Array(NP * 3)
  for (let i = 0; i < NP; i++) motas.set([Math.random() * 5 - 2, Math.random() * 2.7, Math.random() * 5 - 3], i * 3)
  const polvo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motas, 3)),
    new THREE.PointsMaterial({ size: 0.016, map: halo([[0, 'rgba(255,240,215,1)'], [1, 'rgba(255,240,215,0)']], 32, 32), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  polvo.frustumCulled = false
  escena.add(polvo)

  // Reflejo del suelo
  const espejo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam2 = new THREE.PerspectiveCamera()
  sala.uRef.value = espejo.texture

  // Las sombras solo se vuelven a calcular cuando algo que las hace se ha movido de forma visible
  for (const l of [casa.frente, escapa, foco]) l.shadow.autoUpdate = false
  let firmaFuera = NaN, firmaDentro = NaN
  function sombrea(ya = false) {
    const fuera = Math.round(puerta.angulo() * (lugar === 'fuera' ? 90 : 700)) + (casa.g.visible ? 0.5 : 0)
    let dentro = foco.position.x * 3.1 + foco.position.z * 7.7
    hojas.forEach((h, i) => {
      const { position: p, rotation: q } = h.raiz
      if (h.raiz.visible) dentro += (i + 1.3) * (p.x + p.z * 1.7 + q.y * 2.3 + h.angulo() * 3.7 + h.version() * 11 + 1)
    })
    dentro = Math.round(dentro * 700)
    if (ya || fuera !== firmaFuera) casa.frente.shadow.needsUpdate = true
    if (ya || dentro !== firmaDentro) foco.shadow.needsUpdate = true
    if (ya || ((fuera !== firmaFuera || dentro !== firmaDentro) && escapa.intensity > 0)) escapa.shadow.needsUpdate = true
    firmaFuera = fuera
    firmaDentro = dentro
  }

  // Estado
  let lugar: Lugar = 'fuera'
  let t = 0 // 0 fuera, 1 en la galería
  let llega: (() => void) | null = null
  let W = 1, H = 1, estrecho = false
  let encima = false
  let bajo = -1 // la puerta de la fila que está bajo el cursor
  const tocado = { x: 9, y: 9 }
  const raton = { x: 0, y: 0, mx: 0, my: 0 }
  const rendija = new Muelle(0, 0.09, 26, 5.5)
  const manivela = new Muelle(0, 0, 190, 19)
  const g = new Muelle(0, 0, 46, 13.5)
  let libre = false
  let cogida = false
  let desde = 0 // dónde estaba la fila al cogerla
  let elegida = -1
  const cfg = new Muelle(0, 0, 30, 10.5)
  const giro = new Muelle(0, 0, 60, 11)
  const abre = new Muelle(0, 0, 42, 8)
  const cerca = new Muelle(0, 0, 34, 11)
  let vista: Vista = 'entera'
  const marco = { x0: 0, y0: 0, x1: 1, y1: 1, cx: 0.5, cy: 0.5, h: 1, w: 1 }
  const quiere = { ...marco }
  let vivo = true, visto = true, cuadro = 0, antes = 0, reloj = 0
  let lento = 0
  let dpr = Math.min(devicePixelRatio, movil ? 1.75 : 2)

  const v = new THREE.Vector3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const mira = new THREE.Vector3()
  const TAN = Math.tan((15 * Math.PI) / 180)

  /** Cámara de la portada, de la galería y del configurador. Todas miran casi de frente. */
  const camFuera = (o: THREE.Vector3) => o.set(estrecho ? 0 : -0.34, estrecho ? 1.3 : 1.36, estrecho ? Math.max(6.4, 0.86 / (TAN * (W / H))) : 6.15)
  const lejos = () => (estrecho ? 7.8 : 5.35)
  const camSala = (x: number, o: THREE.Vector3) => sitio(x, o).add(v.set(estrecho ? 0 : -0.66, 1.3, lejos()))

  function coloca(dt: number) {
    const inerte = quieto ? 0 : 1
    raton.x = damp(raton.x, raton.mx, 3.2, dt)
    raton.y = damp(raton.y, raton.my, 3.2, dt)

    // La puerta de la portada: respira entreabierta y, al pulsarla, baja la manilla y cede
    const T = t * TIEMPO
    const abierta = lugar === 'fuera' ? 0 : masSuave(entre(T, 0.44, 2.5) ** 0.88)
    rendija.meta = encima ? 0.24 : 0.085 + Math.sin(reloj * 1.1) * 0.018 * inerte
    rendija.paso(dt)
    manivela.meta = lugar === 'fuera' ? (encima ? 0.75 : 0) : T < 0.8 ? 1 : 0
    manivela.paso(dt)
    puerta.manilla(manivela.x)
    // El resbalón salta, la hoja vence su peso, corre y se frena contra el tope
    const salta = T > 0.26 ? Math.sin((T - 0.26) * 15) * Math.exp((0.26 - T) * 6.5) * 0.022 : 0
    const frena = Math.sin(Math.max(0, T - 2.2) * 4.6) * Math.exp(-Math.max(0, T - 2.2) * 2.4) * 0.07 * entre(T, 2.2, 2.6)
    const hueco = mezcla(Math.max(0, rendija.x), 1.84, abierta) + salta + frena
    puerta.abre(-hueco)

    // Cruzar: un solo movimiento, que arranca despacio y se posa al otro lado
    const k = masSuave(entre(T, 0.55, TIEMPO))
    camFuera(a)
    camSala(g.x, b)
    const pos = cam.position
    const kx = suave(entre(k, 0, 0.5))
    // Un paso corto hacia atrás para dejar sitio, como ante cualquier puerta
    pos.z = mezcla(a.z, b.z, k) + (lugar === 'fuera' ? 0 : suave(entre(T, 0, 0.7)) * (1 - suave(entre(T, 0.7, 2))) * 0.12 * inerte)
    // Primero se centra con el hueco, lo cruza y luego se abre hacia la fila
    const cruce = -0.02
    pos.x = k < 0.5 ? mezcla(a.x, cruce, kx) : mezcla(cruce, b.x, suave(entre(k, 0.62, 1)))
    if (t >= 1) pos.copy(b)
    else pos.y = mezcla(a.y, b.y, k) + Math.sin(entre(T, 0.8, 3.6) * Math.PI * 4) * 0.009 * inerte
    const pasoFuera = 1 - k
    pos.x += raton.x * (0.2 * pasoFuera + 0.09 * k) * inerte
    pos.y -= raton.y * (0.1 * pasoFuera + 0.045 * k) * inerte
    mira.set(pos.x * (1 - 0.0) - raton.x * 0.05, mezcla(estrecho ? 1.13 : 1.2, estrecho ? 1.02 : 1.14, k), pos.z - 6)
    if (t < 1) mira.x = mezcla(a.x, pos.x, k) + 0.0

    // El encuadre: un desplazamiento de la lente, sin torcer la perspectiva
    let sx = estrecho ? 0 : 0.17 * (1 - suave(entre(k, 0, 0.42)))
    let sy = mezcla(estrecho ? -0.075 : 0, estrecho ? 0.135 : 0.015, k)
    let fov = 30 + Math.sin(entre(k, 0.1, 0.95) * Math.PI) * 9 * inerte

    // Configurador: la puerta elegida se adelanta y la cámara va hasta ella
    const c = suave(Math.min(1, Math.max(0, cfg.x)))
    for (const q of ['cx', 'cy', 'w', 'h'] as const) marco[q] = damp(marco[q], quiere[q], 6, dt)
    const e = elegida >= 0 ? hojas[elegida] : null
    if (e && c > 0) {
      const alto = e.ahora.alto / 1000 + 0.2
      const ancho = e.ahora.ancho / 1000 + 0.34 + Math.abs(Math.sin(abre.x)) * 0.2
      const d0 = Math.max(alto / (2 * TAN * marco.h * 0.86), ancho / (2 * TAN * (W / H) * marco.w * 0.9))
      const lado = e.ahora.mano === 'izquierda' ? 1 : -1
      const D = mezcla(d0, 1.75, cerca.x)
      sitio(elegida, a)
      a.x += cerca.x * lado * (e.ahora.ancho / 2000 - 0.17)
      const yy = mezcla(alto / 2 - 0.07, 1.06, cerca.x)
      b.set(a.x + raton.x * 0.1 * inerte, yy + 0.16 - raton.y * 0.05 * inerte, a.z + 0.7 + D)
      pos.lerp(b, c)
      mira.lerp(v.set(a.x, yy, a.z), c)
      sx = mezcla(sx, marco.cx - 0.5, c)
      sy = mezcla(sy, 0.5 - marco.cy, c)
      fov = mezcla(fov, 30, c)
    }
    cam.fov = fov
    cam.lookAt(mira)
    cam.setViewOffset(W, H, -sx * W, sy * H, W, H)

    // La fila: la de delante de frente; las que vienen, de canto; las que pasan se apartan
    let activas = false
    // Al arrastrar, la de delante se balancea y se lo pasa a las demás, una detrás de otra
    const primera = THREE.MathUtils.clamp(Math.round(g.x), 0, N - 1)
    for (let q = 0; q < N; q++) for (const i of q ? [primera + q, primera - q] : [primera]) {
      if (i < 0 || i >= N) continue
      const { vaiven, atento } = poses[i]
      vaiven.meta = (q ? poses[i + (i > primera ? -1 : 1)].vaiven.x * 0.9 : THREE.MathUtils.clamp(-g.v * 0.085, -0.24, 0.24)) * inerte
      vaiven.paso(dt)
      atento.meta = i === bajo && elegida < 0 && t >= 1 ? inerte : 0
      atento.paso(dt)
    }
    // Salir de la fila y volver a ella es el mismo giro sobre el canto, de ida y de vuelta
    const pivota = Math.sin(c * Math.PI) * 0.34 * inerte
    hojas.forEach((h, i) => {
      const d = i - g.x
      const { vaiven, atento } = poses[i]
      const suya = i === elegida ? c : 0
      const s = Math.sign(d)
      const f = suave(entre(Math.abs(d), 0.04, 0.92))
      const lado = h.ahora.mano === 'izquierda' ? 1 : -1
      const w = h.ahora.ancho / 1000
      let y = d > 0 ? -1.12 * f : 1.3 * f
      // Al entrar en la galería se van girando una detrás de otra
      if (t < 1) y -= (1 - suave(entre(T, 2.5 + i * 0.16, 3.9 + i * 0.16))) * 0.5
      // Con otra elegida, el resto se pone de canto y espera
      if (elegida >= 0 && i !== elegida) y = mezcla(y, s >= 0 ? -1.38 : 1.4, c)
      // La que está bajo el cursor se vuelve hacia quien mira y cede la manilla
      y = y * (1 - 0.16 * atento.x) + vaiven.x * (1 - suya) - (i === primera ? (1 - f) * atento.x * 0.07 * lado : 0)
      const { position: donde, rotation: rot } = h.raiz
      sitio(i, donde)
      if (d < 0) donde.x -= (estrecho ? 0.5 : 1.6) * f * Math.min(1, -d)
      donde.z += 0.7 * suya + 0.05 * atento.x * (1 - suya)
      rot.y = mezcla(y + (i === primera && elegida < 0 ? raton.x * 0.07 : 0), giro.x + raton.x * 0.05, suya) + (i === elegida ? pivota * lado : 0)
      const ang = i === elegida ? abre.x : 0
      h.abre(ang)
      h.manilla(Math.max(0, atento.x) * 0.55 * (1 - suya) + (i === elegida ? entre(abre.v, 0.15, 1.2) : 0))
      h.raiz.visible = d < 4.5 && d > -2.2 && t > 0.02
      if (h.avanza(dt)) activas = true
      // La sombra de contacto va con la hoja aunque esté abierta
      const q = sala.sombras[i]
      const px = ((lado * w) / 2) * (Math.cos(ang) - 1), pz = (w / 2) * Math.sin(ang)
      q.position.x = donde.x + px * Math.cos(rot.y) + pz * Math.sin(rot.y)
      q.position.z = donde.z - px * Math.sin(rot.y) + pz * Math.cos(rot.y)
      q.rotation.y = rot.y - lado * ang
      q.scale.set(w + 0.2, 1, 0.3)
      q.visible = h.raiz.visible
    })
    // Desde fuera ya se adivinan las puertas de dentro
    for (const h of hojas) if (lugar === 'fuera') h.raiz.visible = true

    // Luces: de la noche a la galería
    const den = suave(entre(k, 0.3, 0.72))
    const lx = elegida >= 0 ? mezcla(g.x, elegida, c) : g.x
    const tenue = 1 - 0.45 * c
    casa.g.visible = puerta.raiz.visible = k < 0.8
    // Cerrada no asoma nada al suelo; la mancha crece con el hueco
    escapa.intensity = 38 * (1 - den) * suave(entre(hueco, 0.28, 1))
    // Las luces de fuera se apagan todas a la vez: así solo hay dos juegos de sombreadores, ya compilados
    escapa.visible = k < 0.8
    for (const l of casa.luces) l.visible = k < 0.8
    escena.environmentIntensity = mezcla(0.2, 0.46, den)
    cenital.intensity = mezcla(0.9, 0.5, den) * (1 - 0.3 * c)
    cenital.color.lerpColors(RELLENO[0], RELLENO[1], den)
    cenital.groundColor.lerpColors(RELLENO[2], RELLENO[3], den)
    foco.intensity = mezcla(30, 33, den) * (1 + 0.12 * c)
    sitio(lx, a)
    foco.target.position.set(a.x + 0.02, 0.95, a.z + 0.7 * c)
    foco.position.set(a.x - 1.75, 3.7, a.z + 3.3 + 0.7 * c)
    r.toneMappingExposure = mezcla(1.14, 1.36, den) + Math.sin(entre(k, 0.25, 0.75) * Math.PI) * 0.35 * inerte
    ;(escena.background as THREE.Color).copy(cielo).lerp(niebla.color, den)
    niebla.near = mezcla(26, 8.5, den)
    niebla.far = mezcla(60, 23, den)
    sala.luz(lx, tenue)
    const mp = polvo.material as THREE.PointsMaterial
    mp.opacity = (quieto ? 0 : 0.32) * (0.35 + 0.65 * den) * (1 - 0.6 * c)
    polvo.position.set(a.x, Math.sin(reloj * 0.12) * 0.1, a.z + 1.6 + Math.sin(reloj * 0.07) * 0.2)
    if (k < 0.4) polvo.position.set(0, 0.05, 0.6)
    polvo.rotation.y = reloj * 0.018
    sombrea()
    return activas
  }

  function refleja() {
    const si = casa.g.visible ? t > 0.3 : true
    sala.uFuerza.value = si ? 1 : 0
    if (!si) return
    cam.updateMatrixWorld()
    cam2.position.setFromMatrixPosition(cam.matrixWorld)
    cam2.position.y *= -1
    v.set(0, 0, -1).applyQuaternion(cam.quaternion)
    a.copy(cam.position).add(v)
    a.y *= -1
    cam2.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    cam2.up.x *= -1
    cam2.up.z *= -1
    cam2.lookAt(a)
    cam2.projectionMatrix.copy(cam.projectionMatrix)
    cam2.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
    cam2.updateMatrixWorld()
    sala.uMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse)
    const veian = [sala.suelo, ...sala.sombras, casa.malla, polvo].map((q) => [q, q.visible] as const)
    for (const [q] of veian) q.visible = false
    const au = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    r.setRenderTarget(espejo)
    r.clear()
    r.render(escena, cam2)
    r.setRenderTarget(null)
    r.shadowMap.autoUpdate = au
    for (const [q, x] of veian) q.visible = x
  }

  const esquina = (x: number, y: number) => {
    v.set(x, y, 0.03).project(cam)
    return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]
  }
  function pinta(dt: number) {
    const act = coloca(dt)
    refleja()
    r.render(escena, cam)
    const w = PORTADA.ancho / 2000
    const p = lugar === 'fuera' ? [esquina(-w, PORTADA.alto / 1000), esquina(w, 0)] : [[0, 0], [0, 0]]
    alPintar({ g: g.x, llegada: t, lugar, caja: [p[0][0], p[0][1], p[1][0] - p[0][0], p[1][1] - p[0][1]] })
    return act
  }

  const bucle = (ms: number) => {
    cuadro = 0
    const real = Math.max(0, ms - antes) / 1000
    antes = ms
    const dt = Math.min(0.034, real || 0.016)
    reloj += dt
    if (lugar === 'cruzando') {
      // Cruzar dura lo mismo en un aparato lento: pinta menos cuadros, pero no se eterniza
      t = Math.min(1, t + Math.min(0.12, real || 0.016) / TIEMPO)
      if (t >= 1) {
        lugar = 'sala'
        llega?.()
        llega = null
      }
    }
    // Inercia de la fila: rueda libre y, cuando pierde fuerza, se posa en una puerta
    let mueve = false
    if (libre) {
      g.x += g.v * dt
      g.v *= Math.exp(-2.6 * dt)
      const fin = g.x < -0.35 || g.x > N - 0.65
      if (Math.abs(g.v) < 0.75 || fin) {
        libre = false
        g.meta = Math.min(N - 1, Math.max(0, posa(g.x + g.v * 0.22)))
      }
      mueve = true
    } else if (cogida) g.v *= Math.exp(-7 * dt) // sujeta y quieta, las hojas dejan de balancearse
    else mueve = g.paso(dt)
    for (const m of [cfg, giro, abre, cerca]) if (m.paso(dt)) mueve = true
    if (cfg.meta === 0 && cfg.x < 0.002 && Math.abs(abre.x) < 0.004 && elegida >= 0) elegida = -1
    const act = pinta(dt)
    // Si el aparato va justo, baja la nitidez antes que la fluidez
    if (real > 0 && real < 0.25) lento = mezcla(lento, real, 0.08)
    if (lento > 0.027 && dpr > 0.75) {
      dpr = Math.max(0.75, dpr - 0.25)
      lento = 0.016
      medir()
    }
    const raton2 = Math.abs(raton.x - raton.mx) + Math.abs(raton.y - raton.my) > 0.002
    if (!quieto || lugar === 'cruzando' || mueve || act || cogida || raton2 || rendija.v !== 0) pide()
  }
  // Un gesto corto pero decidido basta para pasar una puerta
  const posa = (x: number) => (Math.abs(x - desde) > 0.2 && Math.abs(x - desde) < 1 ? desde + Math.sign(x - desde) : Math.round(x))
  const pide = () => {
    if (vivo && visto && !cuadro) cuadro = requestAnimationFrame(bucle)
  }
  const medir = () => {
    W = lienzo.clientWidth || 1
    H = lienzo.clientHeight || 1
    estrecho = W / H < 0.85
    r.setPixelRatio(dpr)
    r.setSize(W, H, false)
    const e = movil ? 0.4 : 0.55
    espejo.setSize(Math.round(W * e), Math.round(H * e))
    cam.aspect = W / H
    pinta(0.0001)
    pide()
  }
  const encuadra = () => {
    quiere.w = quiere.x1 - quiere.x0
    quiere.h = quiere.y1 - quiere.y0
    quiere.cx = (quiere.x0 + quiere.x1) / 2
    quiere.cy = (quiere.y0 + quiere.y1) / 2
  }
  /** Con movimiento reducido, cada cambio llega de una vez */
  const directo = () => {
    if (!quieto) return
    for (const m of [g, cfg, giro, abre, cerca]) m.ya(m.meta)
    Object.assign(marco, quiere)
  }
  const mirar = (q: Vista) => {
    vista = q
    abre.meta = q === 'abierta' ? 1.25 : 0
    cerca.meta = q === 'detalle' ? 1 : 0
    giro.meta = q === 'perfil' ? -0.72 : q === 'abierta' ? -0.2 : 0
    directo()
    pide()
  }
  const rayo = new THREE.Raycaster()
  const p2 = new THREE.Vector2()

  const ro = new ResizeObserver(medir)
  medir()
  // Todo compilado y subido a la gráfica antes de enseñarlo: ni un tirón al cruzar
  for (const x of [1, 0]) {
    t = x
    coloca(0.0001)
    for (const destino of [espejo, null]) {
      r.setRenderTarget(destino)
      const listo = r.compileAsync(escena, cam)
      r.setRenderTarget(null) // mientras se espera puede pintarse un cuadro, y no debe caer en el reflejo
      await listo
    }
    for (const h of hojas) h.raiz.visible = true
    sombrea(true)
    refleja()
    r.render(escena, cam)
  }
  if (!vivo) throw new Error('Cerrado')
  ro.observe(lienzo)

  return {
    entrar(deGolpe) {
      if (lugar !== 'fuera') return Promise.resolve()
      encima = false
      if (deGolpe || quieto) {
        t = 1
        lugar = 'sala'
        pide()
        return Promise.resolve()
      }
      lugar = 'cruzando'
      pide()
      return new Promise((ok) => { llega = ok })
    },
    ir(i) {
      libre = false
      g.meta = Math.min(N - 1, Math.max(0, i))
      directo()
      pide()
    },
    arrastrar(dx) {
      if (!cogida) desde = Math.round(g.x)
      cogida = true
      bajo = -1
      libre = false
      const paso = (-dx / W) * (estrecho ? 1.8 : 2.5)
      // En los extremos, la fila se resiste
      const tope = g.x < 0 || g.x > N - 1 ? 0.3 : 1
      g.x += paso * tope
      g.v = damp(g.v, paso * tope * 60, 9, 0.016)
      g.meta = g.x
      pide()
    },
    soltar(vx) {
      cogida = false
      g.v = THREE.MathUtils.clamp((-vx / W) * (estrecho ? 1.8 : 2.5), -5.5, 5.5)
      libre = !quieto
      if (quieto) g.ya(Math.min(N - 1, Math.max(0, posa(g.x + g.v * 0.22))))
      pide()
    },
    async configurar(i) {
      if (i === null) {
        cfg.meta = 0
        mirar('entera')
        pide()
        return
      }
      elegida = i
      libre = false
      g.meta = i
      cfg.meta = 1
      Object.assign(marco, quiere)
      directo()
      pide()
      await new Promise((ok) => setTimeout(ok, quieto ? 0 : 900))
    },
    disenar(d) {
      if (elegida < 0) return
      hojas[elegida].pon(d)
      if (quieto) hojas[elegida].avanza(9)
      pide()
    },
    mirar,
    girar(dx) {
      if (vista === 'detalle') return
      giro.meta += dx * 0.008
      pide()
    },
    encuadre(x0, y0, x1, y1) {
      Object.assign(quiere, { x0, y0, x1, y1 })
      encuadra()
      directo()
      pide()
    },
    puntero(x, y) {
      raton.mx = x
      raton.my = y
      // Si el cursor ya no está donde se tocó, es que ha pasado a un texto o a un botón
      if (x !== tocado.x || y !== tocado.y) bajo = -1
      pide()
    },
    encima(si) {
      encima = si
      pide()
    },
    tocar(x, y) {
      rayo.setFromCamera(p2.set(x, -y), cam)
      let mejor = -1
      let lejos = Infinity
      hojas.forEach((h, i) => {
        const q = h.raiz.visible && rayo.intersectObject(h.raiz, true)[0]
        if (q && q.distance < lejos) {
          lejos = q.distance
          mejor = i
        }
      })
      if (!movil && !cogida) {
        bajo = mejor
        Object.assign(tocado, { x, y })
      }
      return mejor
    },
    async foto(ancho = 1200, alto = 1600) {
      const h = hojas[Math.max(0, elegida)]
      const an = h.ahora.ancho / 1000
      const al = h.ahora.alto / 1000
      const otros = escena.children.filter((q) => q !== h.raiz && !(q instanceof THREE.Light) && q.visible)
      const guarda = { b: escena.background, f: escena.fog, e: r.toneMappingExposure, y: h.raiz.rotation.y }
      for (const q of otros) q.visible = false
      escena.background = new THREE.Color('#e9edee')
      escena.fog = null
      h.raiz.rotation.y = 0
      h.abre(0)
      const c = new THREE.PerspectiveCamera(16, ancho / alto, 0.1, 40)
      const D = Math.max((al + 0.24) / (2 * Math.tan((8 * Math.PI) / 180)), (an + 0.3) / (2 * Math.tan((8 * Math.PI) / 180) * (ancho / alto)))
      c.position.copy(h.raiz.position).add(v.set(0, al / 2, D))
      r.setPixelRatio(1)
      r.setSize(ancho, alto, false)
      sombrea(true)
      r.render(escena, c)
      sombrea(true)
      const sal = document.createElement('canvas')
      sal.width = ancho
      sal.height = alto
      sal.getContext('2d')!.drawImage(lienzo, 0, 0)
      for (const q of otros) q.visible = true
      escena.background = guarda.b
      escena.fog = guarda.f
      r.toneMappingExposure = guarda.e
      h.raiz.rotation.y = guarda.y
      medir()
      return new Promise((ok, mal) => sal.toBlob((q) => (q ? ok(q) : mal(new Error('Sin imagen'))), 'image/jpeg', 0.9))
    },
    ver(si) {
      visto = si
      antes = performance.now()
      pide()
    },
    /** Solo para pruebas: deja el cruce en un punto */
    enPunto(x: number) {
      visto = false
      cancelAnimationFrame(cuadro)
      cuadro = 0
      lugar = 'cruzando'
      for (let i = 0; i < 40; i++) {
        t = (x * i) / 39
        coloca((x * TIEMPO) / 39)
      }
      pinta(0.001)
    },
    parar() {
      vivo = false
      cancelAnimationFrame(cuadro)
      ro.disconnect()
      for (const h of [...hojas, puerta]) h.tirar()
      escena.traverse((q) => {
        if (q instanceof THREE.Light || q instanceof THREE.InstancedMesh) q.dispose()
        if (!(q instanceof THREE.Mesh || q instanceof THREE.Points)) return
        q.geometry.dispose()
        const m = q.material as THREE.MeshStandardMaterial
        m.map?.dispose()
        m.dispose()
      })
      escena.environment?.dispose()
      vetas.dispose()
      espejo.dispose()
      r.dispose()
    },
  }
}
