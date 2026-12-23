import * as THREE from 'three'
import figura from '../fotos/veta/figura.webp'
import nogalM from '../fotos/veta/nogal-m.webp'
import pinoM from '../fotos/veta/pino-m.webp'
import sapelliM from '../fotos/veta/sapelli-m.webp'

/**
 * Las tres maderas en una sola textura de tres capas. Llegan en dos tiempos: primero una versión ligera, para que la
 * escena salga cuanto antes; con todo en marcha, la grande, que se sube a la gráfica a franjas, una por fotograma.
 */
export type Vetas = {
  uVeta: { value: THREE.Texture }
  /** Negativo: se lee con más detalle. Solo en el fotograma definitivo, que promedia muchas muestras */
  uSesgo: { value: number }
  /** Dibujo muy ancho y suave de las tres maderas */
  figura: THREE.Texture
  /** El pino ligero, para pintar el suelo de espiga */
  imagen: CanvasImageSource
  /** Trae las maderas grandes. Avisa cuando ya están puestas. Con algo en movimiento espera: subirlas daría tirones */
  mejora: (movil: boolean, sigue: () => boolean, calma: () => boolean) => Promise<boolean>
  /** La gráfica ha perdido lo que guardaba: se vuelven a hacer las ligeras. Las grandes, con otra `mejora` */
  rehace: () => void
  tirar: () => void
}

/** Lo que mide el dibujo, en metros: a lo ancho y a lo largo de la fibra. El nogal va a otra escala: ver materiales.ts */
export const ANCHO_VETA = 0.8
export const LARGO_VETA = 2

const CAPAS = [pinoM, sapelliM, nogalM]

export async function cargarVetas(r: THREE.WebGLRenderer, aniso: number): Promise<Vetas> {
  const lee = new THREE.TextureLoader()
  const [fig, ...tres] = await Promise.all([figura, ...CAPAS].map((q) => lee.loadAsync(q)))
  for (const q of [fig, ...tres]) {
    q.colorSpace = THREE.NoColorSpace
    q.wrapS = q.wrapT = THREE.RepeatWrapping
    q.generateMipmaps = q === fig
    if (q !== fig) q.minFilter = THREE.LinearFilter
  }
  // De la imagen en gris salen cuatro datos: tono, pendiente del relieve, tornasol y poro
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, f: { value: fig }, capa: { value: 0 }, zona: { value: new THREE.Vector2(0, 1) } },
    vertexShader: 'varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t,f;uniform int capa;uniform vec2 zona;varying vec2 q;
void main(){
  const float d=1./2048.;
  float c=texture2D(t,q).r,a=texture2D(t,q-vec2(d,0.)).r,b=texture2D(t,q+vec2(d,0.)).r;
  float lejos=texture2D(t,q-vec2(d*4.,0.)).r+texture2D(t,q+vec2(d*4.,0.)).r+texture2D(t,q-vec2(d*8.,0.)).r+texture2D(t,q+vec2(d*8.,0.)).r;
  vec3 fi=texture2D(f,vec2(q.x,zona.x+zona.y*q.y)).rgb;
  gl_FragColor=vec4(c,clamp(.5+(a-b)*.9,0.,1.),capa==0?fi.r:capa==1?fi.g:fi.b,clamp((lejos*.25-c)*3.,0.,1.));
}`,
  })
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  plano.frustumCulled = false
  const cam = new THREE.Camera()
  const nueva = (lado: number) => {
    const rt = new THREE.WebGLArrayRenderTarget(lado, lado, 3)
    Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso, colorSpace: THREE.NoColorSpace, format: THREE.RGBAFormat })
    rt.depthBuffer = false
    return rt
  }
  /** Pinta una franja de una capa; con la última se hacen los niveles de lejos */
  const pasa = (rt: THREE.WebGLArrayRenderTarget, capa: number, de: THREE.Texture, y = 0, alto = rt.height, fin = true) => {
    const antes = r.getRenderTarget()
    m.uniforms.t.value = de
    m.uniforms.capa.value = capa
    m.uniforms.zona.value.set(y / rt.height, alto / rt.height)
    rt.texture.generateMipmaps = fin
    rt.viewport.set(0, y, rt.width, alto)
    // Sin recorte, cada franja borraría las anteriores: el borrado no hace caso del viewport
    rt.scissor.set(0, y, rt.width, alto)
    rt.scissorTest = true
    r.setRenderTarget(rt, capa)
    r.render(plano, cam)
    r.setRenderTarget(antes)
  }
  const ligera = () => {
    const rt = nueva(1024)
    tres.forEach((q, i) => pasa(rt, i, q, 0, 1024, i === 2))
    for (const q of tres) q.dispose() // solo lo de la gráfica: las imágenes se quedan por si hay que rehacerlas
    return rt
  }
  let puesta = ligera()
  const imagen = tres[0].image as CanvasImageSource
  const uVeta = { value: puesta.texture as THREE.Texture }

  return {
    uVeta, uSesgo: { value: 0 }, figura: fig, imagen,
    async mejora(movil, sigue, calma) {
      const { hd } = await import('./vetasHd')
      const lado = movil ? 1536 : 2048
      const FRANJA = lado / 8
      const rt = nueva(lado)
      const cuadro = () => new Promise((ok) => requestAnimationFrame(ok))
      for (const [capa, url] of hd[movil ? 'movil' : 'mesa'].entries()) {
        const toda = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
        for (let y = 0; y < lado; y += FRANJA) {
          // La imagen se descodifica fuera del hilo principal; aquí solo se sube una octava parte
          const b = await createImageBitmap(toda, 0, lado - y - FRANJA, lado, FRANJA, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })
          do await cuadro()
          while (sigue() && !calma())
          if (!sigue()) {
            rt.dispose()
            return false
          }
          const t = new THREE.Texture(b as unknown as HTMLImageElement)
          Object.assign(t, { colorSpace: THREE.NoColorSpace, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true })
          pasa(rt, capa, t, y, FRANJA, capa === 2 && y + FRANJA >= lado)
          t.dispose()
          b.close()
        }
        toda.close()
      }
      uVeta.value = rt.texture
      puesta.dispose()
      puesta = rt
      return true
    },
    rehace() {
      puesta.dispose()
      puesta = ligera()
      uVeta.value = puesta.texture
    },
    tirar() {
      puesta.dispose()
      fig.dispose()
      m.dispose()
      plano.geometry.dispose()
    },
  }
}
