import * as THREE from 'three'

/**
 * La luz de las piezas que se mueven. three.js trae las sombras y el ambiente pensados para cualquier escena;
 * aquí hay una sola sombra por sitio y un solo ambiente, y con eso cada píxel de madera cuesta mucho menos:
 *  - la sombra la compara y la suaviza la propia gráfica (cuatro lecturas en vez de diecisiete)
 *  - el ambiente va en un cubo con sus niveles ya desenfocados: una lectura por cada brillo
 */

export const NIVELES = 5 // de espejo (0) a mate del todo (5)

/**
 * El ambiente que calcula three.js, copiado a un cubo con niveles: el mismo aspecto, pero se lee de una vez
 * en lugar de recomponerlo en cada píxel.
 */
export function cubo(r: THREE.WebGLRenderer, estudio: THREE.Scene, lado = 128) {
  const pm = new THREE.PMREMGenerator(r)
  const de = pm.fromScene(estudio, 0.02)
  const { width, height } = de
  const rt = new THREE.WebGLCubeRenderTarget(lado, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false })
  const n = Math.log2(lado) + 1
  // three.js reserva un nivel por cada elemento de la lista
  rt.texture.mipmaps = Array.from({ length: n }, () => ({})) as never
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    defines: { ENVMAP_TYPE_CUBE_UV: 1, CUBEUV_TEXEL_WIDTH: 1 / width, CUBEUV_TEXEL_HEIGHT: 1 / height, CUBEUV_MAX_MIP: (Math.log2(height) - 2).toFixed(1) },
    uniforms: { t: { value: de.texture }, c: { value: 0 }, a: { value: 0 } },
    vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t;uniform int c;uniform float a;varying vec2 q;
#include <common>
#include <cube_uv_reflection_fragment>
void main(){
  vec3 n=c==0?vec3(1.,-q.y,-q.x):c==1?vec3(-1.,-q.y,q.x):c==2?vec3(q.x,1.,q.y):c==3?vec3(q.x,-1.,-q.y):c==4?vec3(q.x,-q.y,1.):vec3(-q.x,-q.y,-1.);
  gl_FragColor=vec4(textureCubeUV(t,normalize(n),a).rgb,1.);
}`,
  })
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  q.frustumCulled = false
  const c = new THREE.Camera()
  for (let k = 0; k < n; k++) for (let f = 0; f < 6; f++) {
    m.uniforms.c.value = f
    m.uniforms.a.value = Math.min(1, k / NIVELES)
    rt.viewport.set(0, 0, lado >> k, lado >> k)
    r.setRenderTarget(rt, f, k)
    r.render(q, c)
  }
  r.setRenderTarget(null)
  q.geometry.dispose()
  m.dispose()
  de.dispose()
  pm.dispose()
  return rt
}

/** Da a un foco una sombra que la gráfica sabe comparar sola. */
export function sombraFina(l: THREE.SpotLight, lado: number, cerca: number, lejos: number, r: THREE.WebGLRenderer) {
  const p = new THREE.DepthTexture(lado, lado, THREE.UnsignedIntType)
  p.compareFunction = THREE.LessEqualCompare
  p.minFilter = p.magFilter = THREE.LinearFilter
  l.castShadow = true
  l.shadow.mapSize.setScalar(lado)
  l.shadow.camera.near = cerca
  l.shadow.camera.far = lejos
  l.shadow.map = new THREE.WebGLRenderTarget(lado, lado, { depthTexture: p, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  l.shadow.autoUpdate = false
  l.shadow.needsUpdate = true
  r.initRenderTarget(l.shadow.map)
  return p
}

/** Cuatro lecturas bien puestas equivalen a una malla de 3×3 suavizada. */
export const SOMBRA = `
uniform highp sampler2DShadow uSombra;uniform vec2 uSombraDe;
float sombra(vec4 c){
  c.xyz/=c.w;c.z-=uSombraDe.y;
  if(c.z>=1.||any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998))))return 1.;
  float i=1./uSombraDe.x;
  vec2 u=c.xy*uSombraDe.x,b=floor(u+.5),s=u+.5-b;b=(b-.5)*i;
  vec2 w0=3.-2.*s,w1=1.+2.*s,d0=((2.-s)/w0-1.)*i,d1=(s/w1+1.)*i;
  return (w0.x*w0.y*texture(uSombra,vec3(b+d0,c.z))+w1.x*w0.y*texture(uSombra,vec3(b+vec2(d1.x,d0.y),c.z))
    +w0.x*w1.y*texture(uSombra,vec3(b+vec2(d0.x,d1.y),c.z))+w1.x*w1.y*texture(uSombra,vec3(b+d1,c.z)))/16.;
}`

/** Las luces de una puerta: la suya, con sombra, y los dos focos que rozan la fachada si está fuera. */
export type Sitio = { uAmbiente: THREE.IUniform; uAmbienteK: THREE.IUniform; uSombra: THREE.IUniform; uSombraDe: THREE.IUniform; suya: 0 | 1 }

const LUZ = (s: Sitio) => `
vec3 geometryPosition=-vViewPosition,geometryNormal=normal,geometryViewDir=normalize(vViewPosition),geometryClearcoatNormal=vec3(0.);
#ifdef USE_CLEARCOAT
geometryClearcoatNormal=clearcoatNormal;
#endif
IncidentLight directLight;
getSpotLightInfo(spotLights[${s.suya}],geometryPosition,directLight);
if(directLight.visible&&dot(geometryNormal,directLight.direction)>0.){
  directLight.color*=sombra(vSpotLightCoord[${s.suya}]);
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
}
${s.suya === 0 ? `for(int i=2;i<4;i++){
  getSpotLightInfo(spotLights[i],geometryPosition,directLight);
  if(directLight.visible)reflectedLight.directDiffuse+=saturate(dot(geometryNormal,directLight.direction))*directLight.color*BRDF_Lambert(material.diffuseColor);
}` : ''}
vec3 enMundo=inverseTransformDirection(geometryNormal,viewMatrix);
vec3 irradiance=getHemisphereLightIrradiance(hemisphereLights[0],geometryNormal);
vec3 iblIrradiance=PI*uAmbienteK*textureLod(uAmbiente,enMundo,${NIVELES}.).rgb;
vec3 rebota=reflect(-geometryViewDir,geometryNormal);
rebota=inverseTransformDirection(normalize(mix(rebota,geometryNormal,material.roughness*material.roughness)),viewMatrix);
vec3 radiance=uAmbienteK*textureLod(uAmbiente,rebota,material.roughness*${NIVELES}.).rgb,clearcoatRadiance=vec3(0.);
#ifdef USE_CLEARCOAT
clearcoatRadiance=uAmbienteK*textureLod(uAmbiente,inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix),material.clearcoatRoughness*${NIVELES}.).rgb;
#endif
`

/** Cambia el cálculo de luz de un material de three.js por el de aquí. Se llama dentro de onBeforeCompile. */
export function abarata(p: THREE.WebGLProgramParametersWithUniforms, s: Sitio) {
  for (const k of ['uAmbiente', 'uAmbienteK', 'uSombra', 'uSombraDe'] as const) p.uniforms[k] = s[k]
  p.fragmentShader = p.fragmentShader
    .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\nuniform samplerCube uAmbiente;uniform float uAmbienteK;${SOMBRA}`)
    .replace('#include <lights_fragment_begin>', LUZ(s))
    .replace('#include <lights_fragment_maps>', '')
}
