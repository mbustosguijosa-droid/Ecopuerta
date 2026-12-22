import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Clave } from '../datos'
import type { NombreAcabado } from './acabados'
import fachada from '../fotos/fachada.webp'
import { COMO_LA_FOTO, cargar, ease, entre, suave, type Mueble, type Pieza } from './modelos'

export type Motor = {
  /** t: 0..1 montaje y paso por la puerta. g: 0..n puesto en la fila. */
  progreso: (t: number, g: number, ya?: boolean) => void
  puntero: (x: number, y: number) => void
  /** Papel de la pieza bajo el cursor mientras la puerta está despiezada */
  pieza: (x: number, y: number) => string | null
  tocar: (x: number, y: number) => number
  girar: (dx: number) => void
  abrir: (si: boolean) => void
  acabado: (cual: number, n: NombreAcabado | null) => void
  sobre: (i: number) => void
  /** Dónde cae en pantalla un punto del trabajo (x, y en metros desde abajo a la izquierda) */
  punto: (i: number, x: number, y: number) => [number, number] | null
  ver: (si: boolean) => void
  parar: () => void
}

/** Momentos del recorrido; los textos de la portada usan los mismos. */
export const FASES = { suelta: 0.07, suelto: 0.26, monta: 0.42, montada: 0.62, barniz: 0.74, abre: 0.77, cruza: 0.83 }
const FILA = -13
const CANTO = 1.3 // lo que gira una hoja para quedarse de canto
const muelle = (v: number, a: number, dt: number, k: number) => a + (v - a) * Math.exp(-k * dt)

export async function crearMotor(lienzo: HTMLCanvasElement, orden: Clave[], salas: [string, string][], alPintar: (t: number, g: number, abierto: boolean) => void, alCargar: (n: number) => void): Promise<Motor> {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' })
  let dpr = Math.min(devicePixelRatio, 2)
  r.setPixelRatio(dpr)
  r.toneMapping = THREE.NeutralToneMapping
  r.toneMappingExposure = 1.02
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  const movil = innerWidth < 768

  const escena = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(r)
  escena.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture
  escena.environmentIntensity = 0.62
  pm.dispose()
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60)

  const sol = new THREE.DirectionalLight('#fff3e0', 2.5)
  sol.castShadow = true
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048)
  Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.9, bottom: -1.6, near: 1, far: 16 })
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.012
  sol.shadow.radius = 5
  const contra = new THREE.DirectionalLight('#cfe4ff', 0.75)
  escena.add(sol, sol.target, contra, contra.target)

  // La fachada, hecha en Blender con esta misma cámara: un plano en la pared con el hueco de la puerta
  const foto = await new THREE.TextureLoader().loadAsync(fachada)
  foto.colorSpace = THREE.SRGBColorSpace
  foto.anisotropy = 4
  const [FX, FA, FB] = [4.8, -2.2, 4.2]
  const plano = new THREE.Shape([[-FX, FA], [FX, FA], [FX, FB], [-FX, FB]].map(([x, y]) => new THREE.Vector2(x, y)))
  plano.holes.push(new THREE.Path([[-0.45, 0], [-0.45, 2.06], [0.45, 2.06], [0.45, 0]].map(([x, y]) => new THREE.Vector2(x, y))))
  const gp = new THREE.ShapeGeometry(plano)
  const pp = gp.attributes.position
  for (let i = 0; i < pp.count; i++) gp.attributes.uv.setXY(i, (pp.getX(i) + FX) / (2 * FX), (pp.getY(i) - FA) / (FB - FA))
  const pared = new THREE.Mesh(gp, new THREE.MeshBasicMaterial({ map: foto, toneMapped: false }))

  // La sala: fondo y suelo lisos, del color que pida la web
  const matFondo = new THREE.MeshBasicMaterial({ toneMapped: false })
  const matSuelo = new THREE.MeshBasicMaterial({ toneMapped: false })
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(28.8, 7.2), matFondo)
  fondo.position.set(0, 3.55, FILA - 2.6)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 14.9), matSuelo)
  piso.rotation.x = -Math.PI / 2
  piso.position.set(0, -0.004, FILA + 4.8)
  const matsSala: THREE.Material[] = [matFondo, matSuelo]
  for (const q of matsSala) Object.assign(q, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc })
  fondo.renderOrder = piso.renderOrder = -1.5
  escena.add(fondo, piso)

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.24, color: '#04140c' }))
  suelo.rotation.x = -Math.PI / 2
  suelo.receiveShadow = true
  escena.add(suelo)

  // Lo que se ve por el hueco: el color de la sala, y dentro de él solo la fila de trabajos
  const hueco = new THREE.Mesh(new THREE.PlaneGeometry(0.862, 2.042), new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }))
  hueco.position.set(0, 1.021, -0.012)
  hueco.renderOrder = -2
  hueco.visible = false

  const aniso = Math.min(8, r.capabilities.getMaxAnisotropy())
  const prota = await cargar('castellana', aniso)
  const heroe = new THREE.Group()
  heroe.add(prota.raiz, hueco, pared)
  escena.add(heroe)
  prota.maderas.marco.pon(0, 'crudo')
  prota.maderas.panel.pon(0, 'crudorojo')

  // La pared lleva molduras y una luz encima de cada una; el suelo, tablas. Van en gris y el color lo pone cada trabajo.
  const dibuja = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => {
    const e = document.createElement('canvas')
    e.width = w
    e.height = h
    f(e.getContext('2d')!)
    const q = new THREE.CanvasTexture(e)
    q.colorSpace = THREE.SRGBColorSpace
    q.wrapS = q.wrapT = THREE.RepeatWrapping
    q.anisotropy = aniso
    return q
  }
  matFondo.map = dibuja(512, 2048, (c) => {
    const m = 2048 / 7.2 // píxeles por metro; el suelo queda en y = 2048
    c.fillStyle = '#e9e9e9'
    c.fillRect(0, 0, 512, 2048)
    const luz = c.createRadialGradient(256, 2048 - 3.0 * m, 10, 256, 2048 - 2.2 * m, 1.9 * m)
    luz.addColorStop(0, '#fff')
    luz.addColorStop(0.5, 'rgba(255,255,255,.55)')
    luz.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = luz
    c.fillRect(0, 0, 512, 2048)
    const recuadro = (x: number, a: number, b: number) => {
      const y = 2048 - b * m
      const w = 512 - 2 * x
      const h = (b - a) * m
      for (const [d, claro, oscuro, g] of [[0, '#fbfbfb', '#c9c9c9', 5], [13, '#cfcfcf', '#fbfbfb', 4]] as const) {
        c.lineWidth = g
        c.strokeStyle = claro
        c.beginPath()
        c.moveTo(x + d, y + h - d); c.lineTo(x + d, y + d); c.lineTo(x + w - d, y + d)
        c.stroke()
        c.strokeStyle = oscuro
        c.beginPath()
        c.moveTo(x + w - d, y + d); c.lineTo(x + w - d, y + h - d); c.lineTo(x + d, y + h - d)
        c.stroke()
      }
    }
    recuadro(56, 1.12, 3.0)
    recuadro(56, 0.34, 0.86)
    c.fillStyle = '#fff'
    c.fillRect(0, 2048 - 1.02 * m, 512, 9)
    c.fillRect(0, 2048 - 0.17 * m, 512, 5)
    c.fillStyle = '#bdbdbd'
    c.fillRect(0, 2048 - 1.02 * m + 9, 512, 6)
    c.fillStyle = '#f6f6f6'
    c.fillRect(0, 2048 - 0.17 * m + 5, 512, 0.17 * m)
  })
  matFondo.map.repeat.set(16, 1)
  matSuelo.map = dibuja(1024, 512, (c) => {
    for (let k = 0; k < 4; k++) {
      c.fillStyle = ['#f6f6f6', '#f1f1f1', '#fafafa', '#f3f3f3'][k]
      c.fillRect(0, k * 128, 1024, 128)
      c.fillStyle = '#e2e2e2'
      c.fillRect(0, k * 128, 1024, 3)
      c.fillRect((k * 389) % 1024, k * 128, 3, 128)
    }
  })
  matSuelo.map.repeat.set(24, 24)

  // El expositor: un riel de latón arriba, una guía en el suelo y un eje por puerta
  const RIEL = 2.3
  const latonE = new THREE.MeshStandardMaterial({ color: '#e0a93a', metalness: 1, roughness: 0.26 })
  Object.assign(latonE, { stencilWrite: true, stencilRef: 1 })
  matsSala.push(latonE)
  const cil = new THREE.CylinderGeometry(1, 1, 1, 18)
  const tubo = (radio: number, largo: number) => {
    const q = new THREE.Mesh(cil, latonE)
    q.scale.set(radio, largo, radio)
    q.castShadow = true
    q.renderOrder = -1
    return q
  }
  const riel = new THREE.Group()
  for (const [y, radio] of [[RIEL, 0.026], [0.012, 0.012]]) {
    const q = tubo(radio, 40)
    q.rotation.z = Math.PI / 2
    q.position.y = y
    riel.add(q)
  }
  riel.position.z = FILA
  escena.add(riel)
  // El color nuevo entra por la derecha, como si lo arrastrara la puerta
  const corre = { uCorte: { value: 1 }, uAncho: { value: 1 } }
  const dosColores = (m: THREE.MeshBasicMaterial) => {
    const otro = { value: new THREE.Color() }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, corre, { uOtro: otro })
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uCorte,uAncho;uniform vec3 uOtro;')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor=vec4(mix(diffuse,uOtro,step(uCorte*uAncho,gl_FragCoord.x)),opacity);')
    }
    return otro.value
  }
  const otroFondo = dosColores(matFondo)
  const otroSuelo = dosColores(matSuelo)
  const cPared = salas.map((s) => new THREE.Color(s[0]))
  const cSuelo = salas.map((s) => new THREE.Color(s[1]))

  type Puesto = { m: Mueble; eje: THREE.Group; ang: number; angV: number; yaw: number; ab: number; abV: number; mano: number }
  const fila: (Puesto | null)[] = [...orden.map(() => null), null]
  const mete = (i: number, m: Mueble) => {
    for (const q of m.materiales) {
      Object.assign(q, { stencilWrite: true, stencilRef: 1 })
      matsSala.push(q)
    }
    m.raiz.traverse((o) => (o.renderOrder = -1))
    escena.add(m.raiz)
    if (m.cerco) m.cerco.visible = false // en el expositor van solo las hojas
    const eje = new THREE.Group()
    const barra = tubo(0.0125, RIEL)
    barra.position.y = RIEL / 2
    const taco = tubo(0.036, 0.07)
    taco.position.y = RIEL
    eje.add(barra, taco)
    escena.add(eje)
    fila[i] = { m, eje, ang: CANTO, angV: 0, yaw: 0, ab: 0, abV: 0, mano: 0 }
    alCargar(i)
    pide()
  }

  let T = 0, G = 0, t = 0, g = 0
  const P = { x: 0, y: 0, px: 0, py: 0 }
  let abierto = false
  let sobre = -1
  let gAntes = 0
  let brisa = 0
  let vivo = true
  let visto = true
  let cuadro = 0
  let antes = 0
  let lentos = 0
  let tiempo = 0
  let flota = false
  let resalta: Pieza | null = null
  let an = 1, al = 1, esc = 1
  const pasos: { m: Mueble; q: string; fin: NombreAcabado; crudo?: NombreAcabado }[] = []
  let pasando = 0

  const coloca = (p: Pieza, k: number) => {
    // k: 0 suelta, 1 en su sitio
    const e = ease(k)
    const v = 1 - e
    const f = Math.sin(tiempo * 0.7 + p.centro.y * 5 + p.centro.x * 3) * 0.014 * v
    const { malla: m, centro: c, lejos: l } = p
    m.rotation.set(p.giro.x * v, p.giro.y * v, p.giro.z * v)
    // Se gira sobre su propio centro
    const d = c.clone().applyEuler(m.rotation).sub(c)
    m.position.set(p.base.x + l.x * v * esc - d.x, p.base.y + l.y * v - d.y + f, p.base.z + l.z * v - d.z + (p === resalta ? 0.07 : 0))
  }

  const pinta = (dt: number) => {
    const F = FASES
    const estrecho = an / al < 0.8
    const cruza = suave(entre(t, F.cruza, 1))
    const mon = t < F.suelto + 0.02 ? 1 - entre(t, F.suelta, F.suelto) : entre(t, F.monta, F.montada)
    const suelto = 1 - suave(entre(mon, 0.15, 1))
    flota = mon < 1

    // --- cámara ---
    const cerca = suave(entre(t, F.barniz - 0.06, F.cruza))
    const APARTA = 0.17
    const aspecto = an / al
    const lejos = estrecho ? Math.max(9.4, 2.35 / aspecto / 0.4251) : Math.min(8, 9.5 / (1 + 2 * APARTA) / (aspecto * 0.4251))
    const dSala = estrecho ? 11.3 : 6.9
    const quieta = 1 - Math.max(suelto, cruza) // con la puerta cerrada la cámara casi no se mueve: la fachada es plana
    cam.position.set(P.x * (0.1 + 0.12 * suelto) * (1 - cruza), 1.2 - cruza * 0.1 + P.y * 0.04 * (1 - quieta), THREE.MathUtils.lerp(lejos - cerca * 1.2 + suelto * 0.7 * (estrecho ? 1 : 0), FILA + dSala, cruza))
    cam.rotation.set(0, 0, 0)
    const sala = suave(entre(t, 0.93, 1))
    const texto = 1 - suave(entre(t, F.barniz - 0.02, F.cruza))
    const subeP = estrecho ? THREE.MathUtils.lerp(0.128, 0, suave(entre(t, F.abre, F.cruza + 0.08))) : THREE.MathUtils.lerp(0.045, 0, cruza)
    cam.setViewOffset(an, al, estrecho ? 0 : -an * (APARTA * texto + 0.175 * sala), al * (subeP + (estrecho ? 0.03 * texto + (estrecho ? 0.222 : 0) * sala : 0)), an, al)

    // --- la puerta de la portada ---
    const enSala = cam.position.z < 0.25
    heroe.visible = cam.position.z > -1.4
    pared.visible = !enSala
    hueco.visible = !enSala && t > F.suelta
    fondo.visible = piso.visible = enSala || hueco.visible
    if (heroe.visible) {
      for (const p of prota.piezas) if (p.papel !== 'cerco' && p.papel !== 'tapajuntas') coloca(p, entre(mon, p.a, p.b))
      const yaw = suelto * (-0.46 + P.x * 0.22 + Math.sin(tiempo * 0.35) * 0.03)
      const h = prota.hoja!
      h.rotation.y = yaw
      h.position.set(0.43 * (1 - Math.cos(yaw)), 0.1 * suelto, 0.43 * Math.sin(yaw) + 0.95 * suelto)
      for (const k of ['marco', 'panel']) prota.maderas[k].mat.aoMapIntensity = 1 - suelto * 0.75
      const mano = t < F.suelto + 0.02 ? 1 - suave(entre(t, F.suelta + 0.03, F.suelto)) : suave(entre(t, F.montada, F.barniz))
      if (!pasos.length) for (const k of ['marco', 'panel']) prota.maderas[k].u.uPaso.value = mano
      prota.abre(-0.92 * suave(entre(t, F.abre, F.cruza + 0.06)))
      pared.material.color.setScalar(1 - 0.62 * suelto)
    }
    // Luz de tarde en la fachada, luz de día en la sala
    sol.color.set(enSala ? '#fff3e0' : '#ffdcae')
    sol.intensity = enSala ? 2.1 : 2.1 + suelto * 0.5
    contra.color.set(enSala ? '#cfe4ff' : '#79b4e6')
    contra.intensity = enSala ? 0.75 : 1.1
    escena.environmentIntensity = enSala ? 0.62 : 0.4

    // --- la fila ---
    const verFila = t > F.suelta
    const altoV = 2 * Math.tan((cam.fov * Math.PI) / 360) * dSala
    const anchoV = (altoV * an) / al
    // Al pasar deprisa, todas se mecen un poco, como colgadas
    const vel = dt ? (g - gAntes) / dt : 0
    gAntes = g
    brisa = muelle(brisa, THREE.MathUtils.clamp(vel * 0.11, -0.2, 0.2), dt || 0.016, 5)
    const paso = estrecho ? 0.27 : 0.35
    const base = estrecho ? -0.5 : -0.98
    for (let i = 0; i < fila.length; i++) {
      const s = fila[i]
      if (!s) continue
      const d = i - g
      const grande = s.m.ancho > 1.5
      s.m.raiz.visible = s.eje.visible = verFila && d > -4.5 && d < (enSala ? 7 : 1.2)
      if (!s.m.raiz.visible) continue
      const cerca = 1 - entre(Math.abs(d), 0.05, 0.95)
      const abreX = suave(1 - entre(Math.abs(d), 0.04, 0.6))
      const asoma = i === sobre && Math.abs(d) > 0.5 ? 0.3 : 0
      // Cada hoja tiene su muelle: llega, se pasa un poco y asienta
      const meta = CANTO * (1 - Math.max(suave(cerca), asoma)) + brisa * (0.4 + 0.6 * (1 - cerca))
      s.angV += ((meta - s.ang) * 95 - s.angV * 12.5) * dt
      s.ang += s.angV * dt
      // Los muebles viajan plegados, del ancho de una puerta, y se despliegan al llegar
      const lleno = Math.min(1, (estrecho ? anchoV * 0.88 : anchoV * 0.45) / s.m.ancho)
      const plegado = 0.86 / s.m.ancho
      const ex = grande ? THREE.MathUtils.lerp(plegado, lleno, abreX) : s.m.clave === 'blanca' ? 0.88 : 1
      const ey = grande ? THREE.MathUtils.lerp(0.9, lleno, abreX) : 1
      const ez = grande ? THREE.MathUtils.lerp(0.09, lleno, abreX) : 1
      const medio = (grande ? s.m.ancho * ex : 0.86 * ex) / 2
      // Sitio de su eje en el riel: las que ya pasaron se juntan a la izquierda
      const j = Math.round(g)
      const f = fila[j]
      const sitio = (q: Puesto | null) => (q && q.m.ancho > 1.5 ? Math.min(q.m.ancho, (estrecho ? anchoV * 0.88 : anchoV * 0.45)) - 0.86 : 0)
      const extra = sitio(f) * suave(1 - entre(Math.abs(j - g), 0.04, 0.6))
      const x = base - (estrecho ? extra / 2 : 0) + (d < 0 ? d * 0.088 : Math.min(1, d) * (0.74 + extra) + d * paso)
      s.eje.position.set(x, 0, FILA)
      s.eje.scale.y = 1
      s.mano = Math.abs(d) > 0.6 ? muelle(s.mano, 0, dt, 5) : s.mano
      s.yaw = muelle(s.yaw, s.mano, dt, 9)
      const c = -s.ang + cerca * P.x * 0.08
      s.m.raiz.position.set(x + 0.016 + medio * Math.cos(c), 0.03, FILA - medio * Math.sin(c))
      s.m.raiz.scale.set(ex, ey, ez)
      s.m.raiz.rotation.y = c + s.yaw
      const quiere = j === i && abierto ? 1 : 0
      s.abV += ((quiere - s.ab) * 34 - s.abV * 8.6) * dt
      s.ab = Math.max(0, s.ab + s.abV * dt)
      s.m.abre(s.ab)
      // La que falta por hacer viaja montada y se despieza al llegar
      if (i === fila.length - 1) for (const p of s.m.piezas) coloca(p, 1 - 0.62 * abreX)
    }
    riel.visible = verFila
    const c0 = THREE.MathUtils.clamp(Math.floor(g), 0, cPared.length - 1)
    const c1 = Math.min(cPared.length - 1, c0 + 1)
    matFondo.color.copy(cPared[c0])
    otroFondo.copy(cPared[c1])
    matSuelo.color.copy(cSuelo[c0])
    otroSuelo.copy(cSuelo[c1])
    corre.uCorte.value = 1.001 - 1.002 * suave(entre(g - c0, 0.12, 0.88))
    corre.uAncho.value = lienzo.width
    hueco.material.color.copy(matFondo.color)
    for (const q of matsSala) q.stencilFunc = enSala ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc

    const z = enSala ? FILA : 0
    sol.position.set(enSala ? -1.3 : -1.5, 5.6, z + (enSala ? 6.4 : 5.4))
    sol.target.position.set(0.2, 0.7, z)
    contra.position.set(4, 2.4, z + 1.2)
    contra.target.position.set(0, 1, z)
    suelo.position.z = z

    // Una mano de barniz en marcha
    if (pasos.length) {
      pasando = Math.min(1, pasando + dt / 0.95)
      for (const p of pasos) p.m.maderas[p.q].u.uPaso.value = suave(pasando)
      if (pasando === 1) {
        for (const p of pasos) p.m.maderas[p.q].pon(0, p.crudo ?? p.fin)
        pasos.length = 0
      }
    }
  }

  const quietud = () => {
    const s = fila[Math.round(G)]
    const q = (s ? Math.abs(s.abV) + Math.abs((abierto ? 1 : 0) - s.ab) + Math.abs(s.mano - s.yaw) : 0) + Math.abs(brisa) + (t > FASES.suelta ? fila.reduce((a, x) => a + (x?.m.raiz.visible ? Math.abs(x.angV) : 0), 0) : 0)
    return Math.abs(T - t) + Math.abs(G - g) + Math.abs(P.px - P.x) + Math.abs(P.py - P.y) + q < 0.004 && !pasos.length && !flota
  }
  const bucle = (ms: number) => {
    cuadro = 0
    const real = Math.max(0, ms - antes) / 1000 // el reloj del cuadro puede ir por detrás de performance.now()
    antes = ms
    const dt = Math.min(0.034, real || 0.016)
    tiempo += dt
    t = muelle(t, T, dt, 8)
    g = muelle(g, G, dt, 7)
    if (Math.abs(T - t) < 0.0004) t = T
    if (Math.abs(G - g) < 0.0008) g = G
    P.x = muelle(P.x, P.px, dt, 4)
    P.y = muelle(P.y, P.py, dt, 4)
    pinta(dt)
    r.render(escena, cam)
    alPintar(t, g, abierto)
    // Si el aparato va justo, se baja la resolución antes que la fluidez
    lentos = real > 0.03 && real < 0.5 ? lentos + 1 : Math.max(0, lentos - 0.3)
    if (lentos > 22 && dpr > 1) {
      dpr = Math.max(1, dpr - 0.35)
      r.setPixelRatio(dpr)
      medir()
      lentos = 0
    }
    if (!quietud()) pide()
  }
  const pide = () => {
    if (vivo && visto && !cuadro) cuadro = requestAnimationFrame(bucle)
  }
  const medir = () => {
    an = lienzo.clientWidth || 1
    al = lienzo.clientHeight || 1
    esc = an / al < 0.8 ? 0.45 : 1
    r.setSize(an, al, false)
    cam.aspect = an / al
    cam.updateProjectionMatrix()
    pinta(0)
    r.render(escena, cam)
    pide()
  }
  const ro = new ResizeObserver(medir)
  ro.observe(lienzo)

  const rayo = new THREE.Raycaster()
  const apunta = (x: number, y: number) => rayo.setFromCamera(new THREE.Vector2(x, -y), cam)

  // El resto llega después, sin hacer esperar a la portada
  ;(async () => {
    for (let i = 0; i < orden.length && vivo; i++) {
      const m = await cargar(orden[i], aniso)
      if (!vivo) return
      mete(i, m)
      await r.compileAsync(m.raiz, cam, escena).catch(() => 0)
    }
    if (!vivo) return
    const u = await cargar('castellana', aniso)
    u.maderas.marco.pon(1, 'crudo')
    u.maderas.panel.pon(1, 'crudorojo')
    mete(orden.length, u)
  })().catch((e) => console.warn('Falta un modelo:', e))

  medir()
  return {
    progreso(a, b, ya) {
      if (Math.round(b) !== Math.round(G)) abierto = false
      T = a
      G = b
      if (ya) { t = a; g = b }
      pide()
    },
    puntero(x, y) { P.px = x; P.py = y; pide() },
    pieza(x, y) {
      let p: Pieza | null = null
      if (t > FASES.suelta + 0.08 && t < FASES.montada) {
        apunta(x, y)
        const h = rayo.intersectObjects(prota.piezas.filter((q) => q.papel !== 'cerco' && q.papel !== 'tapajuntas').map((q) => q.malla), false)[0]
        p = h ? prota.piezas.find((q) => q.malla === h.object)! : null
      }
      if (p !== resalta) { resalta = p; pide() }
      return p?.papel ?? null
    },
    tocar(x, y) {
      apunta(x, y)
      let mejor = -1, d = 1e9
      fila.forEach((s, i) => {
        if (!s?.m.raiz.visible) return
        const h = rayo.intersectObject(s.m.raiz, true)[0]
        if (h && h.distance < d) { d = h.distance; mejor = i }
      })
      return mejor
    },
    girar(dx) {
      const s = fila[Math.round(G)]
      if (s) s.mano = Math.max(-1.3, Math.min(1.3, s.mano + dx))
      pide()
    },
    abrir(si) { abierto = si; pide() },
    acabado(cual, n) {
      const m = cual < 0 ? prota : fila[cual]?.m
      if (!m) return
      // Una mano a medias se termina de golpe antes de dar la siguiente
      for (const p of pasos) p.m.maderas[p.q].pon(0, p.crudo ?? p.fin)
      pasos.length = 0
      for (const [q, foto] of Object.entries(COMO_LA_FOTO[m.clave])) {
        if (n && q === 'cuerpo') continue
        const w = m.maderas[q]
        w.pon(0, w.ahora)
        const fin = n ?? foto
        w.pon(1, fin)
        w.u.uPaso.value = 0
        pasos.push({ m, q, fin, crudo: cual < 0 ? (q === 'panel' ? 'crudorojo' : 'crudo') : undefined })
      }
      pasando = 0
      pide()
    },
    sobre(i) {
      if (i === sobre) return
      sobre = i
      pide()
    },
    punto(i, x, y) {
      const s = fila[i]
      if (!s || !s.m.raiz.visible) return null
      const v = new THREE.Vector3(x - (s.m.ancho > 1.5 ? s.m.ancho : 0.86) / 2, y, s.m.ancho > 1.5 ? 0.03 : 0.06)
      s.m.raiz.localToWorld(v).project(cam)
      return [((v.x + 1) / 2) * an, ((1 - v.y) / 2) * al]
    },
    ver(si) { visto = si; antes = performance.now(); pide() },
    parar() {
      vivo = false
      cancelAnimationFrame(cuadro)
      ro.disconnect()
      escena.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          for (const m of [o.material].flat()) m.dispose()
        }
      })
      r.dispose()
      r.forceContextLoss()
    },
  }
}
