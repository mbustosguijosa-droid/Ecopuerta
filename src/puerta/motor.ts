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
  colores: (pared: string, suelo: string) => void
  ver: (si: boolean) => void
  parar: () => void
}

/** Momentos del recorrido; los textos de la portada usan los mismos. */
export const FASES = { suelta: 0.07, suelto: 0.26, monta: 0.42, montada: 0.62, barniz: 0.74, abre: 0.77, cruza: 0.83 }
const FILA = -13
const muelle = (v: number, a: number, dt: number, k: number) => a + (v - a) * Math.exp(-k * dt)

export async function crearMotor(lienzo: HTMLCanvasElement, orden: Clave[], alPintar: (t: number, g: number, abierto: boolean) => void, alCargar: (n: number) => void): Promise<Motor> {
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
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), matFondo)
  fondo.position.set(0, 0, FILA - 2.6)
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

  type Puesto = { m: Mueble; x: number; yaw: number; ab: number; abV: number; mano: number }
  const fila: (Puesto | null)[] = [...orden.map(() => null), null]
  const mete = (i: number, m: Mueble) => {
    for (const q of m.materiales) {
      Object.assign(q, { stencilWrite: true, stencilRef: 1 })
      matsSala.push(q)
    }
    m.raiz.traverse((o) => (o.renderOrder = -1))
    escena.add(m.raiz)
    fila[i] = { m, x: 99, yaw: 0, ab: 0, abV: 0, mano: 0 }
    alCargar(i)
    pide()
  }

  let T = 0, G = 0, t = 0, g = 0
  const P = { x: 0, y: 0, px: 0, py: 0 }
  let abierto = false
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
    const dSala = estrecho ? 10.6 : 7.6
    const quieta = 1 - Math.max(suelto, cruza) // con la puerta cerrada la cámara casi no se mueve: la fachada es plana
    cam.position.set(P.x * (0.1 + 0.12 * suelto) * (1 - cruza), 1.2 - cruza * 0.1 + P.y * 0.04 * (1 - quieta), THREE.MathUtils.lerp(lejos - cerca * 1.2 + suelto * 0.7 * (estrecho ? 1 : 0), FILA + dSala, cruza))
    cam.rotation.set(0, 0, 0)
    const sala = suave(entre(t, 0.93, 1))
    const texto = 1 - suave(entre(t, F.barniz - 0.02, F.cruza))
    const subeP = estrecho ? THREE.MathUtils.lerp(0.128, 0, suave(entre(t, F.abre, F.cruza + 0.08))) : THREE.MathUtils.lerp(0.045, 0, cruza)
    cam.setViewOffset(an, al, estrecho ? 0 : -an * (APARTA * texto + 0.175 * sala), al * (subeP + (estrecho ? 0.03 * texto + 0.21 * sala : 0)), an, al)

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
    for (let i = 0; i < fila.length; i++) {
      const s = fila[i]
      if (!s) continue
      const d = i - g
      const grande = s.m.ancho > 1.5
      s.m.raiz.visible = verFila && d > -1.15 && d < (enSala ? 5 : 1.5)
      if (!s.m.raiz.visible) continue
      const e = Math.min(1, (estrecho ? anchoV * 0.86 : anchoV * 0.52) / (s.m.ancho + (grande ? 0.1 : 0.25)))
      const x = d < 0 ? d * (grande ? 7.6 : 5.2) : Math.min(d, 1) * (estrecho ? 1.15 : 1.62) + Math.max(0, d - 1) * 0.42
      const foco = 1 - Math.min(1, Math.abs(d))
      const quiere = Math.round(G) === i && abierto ? 1 : 0
      // Muelle con algo de rebote: una puerta pesa
      s.abV += ((quiere - s.ab) * 34 - s.abV * 8.6) * dt
      s.ab = Math.max(0, s.ab + s.abV * dt)
      s.mano = Math.abs(d) > 0.6 ? muelle(s.mano, 0, dt, 5) : s.mano
      s.yaw = muelle(s.yaw, s.mano, dt, 9)
      const canto = d > 0 ? -Math.min(1, d) * 1.22 : d * 0.5
      s.m.raiz.position.set(x, 0, FILA - (grande ? 0.3 * foco + 1.1 * (1 - foco) : 0) - Math.max(0, d) * 0.12)
      s.m.raiz.scale.setScalar(e)
      s.m.raiz.rotation.y = canto + foco * ((grande ? 0.1 : -0.24) * (1 - 0.5 * s.ab) + P.x * 0.1) + s.yaw
      s.m.abre(s.ab)
      if (s.m.piezas.length) for (const p of s.m.piezas) {
        p.malla.visible = p.papel !== 'cerco' && p.papel !== 'tapajuntas' ? i < fila.length - 1 || Math.abs(d) < 0.5 || !/herraje|cerradura|bisagra/.test(p.papel) : i !== fila.length - 1
        if (i === fila.length - 1) coloca(p, 0.12)
      }
    }
    for (const q of matsSala) q.stencilFunc = enSala ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc

    const z = enSala ? FILA : 0
    sol.position.set(enSala ? -3.1 : -1.5, 5.6, z + 5.4)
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
    const q = s ? Math.abs(s.abV) + Math.abs((abierto ? 1 : 0) - s.ab) + Math.abs(s.mano - s.yaw) : 0
    return Math.abs(T - t) + Math.abs(G - g) + Math.abs(P.px - P.x) + Math.abs(P.py - P.y) + q < 0.004 && !pasos.length && !flota
  }
  const bucle = (ms: number) => {
    cuadro = 0
    const real = (ms - antes) / 1000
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
    colores(a, b) { hueco.material.color.set(a); matFondo.color.set(a); matSuelo.color.set(b); pide() },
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
