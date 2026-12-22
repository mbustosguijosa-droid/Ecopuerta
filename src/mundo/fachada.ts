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

/** La casa al anochecer: portal rehundido, listones con luz, tablas a los lados, escalón y maceteros. */
export function crearFachada(vetas: THREE.Texture, W: number, H: number, colores: { pared: string; tabla: string; suelo: string; luz: string }) {
  const g = new THREE.Group()
  const est = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const mPared = est(colores.pared, 0.82)
  const mTabla = est(colores.tabla, 0.74)
  const mSuelo = est(colores.suelo, 0.62)
  const mNegro = est('#14191b', 0.5, 0.3)
  // La veta de la madera da relieve a las tablas
  mTabla.bumpMap = vetas
  mTabla.bumpScale = 1.4
  const pon = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const q = new THREE.Mesh(geo, m)
    q.position.set(x, y, z)
    q.castShadow = q.receiveShadow = true
    g.add(q)
    return q
  }
  const caja = (w: number, h: number, f: number, r = 0.006) => new RoundedBoxGeometry(w, h, f, 2, r)
  const FON = 0.78 // lo que se mete el portal
  const AN = 1.72 // medio ancho del portal
  const AL = 3.05

  // Pared del portal, con el hueco de la puerta
  const mW = W / 2 + 0.032
  for (const s of [-1, 1]) {
    pon(new THREE.BoxGeometry(AN - mW, AL, 0.16), mPared, s * (mW + (AN - mW) / 2), AL / 2, -0.09)
    // Entrecalles finas: paneles grandes y juntas en sombra
    for (const y of [0.78, 1.56, 2.34]) pon(new THREE.BoxGeometry(AN - mW, 0.007, 0.004), mNegro, s * (mW + (AN - mW) / 2), y, -0.0095).castShadow = false
    pon(caja(0.1, AL, FON + 0.1), mTabla, s * (AN + 0.05), AL / 2, FON / 2)
  }
  pon(new THREE.BoxGeometry(mW * 2, AL - H - 0.03, 0.16), mPared, 0, H + 0.03 + (AL - H - 0.03) / 2, -0.09)
  pon(caja(AN * 2 + 0.2, 0.14, FON + 0.3), mTabla, 0, AL + 0.07, FON / 2 + 0.05)

  // Celosías iluminadas a los dos lados de la puerta
  const mLuz = new THREE.MeshBasicMaterial({ map: halo([[0, '#8a4a1c'], [0.16, '#ffc27a'], [0.5, '#ffd9a0'], [0.84, '#ffbd70'], [1, '#7a3f17']], 4, 256, true), toneMapped: false })
  const listones: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const x = s * (mW + 0.52)
    const q = pon(new THREE.PlaneGeometry(0.36, 2.2), mLuz, x, 1.24, 0.004)
    q.castShadow = q.receiveShadow = false
    for (let i = 0; i < 7; i++) listones.push(caja(0.021, 2.26, 0.055, 0.003).translate(x - 0.18 + i * 0.06, 1.24, 0.035))
    listones.push(caja(0.42, 0.035, 0.07, 0.004).translate(x, 2.375, 0.035), caja(0.42, 0.035, 0.07, 0.004).translate(x, 0.105, 0.035))
  }
  pon(mergeGeometries(listones)!, mNegro)

  // Tablas horizontales de la casa
  const tablas: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
    const b = caja(5.4, 0.158, 0.035, 0.005)
    const uv = b.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setXY(k, b.attributes.position.getY(k) * 1.6 + i * 0.31, b.attributes.position.getX(k) * 0.5 + i * 0.17)
    tablas.push(b.translate(s * (AN + 0.1 + 2.7), 0.09 + i * 0.166, FON))
  }
  pon(mergeGeometries(tablas)!, mTabla)

  // Escalón, suelo y felpudo
  pon(caja(AN * 2 + 0.9, 0.16, 2.1, 0.012), mSuelo, 0, -0.08, 1.02)
  pon(caja(AN * 2 + 1.9, 0.14, 1.5, 0.012), mSuelo, 0, -0.23, 2.0)
  const calle = pon(new THREE.PlaneGeometry(30, 14), est('#0d1417', 0.55), 0, -0.3, 6)
  calle.rotation.x = -Math.PI / 2
  pon(caja(1.05, 0.018, 0.56, 0.008), est('#1a1d1d', 1), 0, 0.009, 0.62)

  // Boj en maceteros: hojas de verdad, con su tamaño y su giro
  const hoja = new THREE.CircleGeometry(0.021, 5).scale(0.72, 1.25, 1)
  const mHoja = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, side: THREE.DoubleSide })
  const NH = 2600
  const bolas: [number, number, number, number][] = [[-1.42, 0.79, 1.2, 0.33], [1.42, 0.79, 1.2, 0.33], [-2.28, 0.42, 1.72, 0.44], [2.28, 0.42, 1.72, 0.44]]
  const hojas = new THREE.InstancedMesh(hoja, mHoja, NH * bolas.length)
  const o = new THREE.Object3D()
  const col = new THREE.Color()
  let n = 0
  let s = 3
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (const [x, y, z, r] of bolas) {
    pon(new THREE.IcosahedronGeometry(r * 0.88, 3), est('#0b1a12', 1), x, y, z)
    pon(caja(r * 1.45, y - r * 0.55 + 0.3, r * 1.45, 0.012), mNegro, x, (y - r * 0.55 - 0.3) / 2, z)
    for (let i = 0; i < NH; i++) {
      const a = Math.acos(1 - 2 * azar())
      const b = azar() * Math.PI * 2
      const k = r * (0.9 + azar() * 0.13)
      o.position.set(x + k * Math.sin(a) * Math.cos(b), y + k * Math.cos(a), z + k * Math.sin(a) * Math.sin(b))
      o.lookAt(x + (o.position.x - x) * 3, y + (o.position.y - y) * 3 + 0.4, z + (o.position.z - z) * 3)
      o.rotateX(azar() * 1.5 - 0.75)
      o.rotateY(azar() * 1.5 - 0.75)
      o.scale.setScalar(0.7 + azar() * 0.6)
      o.updateMatrix()
      hojas.setMatrixAt(n, o.matrix)
      hojas.setColorAt(n++, col.setHSL(0.36 + azar() * 0.05, 0.36, 0.1 + azar() * 0.13))
    }
  }
  hojas.receiveShadow = true
  g.add(hojas)

  // Luz: dos focos del techo que rozan la pared y el resplandor de las celosías
  const focos = [-1, 1].map((k) => {
    const f = new THREE.SpotLight(colores.luz, 26, 5, 0.62, 0.75, 1.7)
    f.position.set(k * 0.98, AL - 0.06, 0.42)
    f.target.position.set(k * 0.86, 0, 0.05)
    g.add(f, f.target)
    pon(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24), new THREE.MeshBasicMaterial({ color: '#ffe9c4', toneMapped: false }), k * 0.98, AL - 0.008, 0.42)
    return f
  })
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
  return { g, luces: [...focos, frente, ...calida] }
}
