import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CUNA, halo, mancha } from './fachada'
import { NIVELES, SOMBRA } from './luz'
import type { Vetas } from './vetas'
import { espiga } from './materiales'
import { lamina, type Pieza } from './plano'

/** De una puerta a la siguiente, y dónde está la primera. */
export const PASO = new THREE.Vector3(1.42, 0, -2.15)
export const ORIGEN = new THREE.Vector3(0.62, 0, -6.7)
export const sitio = (i: number, v = new THREE.Vector3()) => v.copy(PASO).multiplyScalar(i).add(ORIGEN)
const LARGO = PASO.length()
const DETRAS = 1.75
const BANDA = 3.2 // hasta dónde se nota la pared en el suelo

/** Lo que comparten pared y suelo: el foco que sigue a la puerta de delante, con su sombra, y el ambiente. */
export type LuzSala = { uAmbiente: THREE.IUniform; uAmbienteK: THREE.IUniform; uSombra: THREE.IUniform; uSombraDe: THREE.IUniform; uSombraMat: THREE.IUniform; uFoco: THREE.IUniform; uFocoMira: THREE.IUniform; uFocoColor: THREE.IUniform; uCielo: THREE.IUniform; uTierra: THREE.IUniform }

const LUCES = `
uniform vec3 uFoco,uFocoMira,uFocoColor;${SOMBRA}
// El mismo foco que ilumina las puertas: cono de borde ancho y caída suave
vec3 delFoco(vec3 p,vec3 n,vec4 enSombra,out vec3 l){
  l=uFoco-p;float d=length(l);l/=d;
  float c=max(0.,dot(l,n))*smoothstep(.9131,.9980,dot(l,uFocoMira));
  if(c<=0.)return vec3(0.); // casi toda la pared queda fuera del foco: ahí no se mira ni la sombra
  float k=d/16.;k*=k;k=1.-k*k;
  return uFocoColor*(c*pow(d,-1.2)*k*k*sombra(enSombra)/3.14159);
}`
const AMBIENTE = `
uniform samplerCube uAmbiente;uniform float uAmbienteK;uniform vec3 uCielo,uTierra;
vec3 ambiente(vec3 n){return mix(uTierra,uCielo,n.y*.5+.5)/3.14159+uAmbienteK*textureLod(uAmbiente,n,${NIVELES}.).rgb;}`

/** Una galería larga: la pared acompaña a la fila y cada puerta tiene su hornacina, que se enciende al llegar. */
export function crearSala(vetas: Vetas, luces: LuzSala, hornacina: THREE.Texture | null, cuna: Record<string, THREE.IUniform>, aniso: number, n: number, salas: [string, string][], luz: string, calida: string) {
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
  const R = 0.72, HR = 2.02, AL = 9
  const forma = new THREE.Shape([[-LARGO / 2, 0], [LARGO / 2, 0], [LARGO / 2, AL], [-LARGO / 2, AL]].map(([a, b]) => new THREE.Vector2(a, b)))
  const arco = new THREE.Path()
  arco.moveTo(-R, 0.09)
  arco.lineTo(-R, HR)
  arco.absarc(0, HR, R, Math.PI, 0, true)
  arco.lineTo(R, 0.09)
  arco.lineTo(-R, 0.09)
  forma.holes.push(arco)
  // El color pasa de una sala a la siguiente a lo largo del muro, sin escalón, y cada hornacina moja de luz lo que tiene cerca
  const mitad = (i: number) => color(i, 0).lerp(color(i + 1, 0), 0.5)
  const de = (q: (i: number) => THREE.Color) => new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: total }, (_, i) => q(i - A).toArray()).flat()), 3)
  const aIzq = de((i) => mitad(i - 1)), aDer = de(mitad)
  const aLuz = new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage)
  const uCalida = { value: new THREE.Color(calida) }
  const P = 0.34
  const uHueco = { value: hornacina }
  const niebla = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog)
  const mMuro = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: true, dithering: true,
    uniforms: { ...niebla(), ...luces, uCalida, uFigura: { value: vetas.figura }, uHueco },
    vertexShader: `#include <common>
#include <fog_pars_vertex>
attribute vec3 aIzq,aDer;attribute float aLuz;attribute vec2 uv1;uniform mat4 uSombraMat;
varying vec3 vTinte,vSitio,vMundo,vN,vAmb;varying float vLuz;varying vec4 vSombra;varying vec2 vHueco;${AMBIENTE}
void main(){
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  vSitio=position;vLuz=aLuz;vHueco=uv1;vTinte=mix(aIzq,aDer,clamp(position.x/${LARGO.toFixed(4)}+.5,0.,1.));
  vN=normalize(mat3(modelMatrix)*normal);vAmb=ambiente(vN);
  vMundo=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vSombra=uSombraMat*vec4(vMundo+vN*.014,1.);
}`,
    fragmentShader: `#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>
uniform vec3 uCalida;uniform sampler2D uFigura,uHueco;varying vec3 vTinte,vSitio,vMundo,vN,vAmb;varying float vLuz;varying vec4 vSombra;varying vec2 vHueco;${LUCES}
void main(){
  float cerca=vSitio.y>${HR}?length(vSitio.xy-vec2(0.,${HR}))-${R}:abs(vSitio.x)-${R};
  // Estuco: nubes muy anchas y casi sin contraste
  vec3 nube=textureLod(uFigura,vSitio.xy*vec2(.21,.1)+.3,5.).rgb;
  vec3 c=vTinte*(1.+(dot(nube,vec3(.333))-.5)*.5)*mix(1.,.5,smoothstep(2.2,6.5,vSitio.y));
  // x: lo que recibe de la luz escondida; y: cuánto cielo ve
  vec2 h=texture2D(uHueco,vHueco).xy;h*=h;
  h.y=.28+.72*h.y; // ningún rincón se va al negro
  float fuera=step(-.004,vSitio.z);
  vec3 l;
  vec3 s=c*(vAmb*h.y+delFoco(vMundo,vN,vSombra,l));
  float moja=fuera*exp(-max(cerca,0.)*6.5)*(1.-smoothstep(.2,.56,cerca))*.14+h.x*mix(.62,.5,fuera);
  // Apagada, la hornacina refleja la pared; encendida, su propia luz cálida
  s+=mix(vTinte*3.,uCalida,smoothstep(.04,.45,vLuz))*mix(vec3(.7)+vTinte,vTinte*4.5,fuera*.85)*moja*vLuz;
  gl_FragColor=vec4(s,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <dithering_fragment>
}`,
  })
  const repite = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const q = new THREE.InstancedMesh(geo, m, total)
    const M = new THREE.Matrix4()
    for (let i = 0; i < total; i++) q.setMatrixAt(i, M.makeTranslation((i - A) * LARGO, 0, 0))
    geo.setAttribute('aIzq', aIzq).setAttribute('aDer', aDer).setAttribute('aLuz', aLuz)
    q.frustumCulled = false
    muro.add(q)
    return q
  }
  const frente = new THREE.ShapeGeometry(forma, 40)

  // El grueso de la hornacina
  const borde = arco.getSpacedPoints(90)
  const v = borde.flatMap((q) => [q.x, q.y, 0, q.x, q.y, -P])
  const caras = borde.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3])
  const canto = new THREE.BufferGeometry()
  canto.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  canto.setIndex(caras)
  canto.computeVertexNormals()

  // Fondo con luz escondida arriba, que se va apagando hasta el color de la pared
  const mFondo = new THREE.MeshBasicMaterial({ map: halo([[0, '#fff0d8'], [0.34, '#edcb98'], [0.74, '#a9bfa8'], [1, '#5f9484']], 8, 256, true), dithering: true })
  // Apagada, la hornacina es del color de la pared; lo cálido llega con la luz
  mFondo.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float gris=dot(diffuseColor.rgb,vec3(.3333))*1.15;
diffuseColor.rgb=mix(gris*vec3(.8,1.,.92),diffuseColor.rgb,smoothstep(.12,.6,vColor.r))*vColor;`)
  }
  const fondo = repite(new THREE.PlaneGeometry(R * 2 + 0.04, HR + R + 0.02).translate(0, (HR + R) / 2 + 0.05, -P + 0.002), mFondo)
  for (let i = 0; i < total; i++) fondo.setColorAt(i, color(i - A, 0))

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
  // La luz de cada tramo se hornea una vez y sirve para todos
  const piezas: Pieza[] = [frente, canto, ...mold].map((m, i) => ({ g: m.index ? m.toNonIndexed() : m, d: [44, 110, 40, 50, 34][i], llana: i === 0 }))
  const banda = new THREE.PlaneGeometry(LARGO, BANDA).rotateX(-Math.PI / 2).translate(0, 0, BANDA / 2).toNonIndexed()
  piezas.push({ g: banda, d: 60 })
  for (const q of piezas) q.g.deleteAttribute('uv')
  const medida = lamina(piezas)
  const muroGeo = mergeGeometries(piezas.slice(0, -1).map((q) => q.g))!
  repite(muroGeo, mMuro)
  const uvb = banda.attributes.uv1
  const lados = Array.from({ length: uvb.count }, (_, i) => i)
  const uBanda = { value: new THREE.Vector4(...[Math.min, Math.max].flatMap((f) => [f(...lados.map((i) => uvb.getX(i))), f(...lados.map((i) => uvb.getY(i)))])) }

  // Suelo de espiga con reflejo
  const mapa = espiga(vetas.imagen, aniso)
  const uRef = { value: null as THREE.Texture | null }
  const uMat = { value: new THREE.Matrix4() }
  const uFuerza = { value: 1 }
  const uTinte = { value: color(0, 1) }
  const uFila = { value: new THREE.Vector2(0, 1) }
  const mSuelo = new THREE.ShaderMaterial({
    fog: true, dithering: true,
    uniforms: { ...niebla(), ...luces, ...cuna, uMapa: { value: mapa }, uRef, uMat, uFuerza, uTinte, uFila, uCalida, uHueco, uBanda, uMuro: { value: new THREE.Matrix4() } },
    vertexShader: `#include <common>
#include <fog_pars_vertex>
uniform mat4 uMat,uSombraMat,uMuro;varying vec4 vRef,vSombra;varying vec3 vMundo,vAmb;varying vec2 vMapa,vMuro;${AMBIENTE}
void main(){
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  vMundo=(modelMatrix*vec4(position,1.)).xyz;
  vRef=uMat*vec4(vMundo,1.);vSombra=uSombraMat*vec4(vMundo+vec3(0.,.014,0.),1.);vMuro=(uMuro*vec4(vMundo,1.)).xz;
  vMapa=mat2(.70711,-.70711,.70711,.70711)*(vMundo.xz*.5);vAmb=ambiente(vec3(0.,1.,0.));
}`,
    fragmentShader: `#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uMapa,uRef,uHueco;uniform float uFuerza;uniform vec3 uTinte,uCalida;uniform vec2 uFila;uniform vec4 uBanda;
varying vec4 vRef,vSombra;varying vec3 vMundo,vAmb;varying vec2 vMapa,vMuro;${LUCES}${CUNA}
void main(){
  float m=texture2D(uMapa,vMapa).g;
  vec3 c=uTinte*m;
  // Junto a la pared: menos cielo, y la luz que cae de cada hornacina
  vec2 h=vec2(0.,1.);
  if(vMuro.y>0.&&vMuro.y<${BANDA.toFixed(1)}){
    float x=vMuro.x/${LARGO.toFixed(4)}+.5;
    vec2 u=mix(uBanda.xy,uBanda.zw,vec2(fract(x),1.-vMuro.y/${BANDA.toFixed(1)}));
    h=textureLod(uHueco,u,0.).xy;h*=h;
    float d=x-.5-uFila.x-1.;
    h.x*=(.05+.95*exp(-d*d*(d<0.?3.4:1.1))*uFila.y)*(1.-smoothstep(${(BANDA * 0.6).toFixed(1)},${BANDA.toFixed(1)},vMuro.y));
    h.y=mix(h.y,1.,smoothstep(${(BANDA * 0.6).toFixed(1)},${BANDA.toFixed(1)},vMuro.y));
  }
  vec3 l,f=delFoco(vMundo,vec3(0.,1.,0.),vSombra,l),v=normalize(cameraPosition-vMundo);
  if(uCuna.w>0.)f+=cuna(vMundo)*.35;
  vec3 s=c*(vAmb*h.y+f+uCalida*h.x*2.2);
  float b=max(0.,dot(vec3(0.,1.,0.),normalize(l+v)));
  s+=f*pow(b,14.)*.22;
  float ma=(m-.5)*.012;
  float r=1.-max(0.,v.y);
  // El suelo es de madera teñida: devuelve las puertas claras con algo de su verde, no en gris
  s+=min(texture2D(uRef,vRef.xy/vRef.w+ma).rgb,vec3(1.4))*vec3(.8,1.,.9)*(.07+.42*r*r*r)*(.8+.4*m)*uFuerza;
  gl_FragColor=vec4(s,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <dithering_fragment>
}`,
  })
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), mSuelo)
  suelo.position.set(9, 0, -22.1)
  g.add(suelo)
  g.updateMatrixWorld(true)
  mSuelo.uniforms.uMuro.value.copy(muro.matrixWorld).invert()

  // Sombra de contacto bajo cada puerta
  const mSombra = new THREE.MeshBasicMaterial({ map: mancha(0.8, '#03170f', 0.85), transparent: true, depthWrite: false, toneMapped: false })
  const plano = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const sombras = Array.from({ length: n }, () => {
    const q = new THREE.Mesh(plano, mSombra)
    q.position.y = 0.003
    g.add(q)
    return q
  })

  const cLuz = new THREE.Color(luz)
  const c = new THREE.Color()
  const suelos = salas.map((_, i) => color(i, 1))
  let ultimo = NaN
  return {
    g, suelo, sombras, uRef, uMat, uFuerza,
    /** Para hornear */
    taller: { medida, muro: muroGeo, banda, fondo: fondo.geometry, largo: LARGO },
    /** Enciende las hornacinas cercanas y tiñe el suelo */
    luz(a: number, tenue: number) {
      if (ultimo === a * 64 + tenue) return
      ultimo = a * 64 + tenue
      uFila.value.set(a, tenue)
      for (let i = 0; i < total; i++) {
        // Se enciende la de detrás de la puerta. La que queda a la izquierda, bajo el texto, se funde con la pared
        const d = i - A - a - 1
        const k = 0.05 + 0.95 * Math.exp(-d * d * (d < 0 ? 3.4 : 1.1)) * tenue
        aLuz.setX(i, k)
        c.copy(color(i - A, 0))
        fondo.setColorAt(i, c.lerp(cLuz, 0.88 * k ** 1.3).multiplyScalar(0.65 + 0.6 * k))
      }
      aLuz.needsUpdate = true
      fondo.instanceColor!.needsUpdate = true
      const i0 = Math.min(suelos.length - 1, Math.max(0, Math.floor(a)))
      const i1 = Math.min(suelos.length - 1, i0 + 1)
      uTinte.value.copy(suelos[i0]).lerp(suelos[i1], Math.min(1, Math.max(0, a - i0))).multiplyScalar(1.35)
    },
  }
}
