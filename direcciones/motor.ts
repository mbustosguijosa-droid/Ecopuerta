import * as THREE from 'three'
import {
  ALTO, ANCHO, GRUESO, cargarTexturas, crearCerco, crearHoja, materiales, type Diseno, type Materiales,
} from '../src/puerta/modelo'

export type Cual = 'plano' | 'luz' | 'enfilada'
type Punto = { x: number; y: number; visible: boolean }
export type Cuadro = { p: number; angulo: number; punto: (n: string) => Punto }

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

type Puerta = { raiz: THREE.Group; bis: THREE.Group; hoja: THREE.Group; cerco: THREE.Group; peso: Peso; signo: number; lado: number }
function puerta(d: Diseno, m: Materiales, haciaDentro: boolean): Puerta {
  const raiz = new THREE.Group()
  const bis = new THREE.Group()
  const { hoja, lado } = crearHoja(d, m)
  const z = haciaDentro ? -GRUESO / 2 : GRUESO / 2
  bis.position.set(-lado * (ANCHO / 2), 0, z)
  hoja.position.set(lado * (ANCHO / 2), 0, -z)
  bis.add(hoja)
  const cerco = crearCerco(d, m)
  if (haciaDentro) {
    // Galce del cerco: sin él la luz se colaría por el lado de las bisagras
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.05, ALTO + 0.05, 0.03), (cerco.children[0] as THREE.Mesh).material)
    g.position.set(-lado * (ANCHO / 2 + 0.022), 0.02, -GRUESO / 2 - 0.018)
    g.castShadow = true
    cerco.add(g)
  }
  raiz.add(bis, cerco)
  return { raiz, bis, hoja, cerco, peso: new Peso(), signo: haciaDentro ? lado : -lado, lado }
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

/** Lo que cada dirección pone en el mundo y cómo lo mueve. */
type Escena = {
  raiz: THREE.Group
  peso: Peso
  puntos: Record<string, THREE.Object3D>
  cuadro: (p: number, raton: { x: number; y: number }, dt: number, cam: THREE.PerspectiveCamera, ancho: number) => boolean
  empujar: () => void
}

export async function crearMotor(canvas: HTMLCanvasElement, alPintar: (c: Cuadro) => void) {
  const movil = matchMedia('(max-width: 767px)').matches
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  r.localClippingEnabled = true
  let dpr = Math.min(devicePixelRatio, movil ? 1.75 : 2)
  r.setPixelRatio(dpr)
  const scene = new THREE.Scene()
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

  const mats = materiales(await cargarTexturas(r.capabilities.getMaxAnisotropy()))
  const sol = (c: string, i: number, p: [number, number, number], caja = 2.6) => {
    const l = new THREE.DirectionalLight(c, i)
    l.position.set(...p)
    l.castShadow = true
    l.shadow.mapSize.setScalar(movil ? 1024 : 2048)
    Object.assign(l.shadow.camera, { left: -caja, right: caja, top: caja, bottom: -caja, near: 0.3, far: 14 })
    l.shadow.bias = -0.0004
    l.shadow.normalBias = 0.012
    l.shadow.radius = 5
    return l
  }
  const ancla = (padre: THREE.Object3D, x: number, y: number, z: number) => {
    const o = new THREE.Object3D()
    o.position.set(x, y, z)
    padre.add(o)
    return o
  }
  const suelo = (mat: THREE.Material, z0: number, z1: number) => {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(28, z0 - z1), mat)
    k.rotation.x = -Math.PI / 2
    k.position.set(0, -ALTO / 2 - 0.006, (z0 + z1) / 2)
    k.receiveShadow = true
    return k
  }

  // ---------- A. Del plano a la puerta ----------
  function plano(): Escena {
    const raiz = new THREE.Group()
    const TINTA = '#3b1a12'
    const ROJO = '#cf2e1c'
    scene.environmentIntensity = 0.55
    r.toneMappingExposure = 1.08
    const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const cortadas: THREE.Material[] = []
    const m = Object.fromEntries(
      Object.entries(mats).map(([k, v]) => {
        const c = v.clone()
        c.clippingPlanes = [corte]
        c.clipShadows = true
        c.side = THREE.DoubleSide
        cortadas.push(c)
        return [k, c]
      }),
    ) as unknown as Materiales
    const P = puerta({ modelo: 'Castellana', acabado: 'Pino y sapelli', tirador: 'Pomo dorado', bisagras: 'A la derecha' }, m, false)
    raiz.add(P.raiz)
    const linea = new THREE.LineBasicMaterial({ color: TINTA, transparent: true, opacity: 0.85 })
    for (const g of [P.hoja, P.cerco]) {
      const mallas: THREE.Mesh[] = []
      g.traverse((o) => o instanceof THREE.Mesh && mallas.push(o))
      for (const k of mallas) k.add(new THREE.LineSegments(new THREE.EdgesGeometry(k.geometry, 28), linea))
    }
    // Dibujo en el suelo: muro en planta, ejes, arco de apertura y sector barrido
    const y = -ALTO / 2 - 0.003
    const trazo = (pts: number[][], c = TINTA, o = 0.5) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([a, b]) => new THREE.Vector3(a, y, b))), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o }))
      raiz.add(l)
    }
    const b = ANCHO / 2 + 0.095
    for (const l of [-1, 1]) {
      trazo([[l * 9, 0.02], [l * b, 0.02], [l * b, -0.1], [l * 9, -0.1]], TINTA, 0.8)
      for (let i = 0; i < 60; i++) trazo([[l * (b + i * 0.14), -0.1], [l * (b + i * 0.14) + 0.12, 0.02]], TINTA, 0.28)
    }
    trazo([[ANCHO / 2, 5], [ANCHO / 2, -4]], TINTA, 0.25)
    trazo([[-7, ANCHO + 0.02], [7, ANCHO + 0.02]], TINTA, 0.25)
    const N = 120
    const plano2 = (g: THREE.BufferGeometry, o: number, alto: number, c = ROJO) => {
      const k = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }))
      k.rotation.x = -Math.PI / 2
      k.position.set(ANCHO / 2, y + alto, GRUESO / 2)
      raiz.add(k)
      return k
    }
    // En planta, la hoja cerrada mira a -x (180°) y se abre hacia +z (270°)
    plano2(new THREE.RingGeometry(ANCHO - 0.002, ANCHO + 0.002, N, 1, Math.PI, Math.PI / 2), 0.4, 0.001)
    const arco = plano2(new THREE.RingGeometry(ANCHO - 0.007, ANCHO + 0.007, N, 1, Math.PI, Math.PI / 2 + 0.35), 1, 0.002)
    const sector = plano2(new THREE.CircleGeometry(ANCHO, N, Math.PI, Math.PI / 2 + 0.35), 0.14, 0.0015)
    // Nivel rojo: hasta aquí ya es madera
    const w = ANCHO / 2 + 0.16
    const nivel = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([[-w - 0.5, 0.06, w + 0.5, 0.06]].flatMap(([a, z, c, z2]) => [new THREE.Vector3(a, 0, z), new THREE.Vector3(c, 0, z2)])),
      new THREE.LineBasicMaterial({ color: ROJO }),
    )
    raiz.add(nivel)
    const mSombra = new THREE.ShadowMaterial({ color: TINTA, opacity: 0.26 })
    raiz.add(suelo(mSombra, 6, 0))
    const wm = muro(mSombra)
    raiz.add(wm)
    const dentro = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO + 0.06, ALTO + 0.05), new THREE.MeshBasicMaterial({ color: ROJO, toneMapped: false }))
    dentro.position.set(0, 0.012, -0.095)
    raiz.add(dentro)
    const s = sol('#fff4e6', 3.1, [-2.4, 3.6, 3.6])
    const rell = new THREE.DirectionalLight('#e4ecff', 0.7)
    rell.position.set(4, 1, 3)
    raiz.add(s, s.target, rell)
    return {
      raiz,
      peso: P.peso,
      puntos: {
        mano: ancla(P.hoja, -ANCHO / 2, -ALTO / 2, 0.02),
        nivel: ancla(nivel, w + 0.5, 0, 0.06),
        arriba: ancla(raiz, -ANCHO / 2 - 0.2, ALTO / 2, 0),
        abajo: ancla(raiz, -ANCHO / 2 - 0.2, -ALTO / 2, 0),
      },
      cuadro(p, raton, dt, c, asp) {
        const [ab] = clave(p, [[0, 34], [0.06, 34], [0.42, 0], [0.54, 0], [0.82, 112]])
        P.peso.meta = ab + raton.x * 16 * (1 - entre(p, 0.2, 0.45))
        const mov = P.peso.paso(dt)
        P.bis.rotation.y = P.signo * rad(P.peso.a)
        const [h] = clave(p, [[0, -0.1], [0.08, 0.02], [0.44, 1.2]])
        corte.constant = h
        nivel.position.y = h
        ;(nivel.material as THREE.LineBasicMaterial).visible = h < 1.12
        linea.opacity = 0.85 * (1 - entre(p, 0.42, 0.56))
        linea.visible = linea.opacity > 0.01
        dentro.visible = p > 0.5
        const t = Math.max(0, Math.min(1, P.peso.a / 110))
        arco.geometry.setDrawRange(0, Math.round(t * N) * 6)
        sector.geometry.setDrawRange(0, Math.round(t * N) * 3)
        const f = asp < 1 ? 1.84 - 0.42 * entre(p, 0.2, 0.5) : 1
        const [cx, cy, cz, my, mz] = clave(p, [
          [0, -1.75, 1.95, 4.7, -0.06, 0.22], [0.26, -0.9, 1.3, 4.7, -0.02, 0.1], [0.52, 0, 0.02, 4.6, 0, 0], [0.6, 0, 0, 4.4, 0, 0], [1, 0.02, 0, 0.18, 0, -1],
        ])
        c.fov = 30
        c.position.set(cx * f * 0.9 + raton.x * 0.1, cy * (asp < 1 ? 1.2 : 1), cz * f)
        c.lookAt(0, my, mz)
        const dv = asp > 1 ? 0.035 * (1 - entre(p, 0.2, 0.5)) : 0
        if (dv) c.setViewOffset(canvas.clientWidth, canvas.clientHeight, dv * canvas.clientWidth, 0, canvas.clientWidth, canvas.clientHeight)
        else if (asp < 1) c.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, -0.05 * (1 - entre(p, 0.25, 0.5)) * canvas.clientHeight, canvas.clientWidth, canvas.clientHeight)
        else c.clearViewOffset()
        return mov
      },
      empujar() { P.peso.v += 190 },
    }
  }

  // ---------- B. La luz por la rendija ----------
  function luz(): Escena {
    const raiz = new THREE.Group()
    scene.environmentIntensity = 0.13
    r.toneMappingExposure = 1.1
    const P = puerta({ modelo: 'Clásica', acabado: 'Sapelli', tirador: 'Pomo dorado', bisagras: 'A la derecha' }, mats, true)
    raiz.add(P.raiz)
    // Revoco con grano
    const g = document.createElement('canvas')
    g.width = g.height = 512
    const x = g.getContext('2d')!
    const id = x.createImageData(512, 512)
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 110 + Math.random() * 60
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v
      id.data[i + 3] = 255
    }
    x.putImageData(id, 0, 0)
    const grano = new THREE.CanvasTexture(g)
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
    const mFuera = new THREE.MeshBasicMaterial({ color: '#e9b96f', toneMapped: false })
    raiz.add(suelo(mFuera, -0.12, -3.3))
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
    const cielo = new THREE.MeshBasicMaterial({ color: '#f7d79c', toneMapped: false })
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), cielo)
    fondo.position.set(0, 2, -3.2)
    raiz.add(fondo)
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
    return {
      raiz,
      peso: P.peso,
      puntos: { mano: ancla(P.hoja, -ANCHO / 2 + 0.05, 0.02, 0.1) },
      cuadro(p, raton, dt, c, asp) {
        const [ab] = clave(p, [[0, 24], [0.18, 40], [0.62, 84], [0.88, 112]])
        P.peso.meta = ab
        const mov = P.peso.paso(dt)
        P.bis.rotation.y = P.signo * rad(P.peso.a)
        const f = asp < 1 ? 1.72 : 1
        const [cy, cz, my, desv] = clave(p, [[0, 0.72, 6.1, -0.34, -0.17], [0.5, 0.6, 5.2, -0.27, -0.08], [0.68, 0.2, 3, 0, 0], [1, 0.05, -0.35, 0.05, 0]])
        mFuera.color.set('#e9b96f').lerp(cielo.color, entre(p, 0.62, 0.92))
        candil.position.set(raton.x * 1.5 * (asp < 1 ? 0.5 : 1), -raton.y * 0.95 + 0.1, 0.62)
        candil.intensity = 1.5 * (1 - entre(p, 0.6, 0.85))
        c.fov = 30
        c.position.set(raton.x * 0.1, cy, cz * f)
        c.lookAt(0, my, -2 * entre(p, 0.6, 1))
        const w = canvas.clientWidth
        const h = canvas.clientHeight
        if (asp > 1 && desv) c.setViewOffset(w, h, desv * w, 0, w, h)
        else if (asp < 1) c.setViewOffset(w, h, 0, -0.02 * (1 - entre(p, 0.3, 0.6)) * h, w, h)
        else c.clearViewOffset()
        return mov
      },
      empujar() { P.peso.v += 150 },
    }
  }

  // ---------- C. La enfilada ----------
  function enfilada(): Escena {
    const raiz = new THREE.Group()
    scene.environmentIntensity = 0.5
    r.toneMappingExposure = 1.12
    const PASO = 4.7
    const D: Diseno[] = [
      { modelo: 'Castellana', acabado: 'Pino y sapelli', tirador: 'Pomo dorado', bisagras: 'A la derecha' },
      { modelo: 'Clásica', acabado: 'Sapelli', tirador: 'Pomo dorado', bisagras: 'A la izquierda' },
      { modelo: 'Lisa', acabado: 'Nogal', tirador: 'Tirador de acero', bisagras: 'A la derecha' },
      { modelo: 'Castellana', acabado: 'Pino y sapelli', tirador: 'Manilla negra', bisagras: 'A la izquierda' },
    ]
    const TONO = ['#0a5a3b', '#084c31', '#064029', '#053522']
    const salas = D.map((d, i) => {
      const P = puerta(d, mats, true)
      const laca = new THREE.MeshPhysicalMaterial({ color: TONO[i], roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.7 })
      // El cerco va lacado del color de la sala: solo la hoja es madera
      P.cerco.traverse((o) => { if (o instanceof THREE.Mesh) o.material = laca })
      P.raiz.position.z = -i * PASO
      P.raiz.add(muro(laca))
      const s = suelo(laca, i ? PASO - 0.12 : 8, -0.12)
      P.raiz.add(s)
      raiz.add(P.raiz)
      P.peso.a = [64, 50, 40, 24][i]
      return P
    })
    const FIN = '#f0c878'
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.MeshBasicMaterial({ color: FIN, toneMapped: false }))
    fondo.position.set(0, 2, -3 * PASO - 2.2)
    raiz.add(fondo)
    const s = sol('#fff3dc', 2.9, [-2.2, 3.4, 3.8], 3.4)
    const rell = new THREE.DirectionalLight('#eafff0', 0.6)
    rell.position.set(4, 1, 3)
    raiz.add(s, s.target, rell)
    return {
      raiz,
      peso: salas[0].peso,
      puntos: {},
      cuadro(p, raton, dt, c, asp) {
        const lejos = 4.6
        // Se detiene delante de cada puerta y luego la cruza
        const fr = [[0, lejos]]
        for (let i = 1; i < 4; i++) fr.push([i * 0.25 - 0.015, -(i - 1) * PASO - 0.62], [i * 0.25 + 0.035, -(i - 1) * PASO - 0.75])
        fr.push([1, -3 * PASO - 1.1])
        const [z] = clave(p, fr)
        let mov = false
        salas.forEach((P, i) => {
          const d = z + i * PASO
          const base = [58, 44, 34, 24][i]
          P.peso.meta = base + (104 - base) * (1 - entre(d, 0.75, 2.5)) + (i === 0 ? raton.x * 10 : 0)
          mov = P.peso.paso(dt) || mov
          // Nunca se cruza una puerta a medio abrir, por rápido que se baje
          P.peso.a = Math.max(P.peso.a, 102 * (1 - entre(d, 0.35, 1.5)))
          P.bis.rotation.y = P.signo * rad(P.peso.a)
          P.raiz.visible = d > -1.3
        })
        s.position.z = z - 0.4
        s.target.position.z = z - 4.2
        c.fov = asp < 1 ? 57 : 34
        if (asp < 1) c.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, 0.045 * canvas.clientHeight, canvas.clientWidth, canvas.clientHeight)
        else c.clearViewOffset()
        c.position.set(raton.x * 0.09, 0.04 - raton.y * 0.05, z)
        c.lookAt(raton.x * 0.02, 0, z - 6)
        return mov
      },
      empujar() { for (const [i, P] of salas.entries()) setTimeout(() => { P.peso.v += 150; pedir() }, i * 110) },
    }
  }

  const fabrica = { plano, luz, enfilada }
  let e: Escena | null = null
  let meta = 0
  let p = 0
  const raton = { x: 0, y: 0 }
  const rm = { x: 0, y: 0 }
  let id = 0
  let ultimo = 0
  let activo = true
  let lento = 0
  let menos = false
  const v = new THREE.Vector3()
  const punto = (n: string): Punto => {
    const o = e!.puntos[n]
    o.getWorldPosition(v).project(cam)
    return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight, visible: v.z < 1 }
  }
  function pinta(ahora: number) {
    id = 0
    if (!e) return
    const real = (ahora - ultimo) / 1000
    const dt = real > 0 && real < 0.5 ? Math.min(real, 0.12) : 0.016
    ultimo = ahora
    const q = (a: number, b: number, l: number) => THREE.MathUtils.damp(a, b, l, dt)
    p = q(p, meta, 9)
    rm.x = q(rm.x, raton.x, 5)
    rm.y = q(rm.y, raton.y, 5)
    if (menos) r.setPixelRatio(dpr) // borra el lienzo: solo justo antes de volver a pintar
    menos = false
    const mov = e.cuadro(p, rm, dt, cam, cam.aspect)
    cam.updateProjectionMatrix()
    r.render(scene, cam)
    alPintar({ p, angulo: e.peso.a, punto })
    lento = dt > 0.03 ? lento + 1 : Math.max(0, lento - 0.25)
    if (lento > 24 && dpr > 1) {
      dpr = Math.max(1, dpr - 0.35)
      menos = true
      lento = 0
    }
    if (mov || Math.abs(p - meta) > 0.0002 || Math.abs(rm.x - raton.x) + Math.abs(rm.y - raton.y) > 0.002) pedir()
  }
  function pedir() {
    if (!id && activo && e) id = requestAnimationFrame(pinta)
  }
  const medir = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    r.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    if (e) r.render(scene, cam)
    pedir()
  }
  const ro = new ResizeObserver(medir)
  ro.observe(canvas)

  return {
    poner(c: Cual) {
      if (e) {
        e.raiz.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.geometry.dispose() })
        scene.remove(e.raiz)
      }
      cam.clearViewOffset()
      raton.x = raton.y = 0
      p = meta = 0
      e = fabrica[c]()
      scene.add(e.raiz)
      medir()
      // La primera imagen ya está en reposo, sin tirón inicial
      for (let i = 0; i < 90; i++) e.cuadro(0, rm, 0.033, cam, cam.aspect)
      pedir()
    },
    progreso(x: number, ya = false) { meta = x; if (ya) p = x; pedir() },
    puntero(x: number, y: number) { raton.x = x; raton.y = y; pedir() },
    empujar() { e?.empujar(); pedir() },
    ver(b: boolean) { activo = b; if (b) pedir() },
    parar() {
      activo = false
      cancelAnimationFrame(id)
      ro.disconnect()
      e = null
      r.dispose()
      r.forceContextLoss()
    },
  }
}
export type Motor = Awaited<ReturnType<typeof crearMotor>>
