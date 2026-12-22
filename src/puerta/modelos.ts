import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Clave } from '../datos'
import veta from '../fotos/veta.webp'
import { ACABADOS, type NombreAcabado } from './acabados'

const glb = import.meta.glob<string>('../modelos/*.glb', { query: '?url', import: 'default', eager: true })
const luces = import.meta.glob<string>('../modelos/*-luz.webp', { query: '?url', import: 'default', eager: true })

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const texturas = new THREE.TextureLoader()

/** Colores tal como salen en las fotos. */
export const COMO_LA_FOTO: Record<Clave, Record<string, NombreAcabado>> = {
  castellana: { marco: 'pino', panel: 'sapelli' },
  entrada: { marco: 'sapelli', moldura: 'sapelliclaro' },
  seguridad: { marco: 'nogal', cerco: 'roble' },
  lacadas: { marco: 'gris' },
  blanca: { marco: 'blanco' },
  armario: { marco: 'hueso', cuerpo: 'blanco' },
  vestidor: { marco: 'hueso', cuerpo: 'nogaloscuro' },
}

const fijo = (color: string, metalness: number, roughness: number) => ({ color, metalness, roughness })
const FIJOS: Record<string, ReturnType<typeof fijo>> = {
  laton: fijo('#d9a441', 1, 0.24),
  acero: fijo('#c3c8cb', 1, 0.3),
  negro: fijo('#1b1c1d', 0.4, 0.46),
  tela1: fijo('#f3f1ec', 0, 0.95),
  tela2: fijo('#3d6f63', 0, 0.95),
  tela3: fijo('#c9bfae', 0, 0.95),
  tela4: fijo('#24282e', 0, 0.95),
  tela5: fijo('#d98a4f', 0, 0.95),
}

type Uni = { value: THREE.Color | THREE.Vector3 | THREE.Texture | number }
export type Madera = { mat: THREE.MeshStandardMaterial; u: Record<string, Uni>; pon: (lado: 0 | 1, n: NombreAcabado) => void; ahora: NombreAcabado }

/** Madera o lacado. El cambio de acabado baja por la pieza como una mano de barniz. */
export function madera(vetas: THREE.Texture, ao: THREE.Texture | null, n: NombreAcabado): Madera {
  const u: Record<string, Uni> = {
    uVeta: { value: vetas }, uPaso: { value: 1 },
    uA0: { value: new THREE.Color() }, uB0: { value: new THREE.Color() }, uV0: { value: new THREE.Vector3() }, uR0: { value: 0 },
    uA1: { value: new THREE.Color() }, uB1: { value: new THREE.Color() }, uV1: { value: new THREE.Vector3() }, uR1: { value: 0 },
  }
  const mat = new THREE.MeshStandardMaterial({ aoMap: ao, roughness: 0.5 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVeta;varying float vAlto;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvVeta=uv*vec2(1.55,.42);vAlto=(modelMatrix*vec4(transformed,1.)).y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vVeta;varying float vAlto;uniform sampler2D uVeta;uniform float uPaso,uR0,uR1;uniform vec3 uA0,uB0,uV0,uA1,uB1,uV1;`)
      .replace('#include <color_fragment>', `vec3 ve=texture2D(uVeta,vVeta).rgb;
float corte=mix(2.62,-.28,uPaso)+(ve.g-.5)*.14;
float nuevo=smoothstep(corte-.03,corte+.03,vAlto);
float k0=dot(ve,uV0),k1=dot(ve,uV1),kk=mix(k0,k1,nuevo);
float filo=nuevo*(1.-smoothstep(corte,corte+.3,vAlto));
diffuseColor.rgb*=mix(mix(uA0,uB0,k0),mix(uA1,uB1,k1),nuevo);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(uR0,uR1,nuevo)+(kk-.4)*.16-filo*.2,.08,1.);')
      .replace('#include <aomap_fragment>', !ao ? '' : '#include <aomap_fragment>\nreflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.6);reflectedLight.directSpecular*=ambientOcclusion;')
  }
  mat.customProgramCacheKey = () => (ao ? 'madera' : 'madera-sin-luz')
  const m: Madera = {
    mat, u, ahora: n,
    pon(lado, q) {
      const c = ACABADOS[q]
      ;(u[`uA${lado}`].value as THREE.Color).set(c.a)
      ;(u[`uB${lado}`].value as THREE.Color).set(c.b)
      ;(u[`uV${lado}`].value as THREE.Vector3).fromArray(c.v)
      u[`uR${lado}`].value = c.r
      if (lado) m.ahora = q
    },
  }
  m.pon(0, n)
  m.pon(1, n)
  return m
}

export type Pieza = { malla: THREE.Mesh; papel: string; centro: THREE.Vector3; base: THREE.Vector3; lejos: THREE.Vector3; giro: THREE.Vector3; a: number; b: number }
export type Mueble = {
  clave: Clave
  raiz: THREE.Group // se coloca y se gira
  dentro: THREE.Group // centrado, apoyado en el suelo
  ancho: number
  hoja: THREE.Group | null
  cerco: THREE.Group | null
  maderas: Record<string, Madera>
  materiales: THREE.Material[]
  piezas: Pieza[]
  /** 0 cerrado, 1 abierto */
  abre: (x: number) => void
}

let vetas: THREE.Texture | null = null
const listo = (t: THREE.Texture) => {
  t.colorSpace = THREE.NoColorSpace
  return t
}

export async function cargarVeta(aniso: number) {
  vetas ??= listo(await texturas.loadAsync(veta))
  vetas.wrapS = vetas.wrapT = THREE.RepeatWrapping
  vetas.anisotropy = aniso
  return vetas
}

export async function cargar(clave: Clave, aniso: number): Promise<Mueble> {
  const vetas = await cargarVeta(aniso)
  const [g, ao] = await Promise.all([cargador.loadAsync(glb[`../modelos/${clave}.glb`]), texturas.loadAsync(luces[`../modelos/${clave}-luz.webp`])])
  listo(ao)
  ao.flipY = false
  ao.channel = 1
  return monta(clave, g.scene, vetas, ao)
}

const ANCHO = 0.86
const ALTO = 2.04
export const ease = (x: number) => 1 - (1 - x) ** 3
export const entre = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))
export const suave = (x: number) => x * x * (3 - 2 * x)

function monta(clave: Clave, escena: THREE.Object3D, vetas: THREE.Texture, ao: THREE.Texture): Mueble {
  const maderas: Record<string, Madera> = {}
  const otros: Record<string, THREE.Material> = {}
  const raiz = new THREE.Group()
  const dentro = new THREE.Group()
  raiz.add(dentro)
  const grupos: Record<string, THREE.Group> = {}
  const manillas: THREE.Object3D[] = []
  const mallas: THREE.Mesh[] = []
  escena.updateMatrixWorld(true)
  escena.traverse((o) => o instanceof THREE.Mesh && mallas.push(o))
  const caja = new THREE.Box3()
  for (const m of mallas) {
    const dato = { ...m.parent?.userData, ...m.userData } as { papel: string; grupo: string }
    const n = (m.material as THREE.Material).name
    const tipo = COMO_LA_FOTO[clave][n]
    if (tipo) m.material = (maderas[n] ??= madera(vetas, ao, tipo)).mat
    else
      m.material = otros[n] ??= n === 'luz'
        ? new THREE.MeshBasicMaterial({ color: '#fff1cf', toneMapped: false })
        : new THREE.MeshStandardMaterial({ ...FIJOS[n], aoMap: ao })
    m.castShadow = m.receiveShadow = n !== 'luz'
    m.geometry.computeBoundingBox()
    caja.union(m.geometry.boundingBox!)
    m.userData.papel = dato.papel
    const g = (grupos[dato.grupo] ??= new THREE.Group())
    if (dato.papel?.endsWith('-manilla')) manillas.push(m)
    g.add(m)
  }
  const puerta = !!grupos.hoja
  const ancho = caja.max.x - caja.min.x
  dentro.position.x = puerta ? -ANCHO / 2 : -(caja.max.x + caja.min.x) / 2
  for (const g of Object.values(grupos)) dentro.add(g)

  /** Cuelga un grupo de un eje vertical en x, z */
  const eje = (g: THREE.Object3D, x: number, z: number) => {
    const e = new THREE.Group()
    e.position.set(x, 0, z)
    for (const h of [...g.children]) {
      h.position.x -= x
      h.position.z -= z
      e.add(h)
    }
    g.add(e)
    return e
  }
  let abre: Mueble['abre']
  if (puerta) {
    const der = clave === 'castellana' || clave === 'lacadas' || clave === 'blanca'
    const e = eje(grupos.hoja, der ? ANCHO : 0, 0.0225)
    // La manilla gira sobre su cuello
    const cx = 0.0711 - (der ? ANCHO : 0)
    const cy = ALTO - (448 / 920) * ALTO
    const eje2 = new THREE.Group()
    eje2.position.set(cx, cy, 0)
    for (const h of manillas) {
      h.position.x -= cx
      h.position.y -= cy
      eje2.add(h)
    }
    e.add(eje2)
    abre = (x) => {
      e.rotation.y = (der ? 1 : -1) * x * 1.92
      eje2.rotation.z = -0.6 * Math.sin(Math.PI * entre(Math.abs(x), 0, 0.35))
    }
  } else {
    const n = Object.keys(grupos).filter((k) => k !== 'cuerpo').sort()
    const ejes = n.map((k, i) => {
      if (k.startsWith('cajon')) return { g: grupos[k], s: 0, i }
      const b = new THREE.Box3()
      for (const h of grupos[k].children) b.union((h as THREE.Mesh).geometry.boundingBox!)
      const izq = i % 2 === 0
      return { g: eje(grupos[k], izq ? b.min.x : b.max.x, 0.0015), s: izq ? -1 : 1, i }
    })
    abre = (x) => {
      for (const e of ejes) {
        const p = suave(entre(x, e.i * 0.07, 0.62 + e.i * 0.07))
        if (e.s) e.g.rotation.y = e.s * p * 1.75
        else e.g.position.z = p * (0.07 + 0.075 * e.i)
      }
    }
  }

  const piezas: Pieza[] = clave === 'castellana' ? despiece(mallas) : []
  return { clave, raiz, dentro, ancho, hoja: grupos.hoja ?? null, cerco: grupos.cerco ?? null, maderas, materiales: [...Object.values(maderas).map((m) => m.mat), ...Object.values(otros)], piezas, abre }
}

/** Dónde flota cada pieza antes de montarse y en qué momento entra (a..b del montaje). */
function despiece(mallas: THREE.Mesh[]): Pieza[] {
  let s = 11
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
  return mallas.map((m) => {
    const papel = m.userData.papel as string
    const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3())
    const x = c.x - ANCHO / 2
    const y = c.y / ALTO - 0.5
    const l = new THREE.Vector3()
    let a = 0
    let b = 1
    const fila = 1 - c.y / ALTO
    if (papel === 'montante') [l.x, a, b] = [Math.sign(x) * 0.62, 0.42, 0.66]
    else if (papel === 'travesano') [l.z, l.y, a, b] = [0.02, y * 0.24, 0, 0.3]
    else if (papel === 'peinazo') [l.z, l.y, a, b] = [-0.3, y * 0.24, 0.06 + fila * 0.1, 0.34 + fila * 0.1]
    else if (papel === 'cuarteron') [l.z, l.y, l.x, a, b] = [0.62 + azar() * 0.12, y * 0.24, x * 0.75, 0.12 + fila * 0.18, 0.42 + fila * 0.18]
    else if (papel === 'cerradura') [l.x, a, b] = [-0.86, 0.68, 0.82]
    else if (papel === 'bisagra') [l.x, l.z, a, b] = [0.86, 0.1, 0.72 + fila * 0.06, 0.88 + fila * 0.06]
    else if (papel === 'herraje') [l.z, a, b] = [1.5, 0.8, 0.98]
    else if (papel === 'cerco') [l.x, l.y, l.z] = Math.abs(x) > 0.3 ? [Math.sign(x) * 1.6, 0, -0.5] : [0, 1.1, -0.5]
    else if (papel === 'tapajuntas') [l.x, l.y, l.z] = Math.abs(x) > 0.3 ? [Math.sign(x) * 1.9, 0, 0.7] : [0, 1.3, 0.7]
    const q = papel === 'cuarteron' ? 0.24 : papel === 'peinazo' ? 0.18 : 0.05
    return { malla: m, papel, centro: c, base: m.position.clone(), lejos: l, giro: new THREE.Vector3(azar() * q, azar() * q, azar() * q * 0.5), a, b }
  })
}
