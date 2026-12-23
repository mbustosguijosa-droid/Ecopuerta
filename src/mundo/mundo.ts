import type { Diseno } from '../pedido/tipos'
import * as THREE from 'three'
import type { Lugar, Mundo, Vista } from './api'
import { DENTRO, FUERA, SALAS } from './colores'
import { canal } from '../medidor/canal'
import { calidad } from './calidad'
import { crearFachada, halo } from './fachada'
import { COMO_LA_FOTO, PORTADA } from './fila'
import { crearHoja, type Hoja } from './hoja'
import { cono, cubo, sombraFina, type Sitio } from './luz'
import { cargarImagen } from './materiales'
import { pantalla } from './pantalla'
import { crearSala, sitio } from './sala'
import { cargarVetas } from './vetas'
import luzFachada from './luz/fachada.webp'
import luzSala from './luz/sala.webp'

const entre = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))
const suave = (x: number) => x * x * (3 - 2 * x)
const masSuave = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
const mezcla = THREE.MathUtils.lerp
const damp = THREE.MathUtils.damp

const PASO_FIJO = 1 / 120
/** Un número que persigue a otro con peso, como una puerta que cierra sola. */
class Muelle {
  v = 0
  constructor(public x = 0, public meta = x, private k = 60, private c = 13) {}
  /** A pasos cortos e iguales: el recorrido es el mismo a 30, a 60 o a 144 fotogramas por segundo */
  paso(dt: number) {
    if (this.v === 0 && this.x === this.meta) return false
    for (let q = dt; q > 1e-5; q -= PASO_FIJO) {
      const h = Math.min(q, PASO_FIJO)
      this.v += ((this.meta - this.x) * this.k - this.v * this.c) * h
      this.x += this.v * h
    }
    if (Math.abs(this.v) < 0.0005 && Math.abs(this.meta - this.x) < 0.0003) {
      this.x = this.meta
      this.v = 0
    }
    return true
  }
  ya(x: number) {
    this.x = this.meta = x
    this.v = 0
  }
}

export type Aviso = {
  /** g: por dónde va la fila; caja: la puerta de la portada en píxeles; llegada: 0 fuera, 1 en la galería */
  g: number
  llegada: number
  lugar: Lugar
  caja: [number, number, number, number]
}

export const ORDEN = ['entrada', 'seguridad', 'lacadas', 'blanca', 'castellana'] as const
const TIEMPO = 4.6 // segundos en cruzar

/**
 * La curva de color de la casa: hasta tres cuartos de luz, cada color sale tal como se ha elegido, y de ahí para
 * arriba se recoge poco a poco hacia el blanco. Las curvas de serie echan un velo gris a la madera o encienden el verde.
 */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float m = max( color.r, max( color.g, color.b ) );
  if ( m < .62 ) return color;
  float n = 1. - .1444 / ( m - .24 );
  return mix( color * ( n / m ), vec3( n ), ( 1. - 1. / ( .22 * ( m - n ) + 1. ) ) );
}`)

/** Un estudio de luces para los reflejos: paneles grandes y un ambiente frío. */
function ambiente(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  const caja = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: '#5c5a50', side: THREE.BackSide }))
  s.add(caja)
  const panel = (w: number, h: number, x: number, y: number, z: number, c: string, k: number) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    q.position.set(x, y, z)
    q.lookAt(0, 0, 0)
    s.add(q)
  }
  // Arriba, una lámina de luz: es la raya clara que se dibuja en el canto alto de cada cuarterón
  panel(5, 1.5, -1.2, 3.3, 1.4, '#fff1dc', 15)
  // A los lados, ventanas altas y estrechas: dan forma al latón y al acero
  panel(0.7, 5, -5.2, 0.4, 2.6, '#ffe9cc', 9)
  panel(0.5, 5, 5.2, 0.6, 2.2, '#f2fff6', 8)
  panel(1.6, 0.9, 1.8, 1.9, 5.6, '#ffe9cc', 5)
  // Detrás de quien mira, la sala: lo que ven de frente los herrajes planos
  panel(9, 2.6, 0, 0.6, 5.9, '#fff4e6', 0.5)
  // Detrás, la luz de las hornacinas: perfila los cantos
  panel(6, 1, 0, 2, -5.5, '#ffcb95', 1.8)
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: '#5e4a38' }))
  suelo.rotation.x = -Math.PI / 2
  suelo.position.y = -3.4
  s.add(suelo)
  const t = cubo(r, s, 256)
  s.traverse((q) => {
    if (!(q instanceof THREE.Mesh)) return
    q.geometry.dispose()
    q.material.dispose()
  })
  return t
}

/** true si dibuja el procesador, sin tarjeta gráfica */
function sinGrafica(r: THREE.WebGLRenderer) {
  const gl = r.getContext()
  const e = gl.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
}

export async function crearMundo(lienzo: HTMLCanvasElement, alPintar: (a: Aviso) => void, quieto: boolean): Promise<Mundo & { enPunto: (x: number, fino?: boolean, fija?: boolean) => void }> {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, depth: false, powerPreference: 'high-performance' })
  // El sistema puede quitarle la gráfica a la página, sobre todo un móvil al cambiar de aplicación. Mientras falta no se
  // dibuja; al volver hay que rehacer lo que solo existía en ella
  let falta = false
  let perdidas = 0
  let recupera = () => {}
  const alPerder = () => {
    falta = true
    perdidas++
  }
  const alVolver = () => recupera()
  lienzo.addEventListener('webglcontextlost', alPerder)
  lienzo.addEventListener('webglcontextrestored', alVolver)
  r.toneMapping = THREE.CustomToneMapping
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  const aniso = Math.min(8, r.capabilities.getMaxAnisotropy())
  const [vetas, lFachada, lSala] = await Promise.all([cargarVetas(r, aniso), cargarImagen(luzFachada), cargarImagen(luzSala)])
  const movil = matchMedia('(pointer:coarse)').matches
  const escena = new THREE.Scene()
  const cielo = new THREE.Color('#06281f')
  const niebla = new THREE.Fog(SALAS[0][0], 9, 24)
  escena.background = cielo.clone()
  escena.fog = niebla
  const cam = new THREE.PerspectiveCamera(30, 1, 0.08, 70)

  // El foco de la galería sigue a la puerta que está delante
  const foco = new THREE.SpotLight(DENTRO.luz, 30, 16, 0.42, 0.85, 1.2)
  const cenital = new THREE.HemisphereLight(FUERA.relleno, FUERA.calle, 0)
  const RELLENO = [FUERA.relleno, '#f4f7f6', FUERA.calle, '#8c9a84'].map((q) => new THREE.Color(q))
  const LADO = movil ? 1024 : 1536

  // Fuera
  const casa = crearFachada(vetas, lFachada, PORTADA.ancho / 1000, PORTADA.alto / 1000, FUERA)
  // El orden cuenta: los sombreadores toman la luz 0 para la puerta de la portada y la 1 para las de dentro
  escena.add(casa.g, foco, foco.target, cenital)
  const sombraFuera = sombraFina(casa.frente, LADO, 1.5, 6.5, r)
  casa.frente.shadow.normalBias = 0.012
  const sombraDentro = sombraFina(foco, LADO, 1, 11, r)
  foco.shadow.normalBias = 0.014
  let estudio = ambiente(r)
  const uAmbiente = { value: estudio.texture }
  const uAmbienteK = { value: 0.2 }
  const uSombraDe = { value: new THREE.Vector4(LADO, 0.0004, 0, 0) }
  const uFocoMira = { value: new THREE.Vector3() }
  const uFocoColor = { value: new THREE.Color() }
  const uCielo = { value: new THREE.Color() }
  const uTierra = { value: new THREE.Color() }
  const uEspejo = { value: 1 }
  const comun = { uAmbiente, uAmbienteK, uSombraDe, uCielo, uTierra, uEspejo }
  const mirada = (l: THREE.SpotLight) => ({ value: new THREE.Vector3().subVectors(l.position, l.target.position).normalize() })
  // A la puerta le llega algo menos de luz y más blanca que a la pared: así cada madera enseña su color
  const color = (l: THREE.SpotLight, k = 1) => ({ value: l.color.clone().lerp(new THREE.Color('#fff'), 0.45).multiplyScalar(l.intensity * k) })
  const [ra0, ra1] = casa.focos
  const deFuera: Sitio = {
    fuera: true,
    u: {
      ...comun, uSombra: { value: sombraFuera }, uSombraMat: { value: casa.frente.shadow.matrix },
      uFoco: { value: casa.frente.position }, uFocoMira: mirada(casa.frente), uFocoColor: color(casa.frente, 0.6), uFocoCono: { value: cono(casa.frente) },
      uRasante0: { value: ra0.position }, uRasante1: { value: ra1.position }, uRasanteMira0: mirada(ra0), uRasanteMira1: mirada(ra1), uRasanteColor: color(ra0), uRasanteCono: { value: cono(ra0) },
    },
  }
  const uSombra = { value: sombraDentro }
  const uSombraMat = { value: foco.shadow.matrix }
  const uFocoPuerta = { value: new THREE.Color() }
  const deDentro: Sitio = { fuera: false, u: { ...comun, uSombra, uSombraMat, uFoco: { value: foco.position }, uFocoMira, uFocoColor: uFocoPuerta, uFocoCono: { value: cono(foco) } } }
  const puerta = crearHoja(vetas, PORTADA, deFuera)
  puerta.cerco(true)
  puerta.raiz.position.y = 0.002
  escena.add(puerta.raiz)

  // Dentro
  const N = ORDEN.length
  const sala = crearSala(vetas, { uAmbiente, uAmbienteK, uSombraDe, uSombra, uSombraMat, uFoco: { value: foco.position }, uFocoMira, uFocoColor, uCielo, uTierra }, lSala, { uCuna: casa.uCuna, uCunaLuz: casa.uCunaLuz }, aniso, N, SALAS, DENTRO.luz, DENTRO.calida)
  escena.add(sala.g)
  const hojas: Hoja[] = ORDEN.map((m) => {
    const h = crearHoja(vetas, COMO_LA_FOTO[m], deDentro)
    escena.add(h.raiz)
    return h
  })
  /** `vaiven`: lo que se balancea cada hoja con la fila; `atento`: cuánto le hace caso al cursor */
  const poses = hojas.map(() => ({ vaiven: new Muelle(0, 0, 95, 9.5), atento: new Muelle(0, 0, 70, 13) }))

  // De delante a detrás: lo que queda tapado no se llega a calcular
  const turno = (q: THREE.Object3D, n: number) => q.traverse((x) => { x.renderOrder = n })
  turno(puerta.raiz, -4)
  turno(casa.malla, -3)
  hojas.forEach((h) => turno(h.raiz, -2))
  turno(sala.g, -1)
  // Motas de polvo en la luz
  const NP = 140
  const motas = new Float32Array(NP * 3)
  for (let i = 0; i < NP; i++) motas.set([Math.random() * 5 - 2, Math.random() * 2.7, Math.random() * 5 - 3], i * 3)
  const polvo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motas, 3)),
    new THREE.PointsMaterial({ size: 0.016, map: halo([[0, 'rgba(255,240,215,1)'], [1, 'rgba(255,240,215,0)']], 32, 32), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  polvo.frustumCulled = false
  escena.add(polvo)

  // Reflejo del suelo: la escena a media resolución y dos pasadas de desenfoque a un cuarto
  const lienzoReflejo = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  const espejo = lienzoReflejo(), borron = lienzoReflejo(), reflejo = lienzoReflejo()
  borron.depthBuffer = reflejo.depthBuffer = false
  const mBorra = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t;uniform vec2 d;varying vec2 q;
void main(){
  vec3 s=texture2D(t,q).rgb*.227;
  s+=(texture2D(t,q+d*1.385).rgb+texture2D(t,q-d*1.385).rgb)*.3162;
  s+=(texture2D(t,q+d*3.231).rgb+texture2D(t,q-d*3.231).rgb)*.0703;
  gl_FragColor=vec4(s,1.);
}`,
  })
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mBorra)
  plano.frustumCulled = false
  const cam2 = new THREE.PerspectiveCamera()
  sala.uRef.value = reflejo.texture
  let firmaReflejo = NaN

  // Las sombras solo se vuelven a calcular cuando algo que las hace se ha movido de forma visible
  let firmaFuera = NaN, firmaDentro = NaN
  function sombrea(ya = false) {
    const fuera = Math.round(puerta.angulo() * (lugar === 'fuera' ? 90 : 700))
    let dentro = foco.position.x * 3.1 + foco.position.z * 7.7
    hojas.forEach((h, i) => {
      const { position: p, rotation: q } = h.raiz
      if (h.raiz.visible) dentro += (i + 1.3) * (p.x + p.z * 1.7 + q.y * 2.3 + h.angulo() * 3.7 + h.version() * 11 + 1)
    })
    dentro = Math.round(dentro * 700)
    if (ya || (casa.malla.visible && fuera !== firmaFuera)) casa.frente.shadow.needsUpdate = true
    if (ya || dentro !== firmaDentro) foco.shadow.needsUpdate = true
    firmaFuera = fuera
    firmaDentro = dentro
  }

  // Estado
  let lugar: Lugar = 'fuera'
  let t = 0 // 0 fuera, 1 en la galería
  let llega: (() => void) | null = null
  let W = 1, H = 1, estrecho = false
  let encima = false
  let plantada = false // la cámara no se mueve aunque la puerta se abra: para la imagen que cierra la página
  let bajo = -1 // la puerta de la fila que está bajo el cursor
  const tocado = { x: 9, y: 9 }
  const raton = { x: 0, y: 0, mx: 0, my: 0 }
  const rendija = new Muelle(0.085, 0.085, 26, 5.5) // entreabierta, como en la imagen de carga
  const pesa = PORTADA.tirador === 'barra' // blindada: tarda más en arrancar y en parar
  const manivela = new Muelle(0, 0, 190, 19)
  const g = new Muelle(0, 0, 46, 13.5)
  let libre = false
  let cogida = false
  let desde = 0 // dónde estaba la fila al cogerla
  let elegida = -1
  const cfg = new Muelle(0, 0, 30, 10.5)
  const giro = new Muelle(0, 0, 60, 11)
  const abre = new Muelle(0, 0, 42, 8)
  const cerca = new Muelle(0, 0, 34, 11)
  let vista: Vista = 'entera'
  const marco = { x0: 0, y0: 0, x1: 1, y1: 1, cx: 0.5, cy: 0.5, h: 1, w: 1 }
  const quiere = { ...marco }
  let vivo = true, visto = true, cuadro = 0, antes = 0, reloj = 0
  /** Polvo y respiración de la puerta: se apagan solos si nadie toca nada, y la escena deja de dibujarse */
  let vida = 1, tocada = 0, pintado = 0
  let anterior = 0 // la fila en el fotograma de antes
  const cal = calidad(movil, sinGrafica(r))
  const pant = pantalla(r, vetas.uSesgo, uSombraDe, cal.blanda)

  const v = new THREE.Vector3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const mira = new THREE.Vector3()
  const TAN = Math.tan((15 * Math.PI) / 180)

  /** Cámara de la portada, de la galería y del configurador. Todas miran casi de frente. */
  const camFuera = (o: THREE.Vector3) => o.set(estrecho ? 0 : -0.34, estrecho ? 1.3 : 1.36, estrecho ? Math.max(6.4, 0.86 / (TAN * (W / H))) : 6.15)
  const lejos = () => (estrecho ? 7.8 : 5.35)
  const camSala = (x: number, o: THREE.Vector3) => sitio(x, o).add(v.set(estrecho ? 0 : -0.66, 1.3, lejos()))

  function coloca(dt: number) {
    const inerte = quieto ? 0 : 1
    const sigue = (a: number, b: number) => (Math.abs(a - b) < 0.006 ? a : damp(a, b, 4.2, dt))
    raton.x = sigue(raton.x, raton.mx)
    raton.y = sigue(raton.y, raton.my)

    // La puerta de la portada: respira entreabierta y, al pulsarla, da la vuelta la cerradura (o baja la manilla) y cede
    const T = t * TIEMPO
    const abierta = lugar === 'fuera' ? 0 : masSuave(entre(T, pesa ? 0.5 : 0.44, pesa ? 2.62 : 2.5) ** (pesa ? 1.02 : 0.88))
    rendija.meta = encima ? 0.24 : 0.085 + Math.sin(reloj * 1.1) * 0.018 * inerte
    rendija.paso(dt)
    manivela.meta = lugar === 'fuera' ? (encima ? (pesa ? 0.35 : 0.75) : 0) : T < 0.8 ? 1 : 0
    manivela.paso(dt)
    puerta.manilla(manivela.x)
    // El resbalón salta, la hoja vence su peso, corre y se frena contra el tope
    const salta = T > 0.26 ? Math.sin((T - 0.26) * (pesa ? 11 : 15)) * Math.exp((0.26 - T) * (pesa ? 5 : 6.5)) * (pesa ? 0.03 : 0.022) : 0
    const frena = Math.sin(Math.max(0, T - 2.2) * 4.6) * Math.exp(-Math.max(0, T - 2.2) * 2.4) * 0.07 * entre(T, 2.2, 2.6)
    const hueco = mezcla(Math.max(0, rendija.x), 1.84, abierta) + salta + frena
    puerta.abre(-hueco)

    // Cruzar: un solo movimiento, que arranca despacio y se posa al otro lado
    const k = plantada ? 0 : masSuave(entre(T, 0.55, TIEMPO))
    camFuera(a)
    camSala(g.x, b)
    const pos = cam.position
    const kx = suave(entre(k, 0, 0.5))
    // Un paso corto hacia atrás para dejar sitio, como ante cualquier puerta
    pos.z = mezcla(a.z, b.z, k) + (lugar === 'fuera' || plantada ? 0 : suave(entre(T, 0, 0.7)) * (1 - suave(entre(T, 0.7, 2))) * 0.12 * inerte)
    // Primero se centra con el hueco, lo cruza y luego se abre hacia la fila
    const cruce = -0.02
    pos.x = k < 0.5 ? mezcla(a.x, cruce, kx) : mezcla(cruce, b.x, suave(entre(k, 0.62, 1)))
    if (t >= 1) pos.copy(b)
    else pos.y = mezcla(a.y, b.y, k) + (plantada ? 0 : 1) * Math.sin(entre(T, 0.8, 3.6) * Math.PI * 4) * 0.009 * inerte
    const pasoFuera = 1 - k
    pos.x += raton.x * (0.2 * pasoFuera + 0.09 * k) * inerte
    pos.y -= raton.y * (0.1 * pasoFuera + 0.045 * k) * inerte
    mira.set(pos.x * (1 - 0.0) - raton.x * 0.05, mezcla(estrecho ? 1.13 : 1.2, estrecho ? 1.02 : 1.14, k), pos.z - 6)
    if (t < 1) mira.x = mezcla(a.x, pos.x, k) + 0.0

    // El encuadre: un desplazamiento de la lente, sin torcer la perspectiva
    let sx = estrecho ? 0 : 0.17 * (1 - suave(entre(k, 0, 0.42)))
    let sy = mezcla(estrecho ? -0.075 : 0, estrecho ? 0.135 : 0.015, k)
    let fov = 30 + Math.sin(entre(k, 0.1, 0.95) * Math.PI) * 9 * inerte

    // Configurador: la puerta elegida se adelanta y la cámara va hasta ella
    const c = suave(Math.min(1, Math.max(0, cfg.x)))
    for (const q of ['cx', 'cy', 'w', 'h'] as const) marco[q] = damp(marco[q], quiere[q], 6, dt)
    const e = elegida >= 0 ? hojas[elegida] : null
    let atras = 0 // lo que la cámara se aleja de más para que la puerta quepa en un hueco pequeño
    if (e && c > 0) {
      const alto = e.ahora.alto / 1000 + 0.2
      const ancho = e.ahora.ancho / 1000 + 0.34 + Math.abs(Math.sin(abre.x)) * 0.2
      const d0 = Math.max(alto / (2 * TAN * marco.h * 0.86), ancho / (2 * TAN * (W / H) * marco.w * 0.9))
      const lado = e.ahora.mano === 'izquierda' ? 1 : -1
      const D = mezcla(d0, 1.75, cerca.x)
      atras = Math.max(0, D - 7) * c
      sitio(elegida, a)
      a.x += cerca.x * lado * (e.ahora.ancho / 2000 - 0.17)
      const yy = mezcla(alto / 2 - 0.07, 1.06, cerca.x)
      b.set(a.x + raton.x * 0.1 * inerte, yy + 0.16 - raton.y * 0.05 * inerte, a.z + 0.7 + D)
      pos.lerp(b, c)
      mira.lerp(v.set(a.x, yy, a.z), c)
      sx = mezcla(sx, marco.cx - 0.5, c)
      sy = mezcla(sy, 0.5 - marco.cy, c)
      fov = mezcla(fov, 30, c)
    }
    cam.fov = fov
    cam.lookAt(mira)
    cam.setViewOffset(W, H, -sx * W, sy * H, W, H)

    // La fila: la de delante de frente; las que vienen, de canto; las que pasan se apartan
    let activas = false
    // Al arrastrar, la de delante se balancea y se lo pasa a las demás, una detrás de otra
    const primera = THREE.MathUtils.clamp(Math.round(g.x), 0, N - 1)
    for (let q = 0; q < N; q++) for (const i of q ? [primera + q, primera - q] : [primera]) {
      if (i < 0 || i >= N) continue
      const { vaiven, atento } = poses[i]
      vaiven.meta = (q ? poses[i + (i > primera ? -1 : 1)].vaiven.x * 0.9 : THREE.MathUtils.clamp(-g.v * 0.085, -0.24, 0.24)) * inerte
      vaiven.paso(dt)
      atento.meta = i === bajo && elegida < 0 && t >= 1 ? inerte : 0
      atento.paso(dt)
    }
    // Salir de la fila y volver a ella es el mismo giro sobre el canto, de ida y de vuelta
    const pivota = Math.sin(c * Math.PI) * 0.34 * inerte
    hojas.forEach((h, i) => {
      const d = i - g.x
      const { vaiven, atento } = poses[i]
      const suya = i === elegida ? c : 0
      const s = Math.sign(d)
      const f = suave(entre(Math.abs(d), 0.04, 0.92))
      const lado = h.ahora.mano === 'izquierda' ? 1 : -1
      const w = h.ahora.ancho / 1000
      let y = d > 0 ? -1.12 * f : 1.3 * f
      // Al entrar en la galería se van girando una detrás de otra
      if (t < 1) y -= (1 - suave(entre(T, 2.5 + i * 0.16, 3.9 + i * 0.16))) * 0.5
      // Con otra elegida, el resto se pone de canto y espera
      if (elegida >= 0 && i !== elegida) y = mezcla(y, s >= 0 ? -1.38 : 1.4, c)
      // La que está bajo el cursor se vuelve hacia quien mira y cede la manilla
      y = y * (1 - 0.16 * atento.x) + vaiven.x * (1 - suya) - (i === primera ? (1 - f) * atento.x * 0.07 * lado : 0)
      const { position: donde, rotation: rot } = h.raiz
      sitio(i, donde)
      if (d < 0) donde.x -= (estrecho ? 0.5 : 1.6) * f * Math.min(1, -d)
      donde.z += 0.7 * suya + 0.05 * atento.x * (1 - suya)
      rot.y = mezcla(y + (i === primera && elegida < 0 ? raton.x * 0.07 : 0), giro.x + raton.x * 0.05, suya) + (i === elegida ? pivota * lado : 0)
      const ang = i === elegida ? abre.x : 0
      h.abre(ang)
      h.manilla(Math.max(0, atento.x) * 0.55 * (1 - suya) + (i === elegida ? entre(abre.v, 0.15, 1.2) : 0))
      h.raiz.visible = d < 4.5 && d > -2.2 && t > 0.02
      if (h.avanza(dt)) activas = true
      // La sombra de contacto va con la hoja aunque esté abierta
      const q = sala.sombras[i]
      const px = ((lado * w) / 2) * (Math.cos(ang) - 1), pz = (w / 2) * Math.sin(ang)
      q.position.x = donde.x + px * Math.cos(rot.y) + pz * Math.sin(rot.y)
      q.position.z = donde.z - px * Math.sin(rot.y) + pz * Math.cos(rot.y)
      q.rotation.y = rot.y - lado * ang
      q.scale.set(w + 0.2, 1, 0.3)
      q.visible = h.raiz.visible
    })
    // Luces: de la noche a la galería
    const den = suave(entre(k, 0.3, 0.72))
    const lx = elegida >= 0 ? mezcla(g.x, elegida, c) : g.x
    const tenue = 1 - 0.45 * c
    casa.malla.visible = puerta.raiz.visible = k < 0.8
    // Tras una puerta casi cerrada solo se ve la primera de la fila
    if (lugar === 'fuera') hojas.forEach((h, i) => { h.raiz.visible = i < 2 })
    // Cerrada no asoma nada al suelo; la mancha crece con el hueco y su borde lo pone el canto de la hoja
    const w = PORTADA.ancho / 1000
    const [cx, cz] = [w / 2 - w * Math.cos(hueco), -w * Math.sin(hueco)]
    const l = casa.uCunaLuz.value
    const corta = cz > l.z ? l.x + ((cx - l.x) * -l.z) / (cz - l.z) : w / 2
    casa.uCuna.value.set(-w / 2, THREE.MathUtils.clamp(corta, -w / 2, w / 2), PORTADA.alto / 1000, 11 * (1 - den) * suave(entre(hueco, 0.12, 0.8)))
    uAmbienteK.value = mezcla(0.2, 0.46, den)
    cenital.intensity = mezcla(0.9, 0.5, den) * (1 - 0.3 * c)
    cenital.color.lerpColors(RELLENO[0], RELLENO[1], den)
    cenital.groundColor.lerpColors(RELLENO[2], RELLENO[3], den)
    uCielo.value.copy(cenital.color).multiplyScalar(cenital.intensity)
    uTierra.value.copy(cenital.groundColor).multiplyScalar(cenital.intensity)
    foco.intensity = mezcla(30, 33, den) * (1 + 0.12 * c)
    uFocoColor.value.copy(foco.color).multiplyScalar(foco.intensity)
    uFocoPuerta.value.set(1, 1, 1).lerp(foco.color, 0.3).multiplyScalar(foco.intensity * 0.8)
    sitio(lx, a)
    foco.target.position.set(a.x + 0.02, 0.95, a.z + 0.7 * c)
    foco.position.set(a.x - 1.75, 3.7, a.z + 3.3 + 0.7 * c)
    uFocoMira.value.subVectors(foco.position, foco.target.position).normalize()
    r.toneMappingExposure = mezcla(1.14, 1.36, den) + Math.sin(entre(k, 0.25, 0.75) * Math.PI) * 0.35 * inerte
    ;(escena.background as THREE.Color).copy(cielo).lerp(niebla.color, den)
    // La niebla se aleja con ella: si no, en el móvil velaría de verde la puerta que se está haciendo
    niebla.near = mezcla(26, 8.5, den) + atras
    niebla.far = mezcla(60, 23, den) + atras
    sala.luz(lx, tenue)
    const mp = polvo.material as THREE.PointsMaterial
    mp.opacity = (quieto ? 0 : 0.32) * (0.35 + 0.65 * den) * (1 - 0.6 * c)
    polvo.position.set(a.x, Math.sin(reloj * 0.12) * 0.1, a.z + 1.6 + Math.sin(reloj * 0.07) * 0.2)
    if (k < 0.4) polvo.position.set(0, 0.05, 0.6)
    polvo.rotation.y = reloj * 0.018
    sombrea()
    return activas
  }

  function refleja() {
    // Desde fuera no se ve; al cruzar entra poco a poco
    sala.uFuerza.value = casa.malla.visible ? suave(entre(t, 0.12, 0.34)) : 1
    if (!sala.uFuerza.value) return
    cam.updateMatrixWorld()
    // Si no se ha movido nada de lo que refleja, vale el de antes
    let firma = firmaDentro + (elegida + 2) * cfg.x + W * 0.01 + H * 0.007 + r.toneMappingExposure
    cam.matrixWorld.elements.forEach((q, i) => { firma += q * (i + 1.7) * 1.31 })
    cam.projectionMatrix.elements.forEach((q, i) => { firma += q * (i + 2.3) * 1.17 })
    for (const h of hojas) firma += h.tono()
    if (firma === firmaReflejo) return
    firmaReflejo = firma
    cam2.position.setFromMatrixPosition(cam.matrixWorld)
    cam2.position.y *= -1
    v.set(0, 0, -1).applyQuaternion(cam.quaternion)
    a.copy(cam.position).add(v)
    a.y *= -1
    cam2.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    cam2.up.x *= -1
    cam2.up.z *= -1
    cam2.lookAt(a)
    cam2.projectionMatrix.copy(cam.projectionMatrix)
    cam2.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
    cam2.updateMatrixWorld()
    sala.uMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse)
    const veian = [sala.suelo, ...sala.sombras, casa.malla, puerta.raiz, polvo].map((q) => [q, q.visible] as const)
    for (const [q] of veian) q.visible = false
    const au = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    r.setRenderTarget(espejo)
    r.clear()
    r.render(escena, cam2)
    // Más desenfoque de arriba abajo que de lado, como en un suelo encerado
    for (const [de, a, x, y] of [[espejo, borron, 1.15, 0], [borron, reflejo, 0, 2.6]] as const) {
      mBorra.uniforms.t.value = de.texture
      mBorra.uniforms.d.value.set(x / a.width, y / a.height)
      r.setRenderTarget(a)
      r.render(plano, cam2)
    }
    r.setRenderTarget(null)
    r.shadowMap.autoUpdate = au
    for (const [q, x] of veian) q.visible = x
  }

  const esquina = (x: number, y: number) => {
    v.set(x, y, 0.03).project(cam)
    return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]
  }
  let porPoner: Diseno | null = null
  function aplica() {
    if (!porPoner || elegida < 0) return
    hojas[elegida].pon(porPoner)
    if (quieto) hojas[elegida].avanza(9)
    porPoner = null
  }
  let dicho = ''
  function pinta(dt: number) {
    aplica()
    const act = coloca(dt)
    refleja()
    pant.mueve(escena, cam, dt)
    const w = PORTADA.ancho / 2000
    const p = lugar === 'fuera' ? [esquina(-w, PORTADA.alto / 1000), esquina(w, 0)] : [[0, 0], [0, 0]]
    const caja = [p[0][0], p[0][1], p[1][0] - p[0][0], p[1][1] - p[0][1]].map((q) => Math.round(q * 2) / 2) as Aviso['caja']
    // La página solo se entera si algo ha cambiado: así no se recoloca nada en balde
    const nuevo = `${g.x.toFixed(4)} ${t} ${lugar} ${caja}`
    if (nuevo !== dicho) {
      dicho = nuevo
      alPintar({ g: g.x, llegada: t, lugar, caja })
    }
    return act
  }

  let corrige: 'sube' | 'baja' | false = false // hay que cambiar de nitidez en el próximo momento tranquilo
  let movia = false
  let reposa = false // nada se mueve: toca el fotograma definitivo
  const bucle = (ms: number) => {
    cuadro = 0
    if (falta) return
    // Todo quieto: en vez de repetir el mismo dibujo, se afina
    if (reposa) {
      antes = 0
      if (pant.afina(escena, cam)) pide()
      return
    }
    const seguido = antes > 0
    const real = seguido ? Math.max(0, ms - antes) / 1000 : 1 / 60
    // Con todo quieto menos el polvo, basta la mitad de los fotogramas
    if (seguido && !movia && ms - pintado < 26) return pide()
    antes = pintado = ms
    const inicio = performance.now()
    // El movimiento va con el reloj: en un aparato lento hay menos fotogramas, no más lentitud
    const dt = Math.min(0.1, real || 0.016)
    vida = damp(vida, !quieto && ms - tocada < 200 ? 1 : 0, 7, dt)
    if (vida < 0.02) vida = 0
    reloj += dt * vida
    if (lugar === 'cruzando') {
      t = Math.min(1, t + dt / TIEMPO)
      if (t >= 1) {
        lugar = 'sala'
        llega?.()
        llega = null
      }
    }
    // Inercia de la fila: rueda libre y, cuando pierde fuerza, se posa en una puerta
    let mueve = false
    if (libre) {
      // La misma frenada sea cual sea el ritmo: velocidad e integral exactas
      const f = Math.exp(-2.6 * dt)
      g.x += (g.v * (1 - f)) / 2.6
      g.v *= f
      const fin = fuera(g.x) !== 0 // al pasar el extremo la recoge el muelle, sin dejarla correr
      if (Math.abs(g.v) < 0.75 || fin) {
        libre = false
        g.meta = Math.min(N - 1, Math.max(0, posa(g.x + g.v * 0.22)))
      }
      mueve = true
    } else if (cogida) g.v = damp(g.v, (g.x - anterior) / dt, 14, dt) // sujeta y quieta, las hojas dejan de balancearse
    else mueve = g.paso(dt)
    anterior = g.x
    for (const m of [cfg, giro, abre, cerca]) if (m.paso(dt)) mueve = true
    if (cfg.meta === 0 && cfg.x < 0.002 && Math.abs(abre.x) < 0.004 && elegida >= 0) elegida = -1
    // Cambiar de nitidez cuesta un fotograma: nunca a mitad del cruce, y a mejor solo cuando todo está quieto
    if (corrige && lugar !== 'cruzando' && (corrige === 'baja' || !movia)) {
      corrige = false
      medir()
    }
    const act = pinta(dt)
    const raton2 = Math.max(Math.abs(raton.x - raton.mx), Math.abs(raton.y - raton.my)) >= 0.006
    const marcha = (['cx', 'cy', 'w', 'h'] as const).some((q) => Math.abs(marco[q] - quiere[q]) > 0.0004)
    const meneo = poses.some((q) => q.vaiven.v !== 0 || q.atento.v !== 0) || manivela.v !== 0
    const sigue = lugar === 'cruzando' || mueve || act || cogida || raton2 || marcha || meneo || (rendija.v !== 0 && encima)
    if (movia && sigue && !corrige) corrige = cal.cuenta(real * 1000)
    if (!sigue) cal.olvida()
    movia = sigue
    canal.datos = { nivel: cal.nivel, niveles: cal.niveles, js: performance.now() - inicio }
    reposa = !(sigue || vida > 0 || rendija.v !== 0 || corrige)
    pide()
  }
  /** Cuánto se ha pasado la fila de un extremo, con su signo */
  const fuera = (x: number) => Math.min(0, x) + Math.max(0, x - (N - 1))
  /** Qué parte del gesto sigue la fila cuando ya se ha pasado `x`; `cede` y `lleva` son su suma y la vuelta atrás */
  const tension = (x: number) => (x ? 0.45 / (1 + 6 * x) : 1)
  const cede = (dedo: number) => (Math.sqrt(1 + 5.4 * dedo) - 1) / 6
  const lleva = (x: number) => (x + 3 * x * x) / 0.45
  // Un gesto corto pero decidido basta para pasar una puerta
  const posa = (x: number) => (Math.abs(x - desde) > 0.2 && Math.abs(x - desde) < 1 ? desde + Math.sign(x - desde) : Math.round(x))
  const pide = () => {
    if (vivo && visto && !falta && !cuadro) cuadro = requestAnimationFrame(bucle)
  }
  const despierta = () => {
    reposa = false
    pide()
  }
  /** Alguien ha tocado algo: la escena despierta */
  const toca = () => {
    tocada = performance.now()
    if (!vida) antes = 0
    despierta()
  }
  const medir = () => {
    if (falta) return // al volver la gráfica se mide otra vez
    W = lienzo.clientWidth || 1
    H = lienzo.clientHeight || 1
    estrecho = W / H < 0.85
    pant.mide(W, H, cal.densidad(W * H), cal.dpr)
    const e = Math.min(1, cal.dpr) * (movil ? 0.42 : 0.5)
    espejo.setSize(Math.round(W * e), Math.round(H * e))
    for (const q of [borron, reflejo]) q.setSize(Math.round((W * e) / 2), Math.round((H * e) / 2))
    firmaReflejo = NaN
    cam.aspect = W / H
    pinta(0.0001)
    despierta()
  }
  const encuadra = () => {
    quiere.w = quiere.x1 - quiere.x0
    quiere.h = quiere.y1 - quiere.y0
    quiere.cx = (quiere.x0 + quiere.x1) / 2
    quiere.cy = (quiere.y0 + quiere.y1) / 2
  }
  /** Con movimiento reducido, cada cambio llega de una vez */
  const directo = () => {
    if (!quieto) return
    for (const m of [g, cfg, giro, abre, cerca]) m.ya(m.meta)
    Object.assign(marco, quiere)
  }
  const mirar = (q: Vista) => {
    vista = q
    abre.meta = q === 'abierta' ? 1.25 : 0
    cerca.meta = q === 'detalle' ? 1 : 0
    giro.meta = q === 'perfil' ? -0.72 : q === 'abierta' ? -0.2 : 0
    directo()
    toca()
  }
  const rayo = new THREE.Raycaster()
  const p2 = new THREE.Vector2()

  const ro = new ResizeObserver(() => {
    if (lienzo.clientWidth !== W || lienzo.clientHeight !== H) medir()
  })
  medir()
  // Todo compilado y subido a la gráfica antes de enseñarlo: ni un tirón al cruzar
  for (const x of [1, 0]) {
    t = x
    coloca(0.0001)
    for (const h of hojas) h.raiz.visible = true
    for (const destino of [espejo, null]) {
      r.setRenderTarget(destino)
      const listo = r.compileAsync(escena, cam)
      r.setRenderTarget(null) // mientras se espera puede pintarse un cuadro, y no debe caer en el reflejo
      await listo
    }
    sombrea(true)
    firmaReflejo = NaN
    refleja()
    pant.prueba(escena, cam, 1)
  }
  if (!vivo) throw new Error('Cerrado')
  // Con todo caliente, cuánto cuesta el momento más cargado: a tamaño entero y a un cuarto, sin tocar el lienzo
  {
    const gl = r.getContext()
    const uno = new Uint8Array(4)
    const cuesta = (parte: number) => {
      let mejor = Infinity
      // Varios fotogramas seguidos: la gráfica tarda un momento en despertar y cuenta el mejor
      const hasta = performance.now() + 90
      for (let i = 0; i < 2 || (i < 12 && performance.now() < hasta); i++) {
        const q = performance.now()
        firmaReflejo = NaN
        refleja()
        pant.prueba(escena, cam, parte)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, uno)
        mejor = Math.min(mejor, performance.now() - q)
      }
      return mejor
    }
    const de = t
    t = 0.5
    lugar = 'cruzando'
    coloca(0.0001)
    cuesta(0.5)
    const [todo, cuarto] = [cuesta(1), cuesta(0.5)]
    const punto = Math.max(0, (todo - cuarto) / 0.75)
    const porMillon = (punto * 1e6) / (W * H * cal.dpr ** 2)
    cal.elige(Math.max(0, todo - punto), porMillon, W * H)
    pant.coste(Math.max(0, todo - punto), porMillon)
    lugar = 'fuera'
    t = de
    manivela.ya(0)
    medir()
  }
  tocada = performance.now()
  ro.observe(lienzo)
  // La madera grande llega después, sin prisa, y solo si la conexión no va contada
  const red = (navigator as { connection?: { saveData?: boolean } }).connection
  const trae = () => {
    const vez = perdidas
    if (cal.fija || red?.saveData) return
    vetas.mejora(movil, () => vivo && vez === perdidas).then((si) => {
      if (!si || !reposa) return
      pant.repasa()
      pide()
    }, () => {})
  }
  recupera = async () => {
    const vez = perdidas
    vetas.rehace()
    estudio.dispose()
    estudio = ambiente(r)
    uAmbiente.value = estudio.texture
    for (const l of [casa.frente, foco]) r.initRenderTarget(l.shadow.map!)
    // Los sombreadores también se han perdido: se compilan sin parar la página
    for (const destino of [espejo, null]) {
      r.setRenderTarget(destino)
      const listo = r.compileAsync(escena, cam)
      r.setRenderTarget(null)
      await listo
    }
    if (!vivo || vez !== perdidas) return // se ha vuelto a perder mientras tanto: lo hará la siguiente vuelta
    // Todo sigue donde estaba (el lugar, la puerta, el diseño): solo hay que volver a dibujarlo
    falta = false
    antes = 0
    cal.olvida()
    sombrea(true)
    pant.olvida()
    medir()
    trae()
  }
  if (perdidas) {
    // Se perdió mientras se preparaba todo
    if (!r.getContext().isContextLost()) recupera()
  } else trae()

  return {
    entrar(deGolpe) {
      if (lugar !== 'fuera') return Promise.resolve()
      encima = false
      if (deGolpe || quieto) {
        t = 1
        lugar = 'sala'
        toca()
        return Promise.resolve()
      }
      lugar = 'cruzando'
      toca()
      return new Promise((ok) => { llega = ok })
    },
    ir(i) {
      libre = false
      g.meta = Math.min(N - 1, Math.max(0, i))
      directo()
      toca()
    },
    arrastrar(dx) {
      if (!cogida) desde = Math.round(g.x)
      if (!cogida) anterior = g.x
      cogida = true
      bajo = -1
      libre = false
      const paso = (-dx / W) * (estrecho ? 1.8 : 2.5)
      // En los extremos, la fila cede cada vez menos. Cuenta todo lo que lleva el dedo, no cada tirón suelto: así da
      // igual que lleguen muchos avisos cortos o pocos largos, y al volver con el dedo se deshace el mismo camino
      const f = fuera(g.x)
      const q = g.x - f + Math.sign(f) * lleva(Math.abs(f)) + paso
      const w = fuera(q)
      g.x = q - w + Math.sign(w) * cede(Math.abs(w))
      g.meta = g.x
      toca()
    },
    soltar(vx) {
      cogida = false
      // Pasado el extremo, la fila sale con la velocidad que llevaba ella, no con la del dedo
      g.v = THREE.MathUtils.clamp((-vx / W) * (estrecho ? 1.8 : 2.5), -5.5, 5.5) * tension(Math.abs(fuera(g.x)))
      libre = !quieto
      if (quieto) g.ya(Math.min(N - 1, Math.max(0, posa(g.x + g.v * 0.22))))
      toca()
    },
    async configurar(i) {
      if (i === null) {
        cfg.meta = 0
        mirar('entera')
        toca()
        return
      }
      aplica()
      elegida = i
      libre = false
      g.meta = i
      cfg.meta = 1
      Object.assign(marco, quiere)
      directo()
      toca()
      await new Promise((ok) => setTimeout(ok, quieto ? 0 : 900))
    },
    disenar(d) {
      if (elegida < 0) return
      // Un deslizador avisa varias veces por fotograma: solo se rehace la puerta con la última
      porPoner = d
      toca()
    },
    mirar,
    girar(dx) {
      if (vista === 'detalle') return
      giro.meta += dx * 0.008
      toca()
    },
    encuadre(x0, y0, x1, y1) {
      Object.assign(quiere, { x0, y0, x1, y1 })
      encuadra()
      directo()
      toca()
    },
    puntero(x, y) {
      raton.mx = x
      raton.my = y
      // Si el cursor ya no está donde se tocó, es que ha pasado a un texto o a un botón
      if (x !== tocado.x || y !== tocado.y) bajo = -1
      toca()
    },
    encima(si) {
      encima = si
      toca()
    },
    tocar(x, y) {
      rayo.setFromCamera(p2.set(x, -y), cam)
      let mejor = -1
      let lejos = Infinity
      hojas.forEach((h, i) => {
        const q = h.raiz.visible ? h.toca(rayo.ray) : Infinity
        if (q < lejos) {
          lejos = q
          mejor = i
        }
      })
      if (!movil && !cogida) {
        bajo = mejor
        Object.assign(tocado, { x, y })
      }
      return mejor
    },
    async foto(ancho = 1200, alto = 1600) {
      // Si justo ahora falta la gráfica, se le da un momento: el pedido merece ir con su foto
      for (let i = 0; i < 40 && falta && vivo; i++) await new Promise((ok) => setTimeout(ok, 200))
      if (falta || !vivo) throw new Error('Sin imagen')
      aplica()
      const h = hojas[Math.max(0, elegida)]
      const an = h.ahora.ancho / 1000
      const al = h.ahora.alto / 1000
      // Las luces se quedan todas: los sombreadores cuentan con ellas
      const otros = [...escena.children.filter((q) => q !== casa.g && q !== h.raiz && !(q instanceof THREE.Light)), casa.malla].filter((q) => q.visible)
      const guarda = { b: escena.background, f: escena.fog, e: r.toneMappingExposure, y: h.raiz.rotation.y }
      for (const q of otros) q.visible = false
      escena.background = new THREE.Color('#e9edee')
      escena.fog = null
      h.raiz.rotation.y = 0
      h.abre(0)
      // Un color recién elegido entra fundiéndose: la foto va ya con el definitivo, y en pantalla sigue el fundido
      const pasos = [h.marco, h.panel].map((q) => q.mat.uniforms.uPaso)
      const iban = pasos.map((q) => q.value)
      for (const q of pasos) q.value = 1
      const c = new THREE.PerspectiveCamera(16, ancho / alto, 0.1, 40)
      const D = Math.max((al + 0.24) / (2 * Math.tan((8 * Math.PI) / 180)), (an + 0.3) / (2 * Math.tan((8 * Math.PI) / 180) * (ancho / alto)))
      c.position.copy(h.raiz.position).add(v.set(0, al / 2, D))
      sombrea(true)
      const sal = pant.foto(escena, c, ancho, alto)
      pasos.forEach((q, i) => { q.value = iban[i] })
      sombrea(true)
      for (const q of otros) q.visible = true
      escena.background = guarda.b
      escena.fog = guarda.f
      r.toneMappingExposure = guarda.e
      h.raiz.rotation.y = guarda.y
      medir()
      return new Promise((ok, mal) => sal.toBlob((q) => (q ? ok(q) : mal(new Error('Sin imagen'))), 'image/jpeg', 0.9))
    },
    ver(si) {
      if (visto === si) return
      visto = si
      antes = 0
      toca()
    },
    /** Solo para pruebas: deja el cruce en un punto */
    enPunto(x: number, fino = false, fija = false) {
      plantada = fija
      visto = false
      cancelAnimationFrame(cuadro)
      cuadro = 0
      lugar = 'cruzando'
      for (let i = 0; i < 40; i++) {
        t = (x * i) / 39
        coloca((x * TIEMPO) / 39)
      }
      pinta(0.001)
      // Para sacar las imágenes de carga: el fotograma definitivo, de una vez
      if (fino) while (pant.afina(escena, cam));
    },
    parar() {
      vivo = false
      cancelAnimationFrame(cuadro)
      ro.disconnect()
      lienzo.removeEventListener('webglcontextlost', alPerder)
      lienzo.removeEventListener('webglcontextrestored', alVolver)
      for (const h of [...hojas, puerta]) h.tirar()
      escena.traverse((q) => {
        if (q instanceof THREE.Light || q instanceof THREE.InstancedMesh) q.dispose()
        if (!(q instanceof THREE.Mesh || q instanceof THREE.Points)) return
        q.geometry.dispose()
        const m = q.material as THREE.MeshStandardMaterial & Partial<THREE.ShaderMaterial>
        m.map?.dispose()
        for (const u of Object.values(m.uniforms ?? {})) if (u.value instanceof THREE.Texture) u.value.dispose()
        m.dispose()
      })
      vetas.tirar()
      pant.tirar()
      for (const q of [estudio, espejo, borron, reflejo]) q.dispose()
      plano.geometry.dispose()
      mBorra.dispose()
      r.dispose()
    },
  }
}
