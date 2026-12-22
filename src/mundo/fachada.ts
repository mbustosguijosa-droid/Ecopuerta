import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Halo suave para luces, sombras de contacto y resplandores. */
export function halo(paradas: [number, string][], w = 256, h = 256, caja = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')!
  const g = caja ? x.createLinearGradient(0, 0, 0, h) : x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) / 2)
  for (const [k, v] of paradas) g.addColorStop(k, v)
  x.fillStyle = g
  x.fillRect(0, 0, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Sombra o luz blanda con forma de caja redondeada: `r` es cuánto se difumina el borde (0..1). */
export function mancha(r: number, color: string, fuerza: number) {
  const N = 64
  const d = new Uint8Array(N * N * 4)
  const c = new THREE.Color(color).convertLinearToSRGB()
  const s = (x: number) => { const q = Math.min(1, Math.max(0, (1 - Math.abs(x)) / r)); return q * q * (3 - 2 * q) }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d.set([c.r * 255, c.g * 255, c.b * 255, 255 * fuerza * s((i / (N - 1)) * 2 - 1) * s((j / (N - 1)) * 2 - 1)], (j * N + i) * 4)
  const t = new THREE.DataTexture(d, N, N)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

const une = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!

/** La casa al anochecer: portal rehundido, listones con luz, tablas a los lados, escalón y maceteros. */
export function crearFachada(vetas: THREE.Texture, W: number, H: number, colores: { pared: string; tabla: string; metal: string; suelo: string; calle: string; luz: string }) {
  const g = new THREE.Group()
  // Lo que se ve va aparte de las luces: así se puede quitar del reflejo sin cambiar los sombreadores
  const malla = new THREE.Group()
  g.add(malla)
  const est = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, dithering: true })
  const mPared = est(colores.pared, 0.82)
  const mTabla = est('#ffffff', 0.72)
  const mSuelo = est(colores.suelo, 0.85)
  const mMetal = est(colores.metal, 0.5, 0.3)
  // Ninguna zona grande baja a negro: un fondo petróleo parejo
  for (const [m, k] of [[mPared, 0.5], [mTabla, 0.52], [mMetal, 0.36], [mSuelo, 0.4]] as const) m.emissive.set('#0b2f3c').multiplyScalar(k)
  // Tablas pintadas del color de la casa: la veta solo se adivina
  mTabla.vertexColors = true
  mTabla.bumpMap = vetas
  mTabla.bumpScale = 0.5
  mTabla.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.84,1.16,texture2D(bumpMap,vBumpMapUv).b);') }
  const pon = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const q = new THREE.Mesh(geo, m)
    q.position.set(x, y, z)
    q.castShadow = q.receiveShadow = true
    malla.add(q)
    return q
  }
  const caja = (w: number, h: number, f: number, r = 0.006) => new RoundedBoxGeometry(w, h, f, 2, r)
  let semilla = 3
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  const FON = 0.78 // lo que se mete el portal
  const AN = 1.72 // medio ancho del portal
  const AL = 3.05

  // Pared del portal, de una pieza, con el hueco de la puerta
  const mW = W / 2 + 0.032
  const pared = new THREE.Shape([[-AN, 0], [-mW, 0], [-mW, H + 0.03], [mW, H + 0.03], [mW, 0], [AN, 0], [AN, AL], [-AN, AL]].map(([a, b]) => new THREE.Vector2(a, b)))
  pon(new THREE.ExtrudeGeometry(pared, { depth: 0.16, bevelEnabled: false }), mPared, 0, 0, -0.17)
  // Entrecalles finas: paneles grandes y juntas en sombra
  const juntas = [-1, 1].flatMap((s) => [0.78, 1.56, 2.34].map((y) => new THREE.BoxGeometry(AN - mW, 0.007, 0.004).translate(s * (mW + (AN - mW) / 2), y, -0.0095)))
  pon(une(juntas), est('#082029', 1)).castShadow = false

  // Celosías iluminadas a los dos lados de la puerta
  const mLuz = new THREE.MeshBasicMaterial({ map: halo([[0, '#a8683c'], [0.16, '#ffc27a'], [0.5, '#ffd9a0'], [0.84, '#ffbd70'], [1, '#9c5f36']], 4, 256, true), toneMapped: false })
  const listones: THREE.BufferGeometry[] = []
  const placas: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const x = s * (mW + 0.52)
    placas.push(new THREE.PlaneGeometry(0.36, 2.2).translate(x, 1.24, 0.004))
    for (let i = 0; i < 7; i++) listones.push(caja(0.021, 2.26, 0.055, 0.003).translate(x - 0.18 + i * 0.06, 1.24, 0.035))
    listones.push(caja(0.42, 0.035, 0.07, 0.004).translate(x, 2.375, 0.035), caja(0.42, 0.035, 0.07, 0.004).translate(x, 0.105, 0.035))
  }
  const luz = pon(une(placas), mLuz)
  luz.castShadow = luz.receiveShadow = false
  pon(une(listones), mMetal)

  // Tablas horizontales de la casa, cada una con su tono; jambas y alero, del mismo color
  const tinte = new THREE.Color()
  const tablas: THREE.BufferGeometry[] = []
  const tabla = (b: THREE.BufferGeometry, k: number) => {
    const c = tinte.set(colores.tabla).multiplyScalar(k).toArray()
    const n = b.attributes.position.count
    b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3))
    tablas.push(b)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const b = caja(5.4, 0.158, 0.035, 0.007)
      const uv = b.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, b.attributes.position.getY(k) * 0.9 + i * 0.31, b.attributes.position.getX(k) * 0.22 + i * 0.17)
      tabla(b.translate(s * (AN + 0.1 + 2.7), 0.09 + i * 0.166, FON), 0.88 + azar() * 0.24)
    }
    // Un fondo detrás, para que por las juntas no se vea el interior
    tabla(new THREE.BoxGeometry(5.4, 4.2, 0.02).translate(s * (AN + 0.1 + 2.7), 2, FON - 0.03), 0.3)
    tabla(caja(0.1, AL, FON + 0.1).translate(s * (AN + 0.05), AL / 2, FON / 2), 0.95)
  }
  tabla(caja(AN * 2 + 0.2, 1.4, FON + 0.3).translate(0, AL + 0.7, FON / 2 + 0.05), 0.95)
  pon(une(tablas), mTabla)

  // Escalón, suelo y felpudo
  pon(une([caja(AN * 2 + 0.9, 0.16, 2.1, 0.012).translate(0, -0.08, 1.02), caja(AN * 2 + 1.9, 0.14, 1.5, 0.012).translate(0, -0.23, 2.0)]), mSuelo)
  const calle = pon(new THREE.PlaneGeometry(30, 14), est(colores.calle, 0.55), 0, -0.3, 6)
  calle.rotation.x = -Math.PI / 2
  pon(caja(1.05, 0.012, 0.56, 0.005), est('#0b2c38', 1), 0, 0.006, 0.62)

  // Boj en maceteros. Cada hoja es un óvalo doblado por su nervio, con el tamaño y el giro que le toque
  const hoja = new THREE.BufferGeometry()
  hoja.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, -0.42, -0.25, 0.16, -0.36, 0.45, 0.13, 0, 1, -0.12, 0.36, 0.45, 0.13, 0.42, -0.25, 0.16, 0, 0.1, 0].map((q) => q * 0.021), 3))
  hoja.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0].map((_, i, l) => l[i - (i % 3) + [0, 2, 1][i % 3]]))
  hoja.computeVertexNormals()
  const mHoja = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, side: THREE.DoubleSide, dithering: true })
  const bolas: [number, number, number, number][] = [[-1.42, 0.79, 1.2, 0.33], [1.42, 0.79, 1.2, 0.33], [-2.28, 0.42, 1.72, 0.44], [2.28, 0.42, 1.72, 0.44]]
  const cuantas = bolas.map(([, , , r]) => Math.round(14000 * r * r))
  const hojas = new THREE.InstancedMesh(hoja, mHoja, cuantas.reduce((a, b) => a + b))
  const o = new THREE.Object3D()
  const col = new THREE.Color()
  const nucleos: THREE.BufferGeometry[] = []
  const tiestos: THREE.BufferGeometry[] = []
  const pies: THREE.BufferGeometry[] = []
  let n = 0
  bolas.forEach(([x, y, z, r], b0) => {
    // La mata no es una esfera: unas ramas salen más que otras
    const bulto = (a: number, b: number) => 1 + 0.035 * Math.sin(a * 5 + b0) * Math.cos(b * 4 + b0 * 2) + 0.025 * Math.sin(b * 9 + a * 7)
    nucleos.push(new THREE.IcosahedronGeometry(r * 0.86, 3).translate(x, y, z))
    const suelo = z > 1.5 ? -0.16 : 0
    const alto = y - r * 0.55 - suelo
    tiestos.push(caja(r * 1.45, alto, r * 1.45, 0.012).translate(x, suelo + alto / 2, z), caja(r * 1.5, 0.05, r * 1.5, 0.01).translate(x, suelo + alto - 0.02, z))
    pies.push(new THREE.PlaneGeometry(r * 2.1, r * 2.1).rotateX(-Math.PI / 2).translate(x, suelo + 0.003, z))
    for (let i = 0; i < cuantas[b0]; i++) {
      const a = Math.acos(1 - 2 * azar())
      const b = azar() * Math.PI * 2
      const hondo = azar() ** 1.6 // 0 en la punta de la rama, 1 dentro de la mata
      const k = r * bulto(a, b) * (1.03 - hondo * 0.15)
      o.position.set(x + k * Math.sin(a) * Math.cos(b), y + k * Math.cos(a), z + k * Math.sin(a) * Math.sin(b))
      o.lookAt(x + (o.position.x - x) * 3, y + (o.position.y - y) * 3 + 0.25, z + (o.position.z - z) * 3)
      o.rotateZ(azar() * 6.28)
      o.rotateX(-0.25 - azar() * 0.85)
      o.scale.setScalar(0.95 + azar() * 0.6)
      o.updateMatrix()
      hojas.setMatrixAt(n, o.matrix)
      // Brotes claros fuera, sombra dentro
      hojas.setColorAt(n++, col.setHSL(0.39 + hondo * 0.05 - azar() * 0.05, 0.3 + azar() * 0.12, (0.23 + azar() * 0.09) * (1 - hondo * 0.6)))
    }
  })
  pon(une(nucleos), est('#1c4136', 1))
  pon(une(tiestos), mMetal)
  hojas.receiveShadow = true
  malla.add(hojas)

  // Donde algo toca el suelo, la luz no llega
  pies.push(new THREE.PlaneGeometry(AN * 2.1, 0.5).rotateX(-Math.PI / 2).translate(0, 0.0025, 0))
  const roce = pon(une(pies), new THREE.MeshBasicMaterial({ map: mancha(0.85, '#04161d', 0.6), transparent: true, depthWrite: false, toneMapped: false }))
  roce.castShadow = roce.receiveShadow = false

  // Luz: dos focos del techo que rozan la pared y el resplandor de las celosías
  const focos = [-1, 1].map((k) => {
    const f = new THREE.SpotLight(colores.luz, 26, 5, 0.62, 0.75, 1.7)
    f.position.set(k * 0.98, AL - 0.06, 0.42)
    f.target.position.set(k * 0.86, 0, 0.05)
    g.add(f, f.target)
    return f
  })
  const bocas = pon(une([-1, 1].map((k) => new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24).translate(k * 0.98, AL - 0.008, 0.42))), new THREE.MeshBasicMaterial({ color: '#ffe9c4', toneMapped: false }))
  bocas.castShadow = false
  const frente = new THREE.SpotLight(colores.luz, 58, 9, 0.36, 0.9, 1.5)
  frente.position.set(-1.15, 3.0, 3.6)
  frente.target.position.set(0, 1.0, 0)
  frente.castShadow = true
  frente.shadow.mapSize.setScalar(2048)
  frente.shadow.camera.near = 1.5
  frente.shadow.camera.far = 6.5
  frente.shadow.bias = -0.0003
  frente.shadow.normalBias = 0.012
  frente.shadow.radius = 5
  g.add(frente, frente.target)
  const calida = [-1, 1].map((k) => {
    const p = new THREE.PointLight('#ffac5c', 1.7, 2.6, 1.8)
    p.position.set(k * (mW + 0.52), 1.2, 0.34)
    g.add(p)
    return p
  })
  return { g, malla, frente, luces: [...focos, frente, ...calida] }
}
