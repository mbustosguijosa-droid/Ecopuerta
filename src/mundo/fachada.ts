import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lamina, type Pieza } from './plano'
import type { Vetas } from './vetas'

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

/** Hasta dónde llega la luz guardada en la lámina: en la imagen va la raíz, para no perder pasos en lo oscuro. */
export const TOPE_LUZ = 3
/** Un fondo verde parejo: ninguna zona grande baja a negro. */
const FONDO = new THREE.Color('#134b3d')

/** La luz de casa que sale por el hueco: la recorta la hoja, y el borde se ablanda al alejarse. */
export const CUNA = `
uniform vec4 uCuna;uniform vec4 uCunaLuz;
vec3 cuna(vec3 p){
  vec3 l=uCunaLuz.xyz;
  vec3 r=p-l;float d=length(r);
  vec2 q=l.xy+r.xy*(-l.z/r.z);
  float b=.03+.13*max(0.,p.z);
  float x=smoothstep(uCuna.x-b,uCuna.x+b,q.x)*(1.-smoothstep(uCuna.y-b,uCuna.y+b,q.x))*(1.-smoothstep(uCuna.z-b*1.5,uCuna.z+b*1.5,q.y));
  if(p.z<0.)x=1.; // dentro todavía no ha pasado por el hueco
  float cono=smoothstep(.7,1.,dot(r/d,normalize(vec3(.67,-2.25,5.1))));
  return vec3(1.,.66,.32)*uCuna.w*x*cono*max(0.,-r.y/d)/d;
}`

/** Fachada con la luz ya calculada: un color por la luz de la lámina, y nada más que hacer por píxel. */
function materialCasa(vetas: Vetas, luz: THREE.Texture | null, cuna: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    fog: true, dithering: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLuz: { value: luz }, uVeta: vetas.uVeta, uFondo: { value: FONDO }, ...cuna },
    vertexShader: `#include <common>
#include <fog_pars_vertex>
attribute vec2 uv1,aBase;attribute vec3 color;varying vec2 vLuz,vVeta,vBase;varying vec3 vCol,vSitio;varying float vArriba;
void main(){
  vLuz=uv1;vVeta=uv;vBase=aBase;vCol=color;vArriba=normal.y;
  #include <begin_vertex>
  vSitio=(modelMatrix*vec4(transformed,1.)).xyz;
  #include <project_vertex>
  #include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uLuz;uniform highp sampler2DArray uVeta;uniform vec3 uFondo;varying vec2 vLuz,vVeta,vBase;varying vec3 vCol,vSitio;varying float vArriba;
${CUNA}
void main(){
  vec3 l=texture2D(uLuz,vLuz).rgb;l*=l*${TOPE_LUZ.toFixed(1)};
  vec3 c=vCol*(1.+vBase.y*(texture(uVeta,vec3(vVeta,0.)).r-.76)*1.1);
  // El canto de cada tabla coge luz por arriba y la pierde por abajo
  l*=1.+vBase.y*vArriba*.45;
  if(uCuna.w>0.&&vArriba>.5)l+=cuna(vSitio);
  // Lo último es el brillo de la pintura: devuelve un poco del color de la lámpara
  gl_FragColor=vec4((c+.016)*l+uFondo*vBase.x,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <dithering_fragment>
}`,
  })
}

/** Boj: la luz de la lámina se lee una vez por punta de hoja y cada hoja la recoge según mira. */
function materialBoj(luz: THREE.Texture | null) {
  return new THREE.ShaderMaterial({
    fog: true, dithering: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLuz: { value: luz } },
    vertexShader: `#include <common>
#include <fog_pars_vertex>
uniform sampler2D uLuz;attribute vec2 aDonde;varying vec3 vCol;
void main(){
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  vec3 l=textureLod(uLuz,aDonde,0.).rgb;l*=l*${TOPE_LUZ.toFixed(1)};
  vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal),v=normalize(-mvPosition.xyz);
  if(dot(n,v)<0.)n=-n;
  vec3 foco=normalize((viewMatrix*vec4(-.3,.75,.6,0.)).xyz);
  float d=dot(n,foco);
  float brillo=pow(max(0.,dot(n,normalize(foco+v))),18.);
  vCol=instanceColor*l*(.62+.75*max(0.,d)+.12*d)+l*brillo*.07+vec3(.0012,.0062,.0038);
}`,
    fragmentShader: `#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>
varying vec3 vCol;
void main(){
  gl_FragColor=vec4(vCol,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <dithering_fragment>
}`,
  })
}

/** La casa al anochecer: portal rehundido, listones con luz, tablas a los lados, escalón y maceteros. */
export function crearFachada(vetas: Vetas, luz: THREE.Texture | null, W: number, H: number, colores: { pared: string; tabla: string; metal: string; suelo: string; calle: string; luz: string }) {
  const g = new THREE.Group()
  // Lo que se ve va aparte de las luces: así se puede quitar del reflejo sin tocarlas
  const malla = new THREE.Group()
  g.add(malla)
  const pon = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const q = new THREE.Mesh(geo, m)
    q.matrixAutoUpdate = false
    malla.add(q)
    return q
  }
  const piezas: Pieza[] = []
  /** Añade una pieza pintada: `fondo`, cuánta luz propia de base; `veta`, si se le nota la tabla */
  const tinte = new THREE.Color()
  const pinta = (b: THREE.BufferGeometry, color: string, d: number, fondo: number, mas: Partial<Pieza> = {}, tono = 1, veta = 0) => {
    const q = b.index ? b.toNonIndexed() : b
    q.clearGroups()
    const c = tinte.set(color).multiplyScalar(tono).toArray()
    const n = q.attributes.position.count
    q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3))
    q.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? veta : fondo)), 2))
    piezas.push({ g: q, d, ...mas })
  }
  const caja = (w: number, h: number, f: number, r = 0.006) => new RoundedBoxGeometry(w, h, f, 1, r)
  let semilla = 3
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  const FON = 0.78 // lo que se mete el portal
  const AN = 1.72 // medio ancho del portal
  const AL = 3.05

  // Pared del portal, de una pieza, con el hueco de la puerta
  const mW = W / 2 + 0.032
  const pared = new THREE.Shape([[-AN, 0], [-mW, 0], [-mW, H + 0.03], [mW, H + 0.03], [mW, 0], [AN, 0], [AN, AL], [-AN, AL]].map(([a, b]) => new THREE.Vector2(a, b)))
  pinta(new THREE.ExtrudeGeometry(pared, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.17), colores.pared, 175, 0.5, { ve: '+z' })
  // Entrecalles finas: paneles grandes y juntas en sombra
  for (const s of [-1, 1]) for (const y of [0.78, 1.56, 2.34]) pinta(new THREE.BoxGeometry(AN - mW, 0.007, 0.004).translate(s * (mW + (AN - mW) / 2), y, -0.0095), '#06281f', 40, 0, { ve: '+z' })

  // Celosías iluminadas a los dos lados de la puerta
  const mLuz = new THREE.MeshBasicMaterial({ map: halo([[0, '#a8683c'], [0.16, '#ffc27a'], [0.5, '#ffd9a0'], [0.84, '#ffbd70'], [1, '#9c5f36']], 4, 256, true), toneMapped: false })
  const placas: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const x = s * (mW + 0.52)
    placas.push(new THREE.PlaneGeometry(0.36, 2.2).translate(x, 1.24, 0.004))
    for (let i = 0; i < 7; i++) pinta(caja(0.021, 2.26, 0.055, 0.003).translate(x - 0.18 + i * 0.06, 1.24, 0.035), colores.metal, 72, 0.36, { ve: '+z+x-x' })
    for (const y of [2.375, 0.105]) pinta(caja(0.42, 0.035, 0.07, 0.004).translate(x, y, 0.035), colores.metal, 72, 0.36)
  }
  const celosia = pon(une(placas), mLuz)

  // Tablas horizontales de la casa, cada una con su tono; jambas y alero, del mismo color
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const b = caja(5.4, 0.158, 0.035, 0.007)
      const uv = b.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (b.attributes.position.getY(k) + i * 0.1333 + 0.067) / 0.8, b.attributes.position.getX(k) / 2 + i * 0.17)
      pinta(b.translate(s * (AN + 0.1 + 2.7), 0.09 + i * 0.166, FON), colores.tabla, 46, 0.52, { ve: '+z' }, 0.88 + azar() * 0.24, 1)
    }
    // Un fondo detrás, para que por las juntas no se vea el interior
    pinta(new THREE.BoxGeometry(5.4, 4.2, 0.02).translate(s * (AN + 0.1 + 2.7), 2, FON - 0.03), colores.tabla, 12, 0.3, { ve: '+z' }, 0.3)
    pinta(caja(0.1, AL, FON + 0.1).translate(s * (AN + 0.05), AL / 2, FON / 2), colores.tabla, 80, 0.52, { ve: s > 0 ? '+z-x' : '+z+x' }, 0.95, 0.5)
  }
  pinta(caja(AN * 2 + 0.2, 1.4, FON + 0.3).translate(0, AL + 0.7, FON / 2 + 0.05), colores.tabla, 50, 0.52, { ve: '+z-y' }, 0.95, 0.5)

  // Escalón, suelo y felpudo
  pinta(caja(AN * 2 + 0.9, 0.16, 2.1, 0.012).translate(0, -0.08, 1.02), colores.suelo, 120, 0.4, { ve: '+y+z' })
  pinta(caja(AN * 2 + 1.9, 0.14, 1.5, 0.012).translate(0, -0.23, 2.0), colores.suelo, 70, 0.4, { ve: '+y+z' })
  pinta(new THREE.PlaneGeometry(30, 14).rotateX(-Math.PI / 2).translate(0, -0.3, 6), colores.calle, 9, 0)
  pinta(caja(1.05, 0.012, 0.56, 0.005).translate(0, 0.006, 0.62), '#1b4539', 90, 0, { ve: '+y+z' })

  // Boj en maceteros. Cada hoja es un óvalo doblado por su nervio, con el tamaño y el giro que le toque
  const hoja = new THREE.BufferGeometry()
  hoja.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, -0.42, -0.25, 0.16, -0.36, 0.45, 0.13, 0, 1, -0.12, 0.36, 0.45, 0.13, 0.42, -0.25, 0.16, 0, 0.1, 0].map((q) => q * 0.021), 3))
  hoja.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0].map((_, i, l) => l[i - (i % 3) + [0, 2, 1][i % 3]]))
  hoja.computeVertexNormals()
  const bolas: [number, number, number, number][] = [[-1.42, 0.79, 1.2, 0.33], [1.42, 0.79, 1.2, 0.33], [-2.28, 0.42, 1.72, 0.44], [2.28, 0.42, 1.72, 0.44]]
  const matas: Pieza[] = bolas.map(([x, y, z, r]) => {
    // Una bola por mata: guarda la luz que le llega por cada lado y tapa el hueco entre las hojas
    pinta(new THREE.SphereGeometry(r * 0.88, 28, 18).translate(x, y, z), '#1c4136', 0, 0, { propio: [72, 40] })
    const suelo = z > 1.5 ? -0.16 : 0
    const alto = y - r * 0.55 - suelo
    const q = piezas[piezas.length - 1]
    const ve = `+z+y${x < 0 ? '+x' : '-x'}`
    pinta(caja(r * 1.45, alto, r * 1.45, 0.012).translate(x, suelo + alto / 2, z), colores.metal, 90, 0.36, { ve })
    pinta(caja(r * 1.5, 0.05, r * 1.5, 0.01).translate(x, suelo + alto - 0.02, z), colores.metal, 60, 0.36, { ve })
    return q
  })
  const [LW, LH] = lamina(piezas)
  const uCuna = { value: new THREE.Vector4(0, 0, H, 0) }
  const uCunaLuz = { value: new THREE.Vector4(-0.55, 2.35, -3.9, 0) }
  const casa = pon(mergeGeometries(piezas.map((q) => q.g))!, materialCasa(vetas, luz, { uCuna, uCunaLuz }))

  const cuantas = bolas.map(([, , , r]) => Math.round(14000 * r * r))
  const N = cuantas.reduce((a, b) => a + b)
  const hojas = new THREE.InstancedMesh(hoja, materialBoj(luz), N)
  const donde = new Float32Array(N * 2)
  const o = new THREE.Object3D()
  const col = new THREE.Color()
  let n = 0
  bolas.forEach(([x, y, z, r], b0) => {
    // La mata no es una esfera: unas ramas salen más que otras
    const bulto = (a: number, b: number) => 1 + 0.035 * Math.sin(a * 5 + b0) * Math.cos(b * 4 + b0 * 2) + 0.025 * Math.sin(b * 9 + a * 7)
    // Dónde cae en la lámina la bola de esta mata
    const uv = matas[b0].g.attributes.uv1
    const e = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < uv.count; i++) {
      e[0] = Math.min(e[0], uv.getX(i)); e[1] = Math.min(e[1], uv.getY(i)); e[2] = Math.max(e[2], uv.getX(i)); e[3] = Math.max(e[3], uv.getY(i))
    }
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
      // El mismo reparto que SphereGeometry: u da la vuelta y v baja desde arriba
      const u = (((Math.PI - b) / (Math.PI * 2)) % 1 + 1) % 1
      donde.set([e[0] + (e[2] - e[0]) * u, e[1] + (e[3] - e[1]) * (1 - a / Math.PI)], n * 2)
      // Brotes claros fuera, sombra dentro
      hojas.setColorAt(n++, col.setHSL(0.345 + hondo * 0.05 - azar() * 0.06, 0.36 + azar() * 0.14, (0.25 + azar() * 0.09) * (1 - hondo * 0.6)))
    }
  })
  hoja.setAttribute('aDonde', new THREE.InstancedBufferAttribute(donde, 2))
  hojas.matrixAutoUpdate = false
  malla.add(hojas)
  pon(une([-1, 1].map((k) => new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24).translate(k * 0.98, AL - 0.008, 0.42))), new THREE.MeshBasicMaterial({ color: '#ffe9c4', toneMapped: false }))

  // Luces que aún trabajan en directo: solo para la puerta, que se mueve
  const focos = [-1, 1].map((k) => {
    const f = new THREE.SpotLight(colores.luz, 26, 5, 0.62, 0.75, 1.7)
    f.position.set(k * 0.98, AL - 0.06, 0.42)
    f.target.position.set(k * 0.86, 0, 0.05)
    g.add(f, f.target)
    return f
  })
  const frente = new THREE.SpotLight(colores.luz, 58, 9, 0.36, 0.9, 1.5)
  frente.position.set(-1.15, 3.0, 3.6)
  frente.target.position.set(0, 1.0, 0)
  g.add(frente, frente.target)
  return { g, malla, frente, focos, uCuna, uCunaLuz, /** Para hornear */ taller: { casa, celosia, lamina: [LW, LH] as const } }
}
