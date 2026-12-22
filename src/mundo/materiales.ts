import * as THREE from 'three'
import { ACABADOS, type NombreAcabado } from '../puerta/acabados'
import veta from '../fotos/veta.webp'

export type Madera = {
  mat: THREE.MeshPhysicalMaterial
  cambia: (n: NombreAcabado, ya?: boolean) => void
  /** true mientras la mano de barniz sigue bajando */
  avanza: (dt: number) => boolean
}

/** Madera o lacado, con poro y barniz. El color nuevo baja por la pieza como una mano de barniz. */
export function madera(vetas: THREE.Texture, n: NombreAcabado): Madera {
  const u: Record<string, { value: THREE.Color | THREE.Vector3 | THREE.Texture | number }> = { uVeta: { value: vetas }, uPaso: { value: 1 } }
  for (const k of [0, 1]) Object.assign(u, { [`uA${k}`]: { value: new THREE.Color() }, [`uB${k}`]: { value: new THREE.Color() }, [`uV${k}`]: { value: new THREE.Vector3() }, [`uR${k}`]: { value: new THREE.Vector3() } })
  const mat = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.2 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAo;varying vec2 vVeta;varying float vAlto,vAo;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvVeta=uv*vec2(1.55,.42);vAlto=(modelMatrix*vec4(transformed,1.)).y;vAo=aAo;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vVeta;varying float vAlto,vAo;uniform sampler2D uVeta;uniform float uPaso;uniform vec3 uA0,uB0,uV0,uR0,uA1,uB1,uV1,uR1;`)
      .replace('#include <color_fragment>', `vec3 ve=texture2D(uVeta,vVeta).rgb;
float corte=mix(2.9,-.3,uPaso)+(ve.g-.5)*.14;
float nuevo=smoothstep(corte-.03,corte+.03,vAlto);
float k0=dot(ve,uV0),k1=dot(ve,uV1),kk=mix(k0,k1,nuevo);
vec3 rr=mix(uR0,uR1,nuevo);
float filo=nuevo*(1.-smoothstep(corte,corte+.3,vAlto))*step(.001,1.-uPaso);
vec3 tono=mix(mix(uA0,uB0,k0),mix(uA1,uB1,k1),nuevo);
// La madera barnizada es más honda; el lacado se queda como está
tono=pow(tono,vec3(1.+.34*rr.z));
diffuseColor.rgb*=tono*mix(vec3(.5,.42,.4),vec3(1.),vAo);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rr.x+(kk-.4)*.2*rr.z-filo*.2,.08,1.);')
      // El poro se nota al tacto: relieve sacado de la propia veta
      .replace('#include <normal_fragment_maps>', `vec3 dpx=dFdx(vViewPosition),dpy=dFdy(vViewPosition);
float hx=dFdx(kk),hy=dFdy(kk);vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float de=dot(dpx,r1);
float lejos=1.-smoothstep(3.,9.,length(vViewPosition));
vec3 nr=abs(de)*normal-sign(de)*(hx*r1+hy*r2)*.0011*rr.z*lejos;float ln=dot(nr,nr);
if(ln>1e-22&&ln<1e10)normal=nr*inversesqrt(ln);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=rr.y;')
      .replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(2.));\n#include <opaque_fragment>')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=vAo*vAo;reflectedLight.directDiffuse*=mix(1.,vAo,.5);reflectedLight.directSpecular*=vAo;')
  }
  mat.customProgramCacheKey = () => 'madera-mundo'
  let ahora = n
  const pon = (k: 0 | 1, q: NombreAcabado) => {
    const c = ACABADOS[q]
    const lisa = c.a.slice(1, 3) !== c.b.slice(1, 3) && Math.abs(parseInt(c.a.slice(1, 3), 16) - parseInt(c.b.slice(1, 3), 16)) > 24
    ;(u[`uA${k}`].value as THREE.Color).set(c.a)
    ;(u[`uB${k}`].value as THREE.Color).set(c.b)
    ;(u[`uV${k}`].value as THREE.Vector3).fromArray(c.v)
    ;(u[`uR${k}`].value as THREE.Vector3).set(c.r + (lisa ? 0.12 : 0.04), lisa ? 0.28 : 0.42, lisa ? 1 : 0.06)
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

let vetas: Promise<THREE.Texture> | null = null
export function cargarVeta(aniso: number) {
  vetas ??= new THREE.TextureLoader().loadAsync(veta).then((t) => {
    t.colorSpace = THREE.NoColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = aniso
    return t
  })
  return vetas
}

/** Suelo de espiga: tablillas con su veta y su tono, en grises, para teñirlo después. */
export function espiga(vetas: THREE.Texture, aniso: number) {
  const N = 1024
  const c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d')!
  x.fillStyle = '#777'
  x.fillRect(0, 0, N, N)
  const img = vetas.image as CanvasImageSource & { width: number; height: number }
  const an = N / 8
  const la = an * 4
  let s = 7
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  const tabla = (px: number, py: number, w: number, h: number) => {
    const t = 178 + azar() * 60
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
      x.globalAlpha = 0.35
      x.filter = 'grayscale(1) invert(1) contrast(1.3)'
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
  for (let i = 0; i < 8; i++) for (let j = 0; j < 1; j++) {
    tabla(i * an, i * an, la, an)
    tabla(i * an + la, i * an + an - la + an * 0, an, la)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  return t
}
