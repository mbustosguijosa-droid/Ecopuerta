import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { halo } from './fachada'
import { espiga } from './materiales'

/** De una puerta a la siguiente, y dónde está la primera. */
export const PASO = new THREE.Vector3(1.42, 0, -2.15)
export const ORIGEN = new THREE.Vector3(0.62, 0, -6.7)
export const sitio = (i: number, v = new THREE.Vector3()) => v.copy(PASO).multiplyScalar(i).add(ORIGEN)
const LARGO = PASO.length()
const DETRAS = 1.75

/** Una galería larga: la pared acompaña a la fila y cada puerta tiene su hornacina, que se enciende al llegar. */
export function crearSala(vetas: THREE.Texture, aniso: number, n: number, salas: [string, string][], luz: string) {
  const g = new THREE.Group()
  const muro = new THREE.Group()
  muro.rotation.y = Math.atan2(-PASO.z, PASO.x)
  const nx = new THREE.Vector3(Math.sin(muro.rotation.y), 0, Math.cos(muro.rotation.y))
  muro.position.copy(ORIGEN).addScaledVector(nx, -DETRAS)
  g.add(muro)
  const A = 3, B = 7
  const total = A + n + B
  const color = (i: number, k: 0 | 1) => new THREE.Color(salas[Math.min(salas.length - 1, Math.max(0, i))][k])

  // Un tramo de pared con su arco
  const R = 0.72, HR = 2.02, AL = 4.6
  const forma = new THREE.Shape([[-LARGO / 2, 0], [LARGO / 2, 0], [LARGO / 2, AL], [-LARGO / 2, AL]].map(([a, b]) => new THREE.Vector2(a, b)))
  const arco = new THREE.Path()
  arco.moveTo(-R, 0.09)
  arco.lineTo(-R, HR)
  arco.absarc(0, HR, R, Math.PI, 0, true)
  arco.lineTo(R, 0.09)
  arco.lineTo(-R, 0.09)
  forma.holes.push(arco)
  const mMuro = new THREE.MeshStandardMaterial({ roughness: 0.94 })
  const repite = (geo: THREE.BufferGeometry, m: THREE.Material, sombra = true) => {
    const q = new THREE.InstancedMesh(geo, m, total)
    const M = new THREE.Matrix4()
    for (let i = 0; i < total; i++) {
      q.setMatrixAt(i, M.makeTranslation((i - A) * LARGO, 0, 0))
      q.setColorAt(i, color(i - A, 0))
    }
    q.receiveShadow = true
    q.castShadow = sombra
    q.frustumCulled = false
    muro.add(q)
    return q
  }
  repite(new THREE.ShapeGeometry(forma, 40), mMuro, false)

  // El grueso de la hornacina
  const P = 0.34
  const borde = arco.getSpacedPoints(90)
  const v = borde.flatMap((q) => [q.x, q.y, 0, q.x, q.y, -P])
  const caras = borde.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3])
  const canto = new THREE.BufferGeometry()
  canto.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  canto.setIndex(caras)
  canto.computeVertexNormals()
  repite(canto, new THREE.MeshStandardMaterial({ roughness: 0.94, side: THREE.DoubleSide }), false)

  // Fondo con luz escondida: más clara arriba y en los bordes
  const mFondo = new THREE.MeshBasicMaterial({ map: halo([[0, '#ffe9d2'], [0.2, '#ffc99a'], [0.6, '#b97a4c'], [1, '#4d2f1d']], 8, 256, true) })
  const fondo = repite(new THREE.PlaneGeometry(R * 2 + 0.04, HR + R + 0.02).translate(0, (HR + R) / 2 + 0.05, -P + 0.002), mFondo, false)

  // Molduras y zócalo de cada tramo
  const liston = (w: number, h: number, x: number, y: number, z = 0.012, f = 0.024) => new RoundedBoxGeometry(w, h, f, 2, 0.008).translate(x, y, z)
  const mold: THREE.BufferGeometry[] = [liston(LARGO, 0.02, 0, 0.17, 0.02, 0.04), liston(LARGO, 0.17, 0, 0.085, 0.014, 0.028)]
  const aro = new THREE.Path()
  aro.moveTo(-R - 0.075, 0.17)
  aro.lineTo(-R - 0.075, HR)
  aro.absarc(0, HR, R + 0.075, Math.PI, 0, true)
  aro.lineTo(R + 0.075, 0.17)
  const linea = new THREE.CatmullRomCurve3(aro.getSpacedPoints(120).map((q) => new THREE.Vector3(q.x, q.y, 0.004)))
  mold.push(new THREE.TubeGeometry(linea, 120, 0.016, 8).toNonIndexed())
  repite(mergeGeometries(mold.map((m) => {
    const q = m.index ? m.toNonIndexed() : m
    q.clearGroups()
    return q
  }))!, mMuro)

  // Suelo de espiga con reflejo
  const mapa = espiga(vetas, aniso)
  mapa.repeat.set(13, 13)
  mapa.rotation = Math.PI / 4
  const uRef = { value: null as THREE.Texture | null }
  const uMat = { value: new THREE.Matrix4() }
  const uFuerza = { value: 1 }
  const mSuelo = new THREE.MeshStandardMaterial({ map: mapa, color: color(0, 1), roughness: 0.5, bumpMap: mapa, bumpScale: 0.5 })
  mSuelo.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRef, uMat, uFuerza })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMat;varying vec4 vRef;varying float vLe;').replace('#include <project_vertex>', '#include <project_vertex>\nvRef=uMat*modelMatrix*vec4(transformed,1.);vLe=-mvPosition.z;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRef;uniform float uFuerza;varying vec4 vRef;varying float vLe;').replace('#include <emissivemap_fragment>', `
vec2 pr=vRef.xy/vRef.w;vec3 rf=vec3(0.);float pe=0.;
float ma=(diffuseColor.g-.3)*.012;
for(int i=0;i<9;i++){float a=float(i)*2.4;float r=sqrt(float(i)+.5)*.0042;float w=1.-float(i)*.07;rf+=min(texture2D(uRef,pr+vec2(cos(a)*r+ma,sin(a)*r*2.4+ma),2.5).rgb,vec3(1.4))*w;pe+=w;}
float fr=.07+.42*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
totalEmissiveRadiance+=rf/pe*fr*uFuerza;`)
  }
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), mSuelo)
  suelo.rotation.x = -Math.PI / 2
  suelo.position.set(9, 0, -22.1)
  suelo.receiveShadow = true
  g.add(suelo)

  // Sombra de contacto bajo cada puerta
  const mSombra = new THREE.MeshBasicMaterial({ map: halo([[0, 'rgba(8,14,18,.62)'], [0.45, 'rgba(8,14,18,.26)'], [1, 'rgba(8,14,18,0)']]), transparent: true, depthWrite: false, toneMapped: false })
  const sombras = Array.from({ length: n }, () => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.42), mSombra)
    q.rotation.order = 'YXZ'
    q.rotation.x = -Math.PI / 2
    q.position.y = 0.003
    g.add(q)
    return q
  })

  const cLuz = new THREE.Color(luz)
  const c = new THREE.Color()
  const suelos = salas.map((_, i) => color(i, 1))
  return {
    g, suelo, sombras, uRef, uMat, uFuerza,
    /** Enciende las hornacinas cercanas y tiñe el suelo */
    luz(a: number, tenue: number) {
      for (let i = 0; i < total; i++) {
        const d = Math.abs(i - A - a - 1)
        const k = 0.05 + 0.95 * Math.exp(-d * d * 2.2) * tenue
        fondo.setColorAt(i, c.copy(color(i - A, 0)).lerp(cLuz, 0.78).multiplyScalar(k * 1.7))
      }
      fondo.instanceColor!.needsUpdate = true
      const i0 = Math.min(suelos.length - 1, Math.max(0, Math.floor(a)))
      const i1 = Math.min(suelos.length - 1, i0 + 1)
      mSuelo.color.copy(suelos[i0]).lerp(suelos[i1], Math.min(1, Math.max(0, a - i0))).multiplyScalar(1.5)
    },
  }
}
