import * as THREE from 'three'
import {
  ALTO, ANCHO, DISENO_INICIAL, GRUESO, cargarTexturas, crearCerco, crearHoja, materiales, soltar,
  type Diseno, type Materiales, type PiezaViva,
} from './modelo'

/** Todo lo que la página puede pedirle a la escena. La página cambia números; la escena los sigue con inercia. */
export type Estado = {
  abierta: number // grados
  despiece: number // 0 montada, 1 separada
  cam: [number, number, number]
  mira: [number, number, number]
  fov: number
  pared: number // 0 sin pared, 1 con pared, cerco y suelo
  giro: number // giro de todo el conjunto, radianes
  luz: number // luz que entra por detrás
}
export const ESTADO: Estado = {
  abierta: 0, despiece: 0, cam: [0, 0, 4.2], mira: [0, 0, 0], fov: 30, pared: 1, giro: 0, luz: 1,
}

const suave = (a: number, b: number, l: number, dt: number) => THREE.MathUtils.damp(a, b, l, dt)

export async function crearEscena(canvas: HTMLCanvasElement, colores: { pared: string; suelo: string }) {
  const movil = matchMedia('(max-width: 767px)').matches
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  r.outputColorSpace = THREE.SRGBColorSpace
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  let dpr = Math.min(devicePixelRatio, movil ? 1.75 : 2)
  r.setPixelRatio(dpr)

  const scene = new THREE.Scene()
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40)

  // Estudio: paneles de luz para que el barniz y el latón tengan qué reflejar
  const pm = new THREE.PMREMGenerator(r)
  const est = new THREE.Scene()
  est.background = new THREE.Color('#5c5c5a')
  const panel = (w: number, h: number, i: number, p: [number, number, number], c = '#ffffff') => {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
    k.position.set(...p)
    k.lookAt(0, 0, 0)
    est.add(k)
  }
  panel(3, 6, 9, [-5, 2, 3.5], '#fff6ea')
  panel(1.2, 6, 7, [5.5, 1, 2])
  panel(6, 2, 5, [0, 6, 1])
  panel(8, 3, 0.5, [0, -5, 2], '#caa57c')
  scene.environment = pm.fromScene(est, 0.03).texture
  scene.environmentIntensity = 0.55
  pm.dispose()

  const sol = new THREE.DirectionalLight('#fff1de', 3.1)
  sol.position.set(-2.6, 3.1, 4.2)
  sol.castShadow = true
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048)
  Object.assign(sol.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 12 })
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.012
  sol.shadow.radius = 5
  scene.add(sol)
  const relleno = new THREE.DirectionalLight('#dfe9ff', 0.5)
  relleno.position.set(4, 1, 3)
  scene.add(relleno)
  // Luz del otro lado de la puerta
  const tras = new THREE.SpotLight('#ffe3b0', 0, 9, 0.75, 0.5, 1.2)
  tras.position.set(0.25, 0.9, -3.2)
  tras.target.position.set(-0.1, -1.05, 0.9)
  tras.castShadow = true
  tras.shadow.mapSize.setScalar(1024)
  tras.shadow.bias = -0.0005
  tras.shadow.radius = 6
  scene.add(tras, tras.target)

  const mats: Materiales = materiales(await cargarTexturas(r.capabilities.getMaxAnisotropy()))

  const mundo = new THREE.Group()
  const bisagra = new THREE.Group()
  mundo.add(bisagra)
  scene.add(mundo)

  // Pared con el hueco de la puerta, y suelo
  const pared = new THREE.Group()
  const mPared = new THREE.MeshStandardMaterial({ color: colores.pared, roughness: 0.96, transparent: true })
  const mSuelo = new THREE.MeshStandardMaterial({ color: colores.suelo, roughness: 0.72, transparent: true })
  const f = new THREE.Shape([new THREE.Vector2(-12, -ALTO / 2), new THREE.Vector2(12, -ALTO / 2), new THREE.Vector2(12, 7), new THREE.Vector2(-12, 7)])
  const hw = ANCHO / 2 + 0.03
  f.holes.push(new THREE.Path([new THREE.Vector2(-hw, -ALTO / 2), new THREE.Vector2(hw, -ALTO / 2), new THREE.Vector2(hw, ALTO / 2 + 0.03), new THREE.Vector2(-hw, ALTO / 2 + 0.03)]))
  const muro = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: false }), mPared)
  muro.position.z = -0.12
  muro.castShadow = muro.receiveShadow = true
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), mSuelo)
  suelo.rotation.x = -Math.PI / 2
  suelo.position.set(0, -ALTO / 2 - 0.006, 3.88)
  suelo.receiveShadow = true
  pared.add(muro, suelo)
  mundo.add(pared)

  let diseno: Diseno = { ...DISENO_INICIAL }
  let hoja!: THREE.Group
  let vivas: PiezaViva[] = []
  let lado = -1
  let cerco!: THREE.Group
  const montar = (d: Diseno) => {
    if (hoja) soltar(hoja)
    if (cerco) soltar(cerco)
    diseno = d
    const n = crearHoja(d, mats)
    hoja = n.hoja
    vivas = n.vivas
    lado = n.lado
    // El eje de giro está en el canto de las bisagras
    bisagra.position.set(-lado * (ANCHO / 2), 0, GRUESO / 2)
    hoja.position.set(lado * (ANCHO / 2), 0, -GRUESO / 2)
    bisagra.add(hoja)
    cerco = crearCerco(d, mats)
    mundo.add(cerco)
    r.shadowMap.needsUpdate = true
    pedir()
  }

  const meta: Estado = structuredClone(ESTADO)
  const ya: Estado = structuredClone(ESTADO)
  const raton = { x: 0, y: 0, mx: 0, my: 0 }
  let gira = 0 // impulso al cambiar de diseño
  let id = 0
  let ultimo = 0
  let visible = true
  let lento = 0
  let inmediato = false

  const orden: Record<PiezaViva['grupo'], number> = { herraje: 0, cuarteron: 0.12, montante: 0.3, peinazo: 0.42, larguero: 0.55 }
  const colocar = () => {
    const e = ya.despiece
    for (const p of vivas) {
      const t0 = orden[p.grupo] * 0.6 + p.azar * 0.08
      const t = THREE.MathUtils.smootherstep(e, t0, Math.min(1, t0 + 0.5))
      const b = p.base
      const o = p.malla.position
      const giro = (p.azar - 0.5) * t
      switch (p.grupo) {
        case 'herraje': o.set(b.x, b.y, b.z + t * 0.95); break
        case 'cuarteron': o.set(b.x * (1 + t * 0.75), b.y * (1 + t * 0.16), b.z + t * (0.5 + p.azar * 0.22)); p.malla.rotation.set(giro * 0.18, giro * 0.5, 0); break
        case 'montante': o.set(b.x * (1 + t * 0.55), b.y * (1 + t * 0.13), b.z + t * 0.24); break
        case 'peinazo': o.set(b.x, b.y * (1 + t * 0.13), b.z - t * 0.04); break
        case 'larguero': o.set(b.x * (1 + t * 0.85), b.y, b.z - t * 0.22); break
      }
    }
  }

  const v = new THREE.Vector3()
  const cuadro = (ahora: number) => {
    id = 0
    const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016)
    ultimo = ahora
    const L = inmediato ? 1e4 : 7
    let mov = 0
    const seguir = (a: number, b: number, l = L) => {
      const n = suave(a, b, l, dt)
      mov = Math.max(mov, Math.abs(n - b))
      return n
    }
    ya.abierta = seguir(ya.abierta, meta.abierta, inmediato ? L : 5)
    ya.despiece = seguir(ya.despiece, meta.despiece)
    ya.fov = seguir(ya.fov, meta.fov)
    ya.pared = seguir(ya.pared, meta.pared)
    ya.giro = seguir(ya.giro, meta.giro)
    ya.luz = seguir(ya.luz, meta.luz)
    for (const i of [0, 1, 2]) {
      ya.cam[i] = seguir(ya.cam[i], meta.cam[i])
      ya.mira[i] = seguir(ya.mira[i], meta.mira[i])
    }
    raton.mx = seguir(raton.mx, raton.x, inmediato ? L : 4)
    raton.my = seguir(raton.my, raton.y, inmediato ? L : 4)
    gira = seguir(gira, 0, 4)

    bisagra.rotation.y = lado * -1 * -THREE.MathUtils.degToRad(ya.abierta) * -1
    mundo.rotation.y = ya.giro + gira + raton.mx * 0.05 * (1 - ya.pared * 0.6)
    mPared.opacity = mSuelo.opacity = ya.pared
    pared.visible = ya.pared > 0.01
    cerco.visible = ya.despiece < 0.5 && ya.pared > 0.3
    tras.intensity = ya.luz * 60
    colocar()

    cam.fov = ya.fov
    cam.position.set(ya.cam[0] + raton.mx * 0.12, ya.cam[1] - raton.my * 0.08, ya.cam[2])
    cam.lookAt(v.set(...ya.mira))
    cam.updateProjectionMatrix()
    r.render(scene, cam)

    // Si el equipo va justo, baja la resolución antes que la fluidez
    if (dt > 0.028) lento++
    else lento = Math.max(0, lento - 0.25)
    if (lento > 22 && dpr > 1) {
      dpr = Math.max(1, dpr - 0.35)
      r.setPixelRatio(dpr)
      lento = 0
    }
    if (mov > 0.0004) pedir()
  }
  const pedir = () => {
    if (!id && visible) id = requestAnimationFrame(cuadro)
  }

  const medir = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    r.setSize(w, h, false)
    cam.aspect = w / h
    pedir()
  }
  const ro = new ResizeObserver(medir)
  ro.observe(canvas)
  montar(diseno)
  medir()

  return {
    ir(e: Partial<Estado>) {
      Object.assign(meta, e)
      pedir()
    },
    saltar(e: Partial<Estado>) {
      Object.assign(meta, e)
      Object.assign(ya, structuredClone(meta))
      pedir()
    },
    sinInercia(b: boolean) { inmediato = b },
    disenar(d: Diseno, impulso = 0) {
      montar(d)
      gira = impulso
      pedir()
    },
    puntero(x: number, y: number) {
      raton.x = x
      raton.y = y
      pedir()
    },
    color(p: string, s: string) {
      mPared.color.set(p)
      mSuelo.color.set(s)
      pedir()
    },
    ver(b: boolean) {
      visible = b
      if (b) pedir()
    },
    parar() {
      cancelAnimationFrame(id)
      visible = false
      ro.disconnect()
      r.dispose()
    },
  }
}
export type Escena = Awaited<ReturnType<typeof crearEscena>>
