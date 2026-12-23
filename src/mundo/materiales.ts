import * as THREE from 'three'
import { ACABADOS, type NombreAcabado } from '../puerta/acabados'
import { FOCO, NIVELES, SOMBRA, type Sitio } from './luz'
import type { Vetas } from './vetas'

export type Madera = {
  mat: THREE.ShaderMaterial
  cambia: (n: NombreAcabado, ya?: boolean) => void
  /** true mientras la mano de barniz sigue bajando */
  avanza: (dt: number) => boolean
}

/**
 * Los tonos de cada madera, de la veta a la parte clara, medidos en las fotos del taller.
 * `capa`: pino, sapelli o nogal. `seda`: cuánto cambia de brillo la fibra al moverse. `mate`: lo abierto del barniz.
 */
type Tono = { veta: string; medio: string; claro: string; capa: 0 | 1 | 2; seda: number; mate: number; barniz: number }
const TONOS: Partial<Record<NombreAcabado, Tono>> = {
  pino: { veta: '#98652c', medio: '#c69654', claro: '#dfbb78', capa: 0, seda: 0.1, mate: 0.24, barniz: 0.7 },
  roble: { veta: '#74481f', medio: '#b98a50', claro: '#d3a86c', capa: 0, seda: 0.12, mate: 0.3, barniz: 0.6 },
  crudo: { veta: '#b98e58', medio: '#dcc094', claro: '#ecd7b2', capa: 0, seda: 0.05, mate: 0.6, barniz: 0.15 },
  sapelli: { veta: '#2e1409', medio: '#693d25', claro: '#8f5b3e', capa: 1, seda: 0.34, mate: 0.13, barniz: 1 },
  sapelliclaro: { veta: '#4a2411', medio: '#764831', claro: '#9b6a48', capa: 1, seda: 0.3, mate: 0.15, barniz: 1 },
  crudorojo: { veta: '#7c4a32', medio: '#b27d5c', claro: '#cb9b7a', capa: 1, seda: 0.1, mate: 0.6, barniz: 0.15 },
  nogal: { veta: '#43230f', medio: '#805733', claro: '#b18a50', capa: 2, seda: 0.2, mate: 0.24, barniz: 0.85 },
  nogaloscuro: { veta: '#1c110b', medio: '#4d3626', claro: '#6e5240', capa: 2, seda: 0.2, mate: 0.34, barniz: 0.6 },
}

const VERTICE = `#include <common>
#include <fog_pars_vertex>
attribute float aAo,aPieza;uniform mat4 uSombraMat;
centroid varying vec3 vP,vN,vFibra,vCruza;centroid varying vec4 vSombra;centroid varying vec2 vVeta;centroid varying float vAo,vPieza;centroid varying vec3 vAmb;
uniform samplerCube uAmbiente;uniform float uAmbienteK;
void main(){
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  mat3 m=mat3(modelMatrix);
  vP=(modelMatrix*vec4(position,1.)).xyz;vN=m*normal;
  // aPieza: la parte entera dice si la tabla va tumbada; el resto, de qué tronco salió
  bool tumbada=aPieza>=1.;
  vFibra=m*(tumbada?vec3(1.,0.,0.):vec3(0.,1.,0.));vCruza=m*(tumbada?vec3(0.,1.,0.):vec3(1.,0.,0.));
  // El ambiente de lejos cambia tan despacio que basta uno por vértice: es la mitad de lo que costaba cada punto
  vAmb=3.14159*uAmbienteK*textureLod(uAmbiente,normalize(vN),${NIVELES}.).rgb;
  vVeta=uv;vAo=aAo;vPieza=fract(aPieza);
  vSombra=uSombraMat*vec4(vP+vN*.013,1.);
}`

const CABEZA = `#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>
centroid varying vec3 vP,vN,vFibra,vCruza;centroid varying vec4 vSombra;centroid varying vec2 vVeta;centroid varying float vAo,vPieza;centroid varying vec3 vAmb;
uniform samplerCube uAmbiente;uniform float uAmbienteK;uniform vec3 uCielo,uTierra;
${SOMBRA}${FOCO}
// Brillo de una capa lisa: lo que dibuja la lámpara sobre el barniz o el metal
float brillo(vec3 n,vec3 h,vec3 l,float a){
  float nh=max(0.,dot(n,h)),lh=max(.1,dot(l,h)),d=nh*nh*(a*a-1.)+1.;
  return min(a*a/(12.566*d*d*lh*lh),40.);
}`
const PIE = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <dithering_fragment>`

const FRAGMENTO = `${CABEZA}
uniform highp sampler2DArray uVeta;uniform float uPaso,uSesgo;
uniform vec3 uO0,uM0,uC0,uO1,uM1,uC1;uniform vec4 uQ0,uQ1;uniform float uBarniz0,uBarniz1;
// El nogal es una chapa entera de 1,1 por 2,4 m; las otras dos maderas, un dibujo de 0,8 por 2
vec4 lee(float capa){return texture(uVeta,vec3(capa>1.5?vVeta*vec2(.727273,.833333):vVeta,capa),uSesgo);}
vec3 tinte(vec3 o,vec3 m,vec3 c,float k){return k<.6?mix(o,m,k/.6):mix(m,c,(k-.6)/.4);}
void main(){
  // Una sola lectura: tono, pendiente del relieve, tornasol y poro
  vec4 ve=lee(uQ1.x),q=uQ1;
  vec3 c=tinte(uO1,uM1,uC1,ve.r);
  float barniz=uBarniz1,filo=0.;
  if(uPaso<1.){
    // El color nuevo baja por la pieza como una mano de barniz
    float corte=mix(2.9,-.3,uPaso)+(ve.b-.5)*.14,nuevo=smoothstep(corte-.03,corte+.03,vP.y);
    vec4 v0=lee(uQ0.x);
    c=mix(tinte(uO0,uM0,uC0,v0.r),c,nuevo);
    ve=mix(v0,ve,nuevo);q=mix(uQ0,uQ1,nuevo);barniz=mix(uBarniz0,barniz,nuevo);
    filo=nuevo*(1.-smoothstep(corte,corte+.3,vP.y));
  }
  float esMadera=q.w;
  // Cada tabla sale de un tronco distinto: un punto más clara, más oscura o más roja
  c*=1.+(vPieza-.5)*esMadera*vec3(.2,.25,.3);
  vec3 n0=normalize(vN),v=normalize(cameraPosition-vP),cr=normalize(vCruza),n=normalize(n0-cr*(ve.g-.5)*esMadera*.5);
  float ao=vAo;
  vec3 l,f=foco(uFoco,uFocoMira,uFocoColor,uFocoCono,vP,l);
  float nl=max(0.,dot(n,l));
  if(f.r>0.)f*=sombra(vSombra);
  vec3 luz=f*(nl*mix(1.,ao,.5));
#ifdef FUERA
  vec3 l2;
  luz+=foco(uRasante0,uRasanteMira0,uRasanteColor,uRasanteCono,vP,l2)*(max(0.,dot(n,l2))*ao);
  luz+=foco(uRasante1,uRasanteMira1,uRasanteColor,uRasanteCono,vP,l2)*(max(0.,dot(n,l2))*ao);
#endif
  luz+=(mix(uTierra,uCielo,n.y*.5+.5)+vAmb)*ao;
  // Junto al suelo llega menos luz
  luz*=mix(.66,1.,smoothstep(-.02,.24,vP.y));
  vec3 s=c*luz*.31831;
  vec3 h=normalize(l+v);
  // Tornasol: la fibra no va recta, y según se inclina recoge la luz o la pierde
  vec3 fi=normalize(vFibra)+n0*((ve.b-.5)*.9);
  float t=dot(fi,h);t=t*t/dot(fi,fi);
  s*=1.+q.y*(exp(-t*26.)*2.-.75);
  // Barniz: se posa sobre el relieve sin copiarlo entero
  float mate=clamp(q.z+ve.a*.06*esMadera-filo*.1,.05,1.);
  vec3 nb=normalize(n0-cr*(ve.g-.5)*esMadera*.045);
  // Acotado: un pelo por encima de 1 daría un punto sin valor, que el desenfoque del suelo haría mancha
  float nv=clamp(dot(nb,v),0.,1.),fr=.04+.96*pow(1.-nv,5.);
  float a=max(.0025,mate*mate);
  vec3 r=reflect(-v,nb);
  // En el poro el barniz se hunde y no brilla
  float capa=barniz*ao*ao*(1.-.6*ve.a*esMadera);
  s*=1.-fr*barniz;
  s+=(uAmbienteK*uEspejo*1.7*textureLod(uAmbiente,r,mate*${NIVELES}.).rgb*fr+f*(max(0.,dot(nb,l))*brillo(nb,h,l,a)*.05))*capa;
  gl_FragColor=vec4(clamp(s,0.,2.5),1.);${PIE}
}`

const METAL = `${CABEZA}
uniform vec3 uColor;uniform vec2 uMetal;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP),l;
  vec3 f=foco(uFoco,uFocoMira,uFocoColor,uFocoCono,vP,l)*sombra(vSombra);
  float nv=clamp(dot(n,v),0.,1.),nl=max(0.,dot(n,l));
  vec3 fr=mix(vec3(.05),uColor,uMetal.x);fr+=(1.-fr)*pow(1.-nv,5.);
  vec3 r=reflect(-v,n);
  vec3 s=fr*uAmbienteK*uEspejo*2.4*textureLod(uAmbiente,r,uMetal.y*${NIVELES}.).rgb*vAo;
  s+=fr*f*nl*brillo(n,normalize(l+v),l,uMetal.y*uMetal.y+.01);
#ifdef FUERA
  vec3 l2;
  f=foco(uRasante0,uRasanteMira0,uRasanteColor,uRasanteCono,vP,l2);s+=fr*f*max(0.,dot(n,l2))*brillo(n,normalize(l2+v),l2,uMetal.y*uMetal.y+.02);
  f=foco(uRasante1,uRasanteMira1,uRasanteColor,uRasanteCono,vP,l2);s+=fr*f*max(0.,dot(n,l2))*brillo(n,normalize(l2+v),l2,uMetal.y*uMetal.y+.02);
  // Las dos celosías encendidas, a los lados: son las rayas cálidas del acero
  s+=fr*vec3(1.,.74,.46)*(smoothstep(.72,.97,abs(r.x))*1.1*vAo);
#endif
  s+=uColor*(1.-uMetal.x*.93)*(nl*foco(uFoco,uFocoMira,uFocoColor,uFocoCono,vP,l)+mix(uTierra,uCielo,n.y*.5+.5))*.31831;
  gl_FragColor=vec4(clamp(s,0.,2.5),1.);${PIE}
}`

const nieblas = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog)
const deSitio = (s: Sitio) => ({ defines: s.fuera ? { FUERA: 1 } : {}, uniforms: { ...nieblas(), ...s.u } as Record<string, THREE.IUniform>, fog: true, dithering: true, vertexShader: VERTICE })

/** Herrajes: latón, acero o negro */
export function metal(s: Sitio) {
  const d = deSitio(s)
  Object.assign(d.uniforms, { uColor: { value: new THREE.Color() }, uMetal: { value: new THREE.Vector2(1, 0.2) } })
  return new THREE.ShaderMaterial({ ...d, fragmentShader: METAL })
}

/**
 * Madera o lacado, con poro y barniz. El color nuevo baja por la pieza como una mano de barniz.
 * `hondo` por debajo de 1 la oscurece, como cuando el tinte lleva más manos.
 */
export function madera(vetas: Vetas, n: NombreAcabado, sitio: Sitio, hondo = 1): Madera {
  const base = deSitio(sitio)
  const u = base.uniforms
  Object.assign(u, { uVeta: vetas.uVeta, uSesgo: vetas.uSesgo, uPaso: { value: 1 } })
  for (const k of [0, 1]) {
    for (const q of 'OMC') u[`u${q}${k}`] = { value: new THREE.Color() }
    u[`uQ${k}`] = { value: new THREE.Vector4() }
    u[`uBarniz${k}`] = { value: 1 }
  }
  const mat = new THREE.ShaderMaterial({ ...base, fragmentShader: FRAGMENTO })
  let ahora = n
  const pon = (k: 0 | 1, q: NombreAcabado) => {
    const t = TONOS[q]
    const c = ACABADOS[q]
    const tres = t ? [t.veta, t.medio, t.claro] : [c.b, c.a, c.a]
    const luz = t ? hondo * 0.87 : 0.88 // el blanco puro se quemaría
    'OMC'.split('').forEach((l, i) => u[`u${l}${k}`].value.set(tres[i]).multiplyScalar(luz))
    // El lacado no tiene veta: queda su color, satinado
    u[`uQ${k}`].value.set(t ? t.capa : 1, t ? t.seda : 0, t ? t.mate : c.r + 0.06, t ? 1 : 0)
    u[`uBarniz${k}`].value = t ? t.barniz : 0.8
  }
  pon(0, n)
  pon(1, n)
  return {
    mat,
    cambia(q, ya) {
      if (q === ahora && !ya) return
      pon(0, ya ? q : ahora)
      pon(1, q)
      ahora = q
      u.uPaso.value = ya ? 1 : 0
    },
    avanza(dt) {
      const x = u.uPaso.value as number
      if (x >= 1) return false
      u.uPaso.value = Math.min(1, x + dt / 0.85)
      return true
    },
  }
}

/** Luz ya calculada, guardada en una imagen */
export async function cargarImagen(url: string) {
  const t = await new THREE.TextureLoader().loadAsync(url)
  t.colorSpace = THREE.NoColorSpace
  t.generateMipmaps = false
  t.minFilter = THREE.LinearFilter
  return t
}

/** La veta en gris. Punto a punto, porque Safari no aplica los filtros del lienzo. */
function vetaGris(vetas: CanvasImageSource) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 1024
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(vetas, 0, 0, 512, 1024)
  const d = x.getImageData(0, 0, 512, 1024)
  for (let i = 0; i < d.data.length; i += 4) {
    const q = 128 + (d.data[i] - 190) * 1.5
    d.data[i] = d.data[i + 1] = d.data[i + 2] = q
  }
  x.putImageData(d, 0, 0)
  return c
}

/** Suelo de espiga: tablillas con su veta y su tono, en grises, para teñirlo después. */
export function espiga(vetas: CanvasImageSource, aniso: number) {
  const N = 1024
  const c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d')!
  x.fillStyle = '#777'
  x.fillRect(0, 0, N, N)
  const img = vetaGris(vetas)
  const an = N / 8
  const la = an * 4
  let s = 7
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  const tabla = (px: number, py: number, w: number, h: number) => {
    const t = 190 + azar() * 48
    const sx = azar() * 0.6, sy = azar() * 0.5
    for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) {
      const [X, Y] = [px + dx, py + dy]
      if (X > N || Y > N || X + w < 0 || Y + h < 0) continue
      x.save()
      x.beginPath()
      x.rect(X + 1, Y + 1, w - 2, h - 2)
      x.clip()
      x.fillStyle = `rgb(${t},${t},${t})`
      x.fillRect(X, Y, w, h)
      x.globalCompositeOperation = 'multiply'
      x.globalAlpha = 0.3
      if (h > w) x.drawImage(img, img.width * sx, img.height * sy, img.width * 0.25, img.height * 0.5, X, Y, w, h)
      else {
        x.translate(X, Y + h)
        x.rotate(-Math.PI / 2)
        x.drawImage(img, img.width * sx, img.height * sy, img.width * 0.25, img.height * 0.5, 0, 0, h, w)
      }
      x.restore()
    }
  }
  // Cada paso baja una tablilla y corre otra: el dibujo se cierra solo a los ocho pasos
  for (let i = 0; i < 8; i++) {
    tabla(i * an, i * an, la, an)
    tabla(i * an + la, i * an + an - la, an, la)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  return t
}
