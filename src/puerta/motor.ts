import * as THREE from 'three'
import {
  ALTO, ANCHO, GRUESO, cargarTexturas, crearCerco, crearHoja, materiales, type Diseno, type Materiales,
} from './modelo'

const rad = THREE.MathUtils.degToRad
const entre = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b)
/** Interpola entre fotogramas clave [p, ...valores]. */
function clave(p: number, k: number[][]): number[] {
  if (p <= k[0][0]) return k[0].slice(1)
  for (let i = 1; i < k.length; i++)
    if (p <= k[i][0]) {
      const t = entre(p, k[i - 1][0], k[i][0])
      return k[i].slice(1).map((v, j) => THREE.MathUtils.lerp(k[i - 1][j + 1], v, t))
    }
  return k[k.length - 1].slice(1)
}

/** Una bisagra con peso: muelle amortiguado que se pasa un poco y vuelve. */
class Peso {
  a = 0
  v = 0
  meta = 0
  paso(dt: number) {
    const n = Math.ceil(dt / 0.008)
    for (let i = 0; i < n; i++) {
      this.v += ((this.meta - this.a) * 30 - this.v * 6.6) * (dt / n)
      this.a += this.v * (dt / n)
    }
    return Math.abs(this.v) > 0.02 || Math.abs(this.meta - this.a) > 0.02
  }
}

type Puerta = { raiz: THREE.Group; bis: THREE.Group; peso: Peso; signo: number }
function puerta(d: Diseno, m: Materiales): Puerta {
  const raiz = new THREE.Group()
  const bis = new THREE.Group()
  const { hoja, lado } = crearHoja(d, m)
  const z = -GRUESO / 2
  bis.position.set(-lado * (ANCHO / 2), 0, z)
  hoja.position.set(lado * (ANCHO / 2), 0, -z)
  bis.add(hoja)
  const cerco = crearCerco(d, m)
  // Galce del cerco: sin él la luz se colaría por el lado de las bisagras
  const g = new THREE.Mesh(new THREE.BoxGeometry(0.05, ALTO + 0.05, 0.03), (cerco.children[0] as THREE.Mesh).material)
  g.position.set(-lado * (ANCHO / 2 + 0.022), 0.02, -GRUESO / 2 - 0.018)
  g.castShadow = true
  cerco.add(g)
  raiz.add(bis, cerco)
  return { raiz, bis, peso: new Peso(), signo: lado }
}
function muro(mat: THREE.Material, fondo = 0.12) {
  const w = ANCHO / 2 + 0.03
  const y0 = -ALTO / 2 - 0.05
  const y1 = ALTO / 2 + 0.03
  const s = new THREE.Shape([[-14, y0], [-w, y0], [-w, y1], [w, y1], [w, y0], [14, y0], [14, 8], [-14, 8]].map(([a, b]) => new THREE.Vector2(a, b)))
  const k = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: fondo, bevelEnabled: false }), mat)
  k.position.z = -fondo
  k.receiveShadow = true
  return k
}

const SALA = '#f7d79c'
/** Dónde espera la fila de puertas, ya dentro de la sala. */
const FILA = -6.4
export type Caja = { x: number; y: number; w: number; h: number }

/** Lámina en blanco: la puerta que todavía no existe, solo a línea. */
function porHacer() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 1216
  const x = c.getContext('2d')!
  x.fillStyle = '#fbe9c6'
  x.fillRect(0, 0, 512, 1216)
  x.strokeStyle = '#33160f'
  x.lineWidth = 3
  x.strokeRect(8, 8, 496, 1200)
  x.setLineDash([12, 10])
  for (const [a, b, w, h] of [[80, 90, 352, 300], [80, 470, 352, 300], [80, 850, 352, 270]]) x.strokeRect(a, b, w, h)
  x.setLineDash([])
  x.beginPath()
  x.arc(452, 640, 17, 0, 7)
  x.stroke()
  return c
}

/**
 * La portada y la sala de trabajos son un solo espacio: se abre la puerta, se cruza,
 * y al otro lado están las puertas de verdad, puestas de canto como libros.
 */
export async function crearMotor(canvas: HTMLCanvasElement, hojas: string[], alPintar: (t: number, g: number) => void) {
  const movil = matchMedia('(max-width: 767px)').matches
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.1
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  let dpr = Math.min(devicePixelRatio, movil ? 1.75 : 2)
  r.setPixelRatio(dpr)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SALA)
  const cam = new THREE.PerspectiveCamera(30, 1, 0.03, 60)

  const pm = new THREE.PMREMGenerator(r)
  const est = new THREE.Scene()
  est.background = new THREE.Color('#5c5c5a')
  const panel = (w: number, h: number, i: number, p: [number, number, number], c: string) => {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
    k.position.set(...p)
    k.lookAt(0, 0, 0)
    est.add(k)
  }
  panel(3, 6, 9, [-5, 2, 3.5], '#fff6ea')
  panel(1.2, 6, 7, [5.5, 1, 2], '#ffffff')
  panel(6, 2, 5, [0, 6, 1], '#ffffff')
  scene.environment = pm.fromScene(est, 0.03).texture
  pm.dispose()

  scene.environmentIntensity = 0.13

  const aniso = r.capabilities.getMaxAnisotropy()
  const cargador = new THREE.TextureLoader()
  const [tex, fotos] = await Promise.all([cargarTexturas(aniso), Promise.all(hojas.map((u) => cargador.loadAsync(u)))])
  const mats = materiales(tex)
  const raiz = new THREE.Group()
  scene.add(raiz)
  const suelo = (mat: THREE.Material, z0: number, z1: number) => {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(28, z0 - z1), mat)
    k.rotation.x = -Math.PI / 2
    k.position.set(0, -ALTO / 2 - 0.006, (z0 + z1) / 2)
    k.receiveShadow = true
    return k
  }

  // ---------- La puerta de la portada ----------
  const P = puerta({ modelo: 'Clásica', acabado: 'Sapelli', tirador: 'Pomo dorado', bisagras: 'A la derecha' }, mats)
  raiz.add(P.raiz)
  // Revoco con grano
  const revoco = document.createElement('canvas')
  revoco.width = revoco.height = 512
  const rx = revoco.getContext('2d')!
  const datos = rx.createImageData(512, 512)
  for (let i = 0; i < datos.data.length; i += 4) {
    const v = 110 + Math.random() * 60
    datos.data[i] = datos.data[i + 1] = datos.data[i + 2] = v
    datos.data[i + 3] = 255
  }
  rx.putImageData(datos, 0, 0)
  const grano = new THREE.CanvasTexture(revoco)
  grano.wrapS = grano.wrapT = THREE.RepeatWrapping
  grano.repeat.set(1.2, 1.2)
  const mMuro = new THREE.MeshStandardMaterial({ color: '#7d4532', roughness: 0.95, bumpMap: grano, bumpScale: 0.6 })
  mMuro.shadowSide = THREE.DoubleSide
  const wm = muro(mMuro)
  wm.castShadow = true
  raiz.add(wm)
  const sm = mats.nogal.clone()
  sm.map = sm.map!.clone()
  sm.map.repeat.set(9, 2.4)
  sm.map.rotation = 0
  sm.bumpMap = null
  sm.color.set('#7f5c4a')
  sm.roughness = 0.6
  raiz.add(suelo(sm, 7, -0.12))
  // La palabra está en el suelo: solo se lee donde le da la luz
  const c2 = document.createElement('canvas')
  c2.width = 2048
  c2.height = 1024
  const q = c2.getContext('2d')!
  q.fillStyle = '#fff'
  q.textAlign = 'center'
  q.textBaseline = 'middle'
  q.font = '400 470px "Playfair Variable"'
  const an = q.measureText('Ecopuerta').width
  q.save()
  q.translate(1024, 520)
  q.scale(1960 / an, 1.75)
  q.fillText('Ecopuerta', 0, 0)
  q.restore()
  const tx = new THREE.CanvasTexture(c2)
  tx.anisotropy = 8
  const letra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.2),
    new THREE.MeshStandardMaterial({ color: '#ffdca6', alphaMap: tx, transparent: true, roughness: 1, envMapIntensity: 0 }),
  )
  if (movil) letra.scale.set(0.76, 0.95, 1)
  letra.rotation.x = -Math.PI / 2
  letra.position.set(movil ? 0 : 0.12, -ALTO / 2 - 0.003, movil ? 0.78 : 0.98)
  letra.receiveShadow = true
  raiz.add(letra)
  const foco = new THREE.SpotLight('#ffcf8c', 120, 14, 1.2, 0.3, 1.3)
  foco.position.set(-0.78, 0.7, -1.5)
  foco.target.position.set(0.15, -0.9, 1.2)
  foco.castShadow = true
  foco.shadow.mapSize.setScalar(movil ? 1024 : 2048)
  foco.shadow.bias = -0.0006
  foco.shadow.radius = 4
  foco.shadow.camera.near = 0.08
  raiz.add(foco, foco.target)
  // El candil: sigue al cursor y roza el barniz
  const candil = new THREE.PointLight('#ffc27a', 1.5, 6, 1.6)
  raiz.add(candil)
  const luna = new THREE.DirectionalLight('#e8bfa4', 1.15)
  luna.position.set(-3, 3, 4)
  raiz.add(luna)

  // Polvo en el haz de luz
  const N = movil ? 70 : 160
  const pos = new Float32Array(N * 3)
  const semilla = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()])
  const polvo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: '#ffdca6', size: 0.011, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }),
  )
  raiz.add(polvo)

  // ---------- La sala ----------
  const degradado = document.createElement('canvas')
  degradado.width = 4
  degradado.height = 256
  const dx = degradado.getContext('2d')!
  const gr = dx.createLinearGradient(0, 0, 0, 256)
  gr.addColorStop(0, SALA)
  gr.addColorStop(0.5, SALA)
  gr.addColorStop(1, '#e6b469')
  dx.fillStyle = gr
  dx.fillRect(0, 0, 4, 256)
  const tSuelo = new THREE.CanvasTexture(degradado)
  tSuelo.colorSpace = THREE.SRGBColorSpace
  raiz.add(suelo(new THREE.MeshBasicMaterial({ map: tSuelo, toneMapped: false }), -0.12, -16))

  const mancha = document.createElement('canvas')
  mancha.width = mancha.height = 128
  const mx = mancha.getContext('2d')!
  const rg = mx.createRadialGradient(64, 64, 4, 64, 64, 64)
  rg.addColorStop(0, 'rgba(70,28,10,.62)')
  rg.addColorStop(1, 'rgba(70,28,10,0)')
  mx.fillStyle = rg
  mx.fillRect(0, 0, 128, 128)
  const tMancha = new THREE.CanvasTexture(mancha)

  const texturas: THREE.Texture[] = [...fotos, new THREE.CanvasTexture(porHacer())]
  const CANTO = ['#c9995a', '#5a2a1c', '#5e3d22', '#b9aaa8', '#c9c3b8', '#211c1a', '#e3c48e']
  const fila = texturas.map((t, i) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = aniso
    const cara = new THREE.MeshBasicMaterial({ map: t, toneMapped: false })
    const canto = new THREE.MeshBasicMaterial({ color: CANTO[i], toneMapped: false })
    const k = new THREE.Mesh(new THREE.BoxGeometry(ANCHO, ALTO, 0.05), [canto, canto, canto, canto, cara, canto])
    k.position.x = ANCHO / 2
    k.userData.i = i
    const eje = new THREE.Group() // el eje está en las bisagras, no en el centro
    const s = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 1.35, 0.42), new THREE.MeshBasicMaterial({ map: tMancha, transparent: true, depthWrite: false, toneMapped: false }))
    s.rotation.x = -Math.PI / 2
    s.position.set(ANCHO / 2, -ALTO / 2 - 0.003, 0)
    eje.add(k, s)
    raiz.add(eje)
    return { eje, malla: k, cara, peso: new Peso(), color: new THREE.Color(CANTO[i]), canto }
  })

  let t = 0
  let tMeta = 0
  let g = 0
  let gMeta = 0
  let sobre = -1
  let empujon = 0
  const raton = { x: 0, y: 0 }
  const rm = { x: 0, y: 0 }
  let id = 0
  let ultimo = 0
  let activo = true
  let lento = 0
  let menos = false
  let tiempo = 0

  function cuadro(dt: number) {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const alto = w < h
    // Portada
    const [ab] = clave(t, [[0, 26], [0.2, 44], [0.62, 88], [0.86, 112]])
    P.peso.meta = ab + empujon
    let mov = P.peso.paso(dt)
    // Nunca se cruza a medio abrir, por rápido que se baje
    P.peso.a = Math.max(P.peso.a, 104 * entre(t, 0.42, 0.78))
    P.bis.rotation.y = P.signo * rad(P.peso.a)
    const delante = t < 0.97
    for (const o of [P.raiz, letra, foco, candil, luna, polvo, wm]) o.visible = delante
    candil.position.set(rm.x * 1.5 * (alto ? 0.5 : 1), -rm.y * 0.95 + 0.1, 0.62)
    candil.intensity = 1.5 * (1 - entre(t, 0.6, 0.85))
    if (delante && t < 0.8) {
      tiempo += dt
      const abre = Math.min(1, P.peso.a / 90)
      for (let i = 0; i < N; i++) {
        const [a, b, c] = semilla[i]
        const z = ((a + tiempo * 0.012 * (0.4 + b)) % 1) * 1.7
        pos[i * 3] = -0.34 + z * 0.5 + (b - 0.5) * (0.16 + abre * 0.7)
        pos[i * 3 + 1] = -0.95 + ((c + tiempo * 0.018 * (0.3 + a)) % 1) * 1.7
        pos[i * 3 + 2] = z
      }
      polvo.geometry.attributes.position.needsUpdate = true
      mov = true
    }
    // Fila de puertas
    const paso = alto ? 0.3 : 0.36
    fila.forEach((f, i) => {
      const k = i - g
      const cerca = 1 - entre(Math.abs(k), 0.05, 0.95)
      const viva = Math.max(cerca, i === sobre && Math.abs(k) > 0.5 ? 0.42 : 0)
      f.peso.meta = 74 - 68 * viva
      mov = f.peso.paso(dt) || mov
      const hueco = THREE.MathUtils.clamp(k, 0, 1)
      f.eje.position.set(
        (k < 0 ? k * (alto ? 0.1 : 0.13) : k * paso) + hueco * 0.72 - 0.2,
        0,
        FILA + (k > 0 ? (k - hueco) * 0.2 - hueco * 0.12 : k * 0.06) + 0.12 * cerca,
      )
      f.eje.rotation.y = rad(-f.peso.a)
      const luz = 0.62 + 0.38 * Math.max(0, Math.cos(rad(f.peso.a)))
      f.cara.color.setScalar(luz)
      f.canto.color.copy(f.color).multiplyScalar(0.92)
    })
    // Cámara
    const lejos = alto ? 1.72 : 1
    const dFila = alto ? 8.7 : 5.45
    const [cy, cz, my, desv, fz] = clave(t, [
      [0, 0.72, 6.1 * lejos, -0.34, -0.17, 0],
      [0.45, 0.6, 5.2 * lejos, -0.27, -0.08, 0],
      [0.68, 0.2, 2.6 * lejos, 0, 0, -1],
      [0.88, 0.1, -0.25, 0, alto ? 0 : -0.1, FILA],
      [1, 0.16, FILA + dFila, alto ? 0 : -0.02, alto ? 0 : -0.1, FILA],
    ])
    const z = t < 0.88 ? cz : Math.min(cz, Math.max(-0.25, FILA + dFila))
    c3.set(rm.x * 0.1, cy - rm.y * 0.03 * entre(t, 0.8, 1), z)
    cam.position.copy(c3)
    cam.lookAt(0, my, fz)
    if (alto) cam.setViewOffset(w, h, (0.14 * entre(t, 0.7, 0.95)) * w, (-0.02 * (1 - entre(t, 0.3, 0.6)) + 0.055 * entre(t, 0.7, 0.95)) * h, w, h)
    else cam.setViewOffset(w, h, desv * w, 0.012 * entre(t, 0.7, 0.95) * h, w, h)
    cam.updateProjectionMatrix()
    return mov
  }
  const c3 = new THREE.Vector3()

  function pinta(ahora: number) {
    id = 0
    const real = (ahora - ultimo) / 1000
    const dt = real > 0 && real < 0.5 ? Math.min(real, 0.12) : 0.016
    ultimo = ahora
    const q = (a: number, b: number, l: number) => THREE.MathUtils.damp(a, b, l, dt)
    t = q(t, tMeta, 9)
    g = q(g, gMeta, 8)
    rm.x = q(rm.x, raton.x, 5)
    rm.y = q(rm.y, raton.y, 5)
    empujon = q(empujon, 0, 1.6)
    if (menos) r.setPixelRatio(dpr) // borra el lienzo: solo justo antes de volver a pintar
    menos = false
    const mov = cuadro(dt)
    r.render(scene, cam)
    alPintar(t, g)
    lento = dt > 0.03 ? lento + 1 : Math.max(0, lento - 0.25)
    if (lento > 24 && dpr > 1) {
      dpr = Math.max(1, dpr - 0.35)
      menos = true
      lento = 0
    }
    if (mov || empujon > 0.1 || Math.abs(t - tMeta) + Math.abs(g - gMeta) > 0.0004 || Math.abs(rm.x - raton.x) + Math.abs(rm.y - raton.y) > 0.002) pedir()
  }
  function pedir() {
    if (!id && activo) id = requestAnimationFrame(pinta)
  }
  const medir = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    r.setSize(w, h, false)
    cam.aspect = w / h
    cuadro(0.001)
    r.render(scene, cam)
    pedir()
  }
  for (const f of fila) f.peso.a = 74
  P.peso.a = 6 // al cargar está casi cerrada: se abre sola hasta la rendija
  const ro = new ResizeObserver(medir)
  ro.observe(canvas)
  medir()

  const rayo = new THREE.Raycaster()
  const v2 = new THREE.Vector2()
  const v3 = new THREE.Vector3()
  return {
    progreso(nt: number, ng: number, ya = false) {
      tMeta = nt
      gMeta = ng
      if (ya) {
        t = nt
        g = ng
      }
      pedir()
    },
    puntero(x: number, y: number) {
      raton.x = x
      raton.y = y
      pedir()
    },
    sobre(i: number) {
      if (i !== sobre) {
        sobre = i
        pedir()
      }
    },
    /** Qué puerta de la fila hay bajo el cursor (coordenadas de -1 a 1). */
    cual(x: number, y: number) {
      if (t < 0.9) return -1
      rayo.setFromCamera(v2.set(x, -y), cam)
      const c = rayo.intersectObjects(fila.map((f) => f.malla))[0]
      return c ? (c.object.userData.i as number) : -1
    },
    /** Rectángulo en pantalla de una puerta, para que la ficha salga de ella. */
    caja(i: number): Caja {
      const xs: number[] = []
      const ys: number[] = []
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          fila[i].malla.localToWorld(v3.set((a * ANCHO) / 2, (b * ALTO) / 2, 0.025)).project(cam)
          xs.push(((v3.x + 1) / 2) * canvas.clientWidth)
          ys.push(((1 - v3.y) / 2) * canvas.clientHeight)
        }
      const x = Math.min(...xs)
      const y = Math.min(...ys)
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
    },
    empujar() {
      P.peso.v += 150
      empujon = 24
      pedir()
    },
    ver(b: boolean) {
      activo = b
      if (b) pedir()
    },
    parar() {
      activo = false
      cancelAnimationFrame(id)
      ro.disconnect()
      r.dispose()
      r.forceContextLoss()
    },
  }
}
export type Motor = Awaited<ReturnType<typeof crearMotor>>
