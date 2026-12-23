import * as THREE from 'three'

/**
 * Lo que se ve en el lienzo, que siempre tiene los puntos de verdad de la pantalla.
 *  - En movimiento, la escena se dibuja a la nitidez que dé la gráfica y se amplía con un filtro que no emborrona.
 *  - En cuanto se queda quieta, se repite a tamaño entero moviendo la cámara menos de un punto cada vez, y se
 *    promedia: cantos y vetas quedan como en una foto. Entra fundiéndose, sin salto, y ahí se queda.
 */
export type Pantalla = {
  /** Tamaño de página, puntos por punto de página y la mayor nitidez que se va a pedir en movimiento */
  mide: (w: number, h: number, densidad: number, nitidez: number) => void
  /**
   * Un fotograma en movimiento, a esa nitidez. `funde`: con la cámara quieta, lo definitivo se va en un suspiro;
   * si se mueve no, porque mezclarlo dejaría una puerta fantasma sobre la que avanza
   */
  mueve: (e: THREE.Scene, c: THREE.PerspectiveCamera, dt: number, nitidez: number, funde: boolean) => void
  /** Una pasada más del fotograma definitivo. Devuelve false cuando está terminado */
  afina: (e: THREE.Scene, c: THREE.PerspectiveCamera) => boolean
  /** Ha cambiado un detalle sin que nada se mueva (la madera grande): se repasa sobre lo que ya hay */
  repasa: () => void
  /** Lo ya dibujado no vale (la gráfica lo ha perdido): el próximo fotograma empieza de cero */
  olvida: () => void
  /** Lo que cuesta un fotograma, en ms: fijo y por millón de puntos */
  coste: (fijo: number, punto: number) => void
  /** Dibuja sin enseñarlo, para medir */
  prueba: (e: THREE.Scene, c: THREE.PerspectiveCamera, nitidez: number) => void
  foto: (e: THREE.Scene, c: THREE.PerspectiveCamera, w: number, h: number) => HTMLCanvasElement
  tirar: () => void
}

/** Cuánto detalle de más se lee en las vetas en movimiento, para que se parezcan a las del fotograma definitivo */
const SESGO = -0.3

/** Reparto de Halton: puntos bien repartidos por muchos que se tomen */
const halton = (i: number, b: number) => {
  let f = 1, x = 0
  for (; i > 0; i = Math.floor(i / b)) x += (f /= b) * (i % b)
  return x
}

export function pantalla(r: THREE.WebGLRenderer, uSesgo: { value: number }, uSombraDe: { value: THREE.Vector4 }, blanda: boolean, grano: (k: number) => void): Pantalla {
  // Con esta marca three.js trata el lienzo aparte como si fuera la pantalla: mismos tonos y mismos sombreadores
  const lienzo = (samples: number) => {
    const q = new THREE.WebGLRenderTarget(4, 4, { samples, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' })
    return Object.assign(q, { isXRRenderTarget: true })
  }
  const marcha = lienzo(4)
  marcha.scissorTest = true // se usa solo la esquina que toca: cambiar de nitidez no obliga a rehacerlo
  let toma: THREE.WebGLRenderTarget | null = null
  let suma: THREE.WebGLRenderTarget | null = null
  const u = { t: { value: null as THREE.Texture | null }, s: { value: null as THREE.Texture | null }, mide: { value: new THREE.Vector2(1, 1) }, lado: { value: new THREE.Vector2(1, 1) }, k: { value: 0 }, a: { value: 1 }, amplia: { value: 0 }, ruido: { value: 0 } }
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    uniforms: u,
    vertexShader: 'varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t,s;uniform vec2 mide,lado;uniform float k,a,amplia,ruido;varying vec2 q;
// Ampliar en cinco lecturas con los pesos de Catmull-Rom: conserva los cantos. mide: lo dibujado; lado: el lienzo
vec4 punto(vec2 p){return vec4(texture2D(t,clamp(p,vec2(.5),mide-.5)/lado).rgb,1.);}
vec3 crece(vec2 uv){
  vec2 p=uv*mide,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 c0=c-1.,c3=c+2.,cm=c+w2/w;
  vec4 r=punto(vec2(cm.x,c0.y))*(w.x*w0.y)+punto(vec2(c0.x,cm.y))*(w0.x*w.y)
    +punto(cm)*(w.x*w.y)+punto(vec2(c3.x,cm.y))*(w3.x*w.y)+punto(vec2(cm.x,c3.y))*(w.x*w3.y);
  return clamp(r.rgb/r.a,0.,1.);
}
void main(){
  vec3 c=vec3(0.);
  if(k<1.)c=amplia>0.?crece(q):texture2D(t,q*mide/lado).rgb;
  if(k>0.)c=mix(c,texture2D(s,q).rgb,k);
  // Una pizca de grano al pasar a 8 bits: los degradados largos no hacen escalones
  if(ruido>0.)c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,a);
}`,
  })
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  plano.frustumCulled = false
  const cam = new THREE.Camera()
  let W = 1, H = 1, D = 1, Q = 1
  let n = 0 // muestras ya sumadas
  let N = 16
  let franja = 0
  let franjas = 1
  let ve = 0 // cuánto se ve el definitivo, de 0 a 1
  let repaso = false
  let ms: [number, number] = [2, 2]
  const planea = () => {
    const e = ms[0] + (ms[1] * W * H * D * D) / 1e6
    // Lo que sigue vivo en la página (textos, botones) no debe notar que se está afinando
    franjas = Math.min(8, Math.max(1, Math.round(e / 9)))
    N = blanda ? 4 : Math.round(Math.min(20, Math.max(8, 1400 / e)))
  }
  const pasa = (a: THREE.WebGLRenderTarget | null) => {
    r.setRenderTarget(a)
    const auto = r.autoClear
    r.autoClear = false
    r.render(plano, cam)
    r.autoClear = auto
    r.setRenderTarget(null)
  }
  const ensena = () => {
    u.t.value = marcha.texture
    u.s.value = suma?.texture ?? null
    u.mide.value.set(marcha.viewport.z, marcha.viewport.w)
    u.lado.value.set(marcha.width, marcha.height)
    u.amplia.value = marcha.viewport.z < Math.round(W * D) ? 1 : 0
    u.k.value = ve
    u.a.value = 1
    u.ruido.value = ve > 0 ? 1 : 0
    pasa(null)
  }
  const dibuja = (a: THREE.WebGLRenderTarget, e: THREE.Scene, c: THREE.PerspectiveCamera) => {
    r.setRenderTarget(a)
    r.render(e, c)
    r.setRenderTarget(null)
  }
  const enMarcha = (e: THREE.Scene, c: THREE.PerspectiveCamera, nitidez: number) => {
    const q = Math.min(nitidez, D)
    marcha.viewport.set(0, 0, Math.min(marcha.width, Math.round(W * q)), Math.min(marcha.height, Math.round(H * q)))
    marcha.scissor.copy(marcha.viewport)
    grano(q / D)
    uSesgo.value = SESGO
    dibuja(marcha, e, c)
    uSesgo.value = 0
    grano(1)
  }
  /** Mueve la cámara una parte de punto */
  const tiembla = (c: THREE.PerspectiveCamera, i: number, d: number, hacer: () => void) => {
    const v = c.view ? { ...c.view } : null
    const [w, h] = v ? [v.fullWidth, v.fullHeight] : [marcha.width, marcha.height]
    c.setViewOffset(w, h, (v?.offsetX ?? 0) + (halton(i, 2) - 0.5) / d, (v?.offsetY ?? 0) + (halton(i, 3) - 0.5) / d, w, h)
    hacer()
    if (v) c.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height)
    else c.clearViewOffset()
  }
  const junta = (de: THREE.WebGLRenderTarget, peso: number) => {
    u.t.value = de.texture
    u.s.value = null // no se puede leer de donde se escribe
    u.k.value = u.amplia.value = u.ruido.value = 0
    u.a.value = peso
    u.mide.value.copy(u.lado.value) // el lienzo entero
    pasa(suma)
  }
  const prepara = () => {
    const [w, h] = [Math.round(W * D), Math.round(H * D)]
    toma ??= lienzo(0)
    suma ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
    toma.setSize(w, h)
    suma.setSize(w, h)
    toma.scissorTest = true
  }

  return {
    mide(w, h, d, q) {
      if (w !== W || h !== H || d !== D) {
        ;[W, H, D] = [w, h, d]
        r.setPixelRatio(D)
        r.setSize(W, H, false)
        ve = 0
        planea()
      }
      Q = Math.min(q, D)
      marcha.setSize(Math.round(W * Q), Math.round(H * Q))
      n = franja = 0
    },
    coste(fijo, punto) {
      ms = [fijo, punto]
      planea()
    },
    mueve(e, c, dt, q, funde) {
      n = franja = 0
      ve = funde && ve > 0.04 && q < D ? ve * Math.exp(-dt * 26) : 0
      enMarcha(e, c, q)
      ensena()
    },
    afina(e, c) {
      if (n >= N) return false
      if (!n && !franja) prepara()
      const t = toma!
      const alto = Math.ceil(t.height / franjas)
      t.scissor.set(0, franja * alto, t.width, Math.min(alto, t.height - franja * alto))
      uSesgo.value = -0.6
      // También la sombra se lee cada vez un poco corrida: su borde sale suave y sin escalones
      const giro = halton(n + 1, 5) * 6.2832, lejos = 1.7 * Math.sqrt(halton(n + 1, 7))
      uSombraDe.value.z = Math.cos(giro) * lejos
      uSombraDe.value.w = Math.sin(giro) * lejos
      tiembla(c, n + 1, D, () => dibuja(t, e, c))
      uSesgo.value = uSombraDe.value.z = uSombraDe.value.w = 0
      if (++franja < franjas) return true
      franja = 0
      n++
      junta(t, Math.max(1 / n, repaso ? 0.12 : 0))
      const x = Math.min(1, Math.max(0, (n / N - 0.2) / 0.5))
      const quiere = n >= N ? 1 : x * x * (3 - 2 * x)
      if (quiere > ve || n >= N) {
        ve = Math.max(ve, quiere)
        ensena()
      } else if (ve === 1) ensena()
      if (n < N) return true
      repaso = false
      planea()
      return false
    },
    repasa() {
      if (ve < 1) {
        n = franja = 0
        return
      }
      repaso = true
      n = 8
      N = 40
    },
    olvida() {
      n = franja = ve = 0
      repaso = false
      planea()
    },
    prueba: enMarcha,
    foto(e, c, w, h) {
      const antes = [W, H, D, Q] as const
      this.mide(w, h, 1, 1)
      prepara()
      const veces = blanda ? 2 : 6
      for (let i = 1; i <= veces; i++) {
        tiembla(c, i, 1, () => dibuja(marcha, e, c))
        junta(marcha, 1 / i)
      }
      ve = 1
      ensena()
      const sal = document.createElement('canvas')
      sal.width = w
      sal.height = h
      sal.getContext('2d')!.drawImage(r.domElement, 0, 0)
      this.mide(...antes)
      return sal
    },
    tirar() {
      for (const q of [marcha, toma, suma]) q?.dispose()
      plano.geometry.dispose()
      m.dispose()
    },
  }
}
