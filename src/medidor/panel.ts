import { canal } from './canal'
import css from './panel.css?inline'

/** Cada parte de la web se cuenta por separado: una portada fluida no debe tapar un cruce con tirones. */
const MOMENTOS = ['Portada', 'Cruzar la puerta', 'Galería quieta', 'Galería en marcha', 'Configurador', 'Resto de la página'] as const
type Momento = (typeof MOMENTOS)[number]
type Cuadro = { ms: number; llamadas: number; triangulos: number; nitidez: number; nivel: number; js: number }
type Cuenta = { cuadros: Cuadro[]; gpu: number[]; quieto: number }

type Gl = WebGL2RenderingContext
type Reloj = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

const cuantil = (a: number[], p: number) => {
  if (!a.length) return NaN
  const b = [...a].sort((x, y) => x - y)
  return b[Math.min(b.length - 1, Math.floor(b.length * p))]
}
const num = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : 'sin dato')
const miles = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString('es-ES') : 'sin dato')

/** Envuelve las llamadas de dibujo mientras el medidor está abierto. Devuelve cómo dejarlo todo igual. */
function escucha(alDibujar: (gl: Gl, triangulos: number) => void) {
  const P = WebGL2RenderingContext.prototype
  const tri = (modo: number, n: number) => (modo === 4 ? n / 3 : modo === 5 || modo === 6 ? n - 2 : 0)
  const { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = P
  P.drawArrays = function (m, i, n) { alDibujar(this, tri(m, n)); drawArrays.call(this, m, i, n) }
  P.drawElements = function (m, n, t, o) { alDibujar(this, tri(m, n)); drawElements.call(this, m, n, t, o) }
  P.drawArraysInstanced = function (m, i, n, k) { alDibujar(this, tri(m, n) * k); drawArraysInstanced.call(this, m, i, n, k) }
  P.drawElementsInstanced = function (m, n, t, o, k) { alDibujar(this, tri(m, n) * k); drawElementsInstanced.call(this, m, n, t, o, k) }
  return () => { Object.assign(P, { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced }) }
}

/** Tiempo de la tarjeta gráfica, si el navegador lo cuenta. Las respuestas llegan unos fotogramas tarde. */
function relojGpu(gl: Gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Reloj | null
  if (!ext) return null
  const espera: { q: WebGLQuery; m: Momento }[] = []
  let abierta = false
  return {
    empieza(m: Momento) {
      if (abierta || espera.length > 8 || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return
      const q = gl.createQuery()
      if (!q) return
      abierta = true
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
      // Al acabar la función que dibuja el fotograma
      queueMicrotask(() => {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        espera.push({ q, m })
        abierta = false
      })
    },
    lee(alMedir: (m: Momento, ms: number) => void) {
      if (!espera.length || !gl.getQueryParameter(espera[0].q, gl.QUERY_RESULT_AVAILABLE)) return
      const { q, m } = espera.shift()!
      // Un cambio de ritmo de la gráfica invalida la medida
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) alMedir(m, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
      gl.deleteQuery(q)
    },
    fin() {
      for (const { q } of espera) gl.deleteQuery(q)
    },
  }
}

function grafica(gl: Gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
}

export function abrir(alCerrar: () => void) {
  const casa = document.createElement('div')
  casa.id = 'medidor'
  const raiz = casa.attachShadow({ mode: 'open' })
  raiz.innerHTML = `<style>${css}</style>
<section aria-label="Medidor de fluidez" data-plegado>
  <header><h2>Fluidez</h2><button type="button" data-k="pliega" aria-expanded="false">Ver todo</button><button type="button" data-k="cierra">Cerrar</button></header>
  <p class="ahora"><b></b><span>fotogramas por segundo</span></p>
  <canvas width="560" height="96" aria-hidden="true"></canvas>
  <p class="donde" aria-live="off"></p>
  <div class="botones"><button type="button" data-k="copia" class="lleno">Copiar los datos</button><button type="button" data-k="cero">Empezar de cero</button></div>
  <textarea readonly hidden aria-label="Datos para copiar a mano"></textarea>
  <div class="mas">
    <p class="aviso" hidden></p>
    <table><thead><tr><th scope="col">Dónde</th><th scope="col">FPS</th><th scope="col">Normal</th><th scope="col">Peor 5 %</th><th scope="col">Gráfica</th></tr></thead><tbody></tbody></table>
    <dl></dl>
    <p class="ayuda">Recorre la web como siempre: abre la puerta, arrastra la galería y haz una puerta a medida. Después copia los datos y pégalos en la conversación. No se envían a ningún sitio.</p>
  </div>
</section>`
  const $ = <T extends Element>(s: string) => raiz.querySelector<T>(s)!
  document.body.append(casa)

  let cuentas = new Map<Momento, Cuenta>()
  const cuenta = (m: Momento) => cuentas.get(m) ?? cuentas.set(m, { cuadros: [], gpu: [], quieto: 0 }).get(m)!
  const refresco: number[] = [] // tiempo entre refrescos, dibuje o no la escena
  const ultimos: number[] = []
  let gl: Gl | null = null
  let nombre = ''
  let reloj: ReturnType<typeof relojGpu> = null
  let llamadas = 0
  let triangulos = 0
  let antes = 0
  let dibujaba = false
  let cuadro = 0
  let pintado = 0
  let seguido = -1e4 // última vez que hubo dos fotogramas pegados. En reposo la escena dibuja uno de cada dos, y eso no es lentitud
  let arrastra = 0
  let vivo = true

  // El momento se deduce de lo que hay en pantalla, sin preguntar a la web. Se guarda cada poco para no leer de más
  let momento: Momento = 'Portada'
  let mirado = 0
  const mira = (t: number) => {
    if (t - mirado < 120) return
    mirado = t
    const e = document.querySelector<HTMLElement>('.escena')?.dataset
    momento = !e ? 'Portada' : e.tapada ? 'Configurador' : scrollY > innerHeight * 0.5 ? 'Resto de la página' : e.dentro ? (t < arrastra ? 'Galería en marcha' : 'Galería quieta') : e.cruza ? 'Cruzar la puerta' : 'Portada'
  }
  const marcha = () => { arrastra = performance.now() + 1600 }
  const mueve = (e: PointerEvent) => { if (e.buttons && !casa.contains(e.target as Node)) marcha() }
  const tecla = (e: KeyboardEvent) => { if (/^Arrow(Left|Right)$/.test(e.key)) marcha() }
  const pulsa = (e: MouseEvent) => { if ((e.target as Element).closest?.('.galeria-pie')) marcha() }

  const suelta = escucha((g, n) => {
    if (gl !== g) {
      reloj?.fin()
      gl = g
      nombre = grafica(g)
      reloj = relojGpu(g)
    }
    if (!llamadas) reloj?.empieza(momento)
    llamadas++
    triangulos += n
  })

  const paso = (t: number) => {
    if (!vivo) return
    cuadro = requestAnimationFrame(paso)
    const ms = t - antes
    antes = t
    // Al volver de otra pestaña hay un hueco que no es un tirón
    const vale = ms > 0 && ms < 3000 && !document.hidden
    if (vale) {
      if (refresco.push(ms) > 240) refresco.shift()
      if (llamadas && dibujaba) {
        const lienzo = gl!.canvas as HTMLCanvasElement
        const c = cuenta(momento)
        if (c.cuadros.length < 6000) c.cuadros.push({ ms, llamadas, triangulos, nitidez: lienzo.width / (lienzo.clientWidth || 1), nivel: canal.datos?.nivel ?? NaN, js: canal.datos?.js ?? NaN })
        seguido = t
        if (ultimos.push(ms) > 140) ultimos.shift()
      } else if (!llamadas) cuenta(momento).quieto += ms
    }
    dibujaba = llamadas > 0
    llamadas = triangulos = 0
    mira(t)
    reloj?.lee((m, x) => { if (cuenta(m).gpu.length < 6000) cuenta(m).gpu.push(x) })
    if (t - pintado > 400) {
      pintado = t
      pinta()
    }
  }

  const hz = () => 1000 / cuantil(refresco, 0.15)
  const sinGrafica = () => /swiftshader|llvmpipe|software|basic render/i.test(nombre)
  const deUno = (c: Cuenta) => {
    const ms = c.cuadros.map((q) => q.ms)
    const limite = (1000 / hz()) * 1.6
    const ult = c.cuadros[c.cuadros.length - 1]
    return {
      n: ms.length,
      fps: ms.length ? (1000 * ms.length) / ms.reduce((a, b) => a + b, 0) : NaN,
      normal: cuantil(ms, 0.5), p95: cuantil(ms, 0.95), peor: ms.length ? Math.max(...ms) : NaN,
      tirones: ms.filter((q) => q > limite).length,
      gpu: cuantil(c.gpu, 0.5), gpu95: cuantil(c.gpu, 0.95),
      js: cuantil(c.cuadros.map((q) => q.js).filter(Number.isFinite), 0.5),
      llamadas: cuantil(c.cuadros.map((q) => q.llamadas), 0.5), triangulos: cuantil(c.cuadros.map((q) => q.triangulos), 0.5),
      nitidez: ult?.nitidez ?? NaN, nivel: ult?.nivel ?? NaN, quieto: c.quieto,
    }
  }

  const lienzo = $<HTMLCanvasElement>('canvas')
  const x = lienzo.getContext('2d')!
  const pinta = () => {
    const s = getComputedStyle(casa)
    const color = (v: string, si: string) => s.getPropertyValue(v).trim() || si
    const c = cuenta(momento)
    const parada = antes - seguido > 500
    const rec = ultimos.slice(-45)
    const fps = rec.length ? (1000 * rec.length) / rec.reduce((a, b) => a + b, 0) : NaN
    $('.ahora b').textContent = parada || !rec.length ? '–' : String(Math.round(fps))
    $('.ahora span').textContent = parada ? 'en reposo: solo se dibuja lo justo' : `fotogramas por segundo, de ${Math.round(hz())} posibles`
    $('.donde').textContent = momento
    // Barras: cada fotograma, con la raya de los 60 por segundo
    const { width: W, height: H } = lienzo
    x.clearRect(0, 0, W, H)
    const y = (ms: number) => H - Math.min(H, (ms / 50) * H)
    ultimos.forEach((ms, i) => {
      x.fillStyle = ms > 34 ? color('--m-mal', '#ff8a75') : color('--m-bien', '#ffc4a1')
      x.fillRect(i * 4, y(ms), 3, H)
    })
    x.fillStyle = color('--m-raya', '#ffffff88')
    x.fillRect(0, y(1000 / 60), W, 1)
    const tb = $('tbody')
    tb.innerHTML = ''
    for (const m of MOMENTOS) {
      const q = cuentas.get(m)
      if (!q || !q.cuadros.length) continue
      const d = deUno(q)
      const tr = document.createElement('tr')
      if (m === momento) tr.dataset.ahora = ''
      for (const v of [m, num(d.fps, 0), `${num(d.normal, 0)} ms`, `${num(d.p95, 0)} ms`, Number.isFinite(d.gpu) ? `${num(d.gpu)} ms` : 'sin dato']) tr.append(Object.assign(document.createElement(tr.children.length ? 'td' : 'th'), { textContent: v }))
      tb.append(tr)
    }
    const d = deUno(c)
    $('dl').innerHTML = ''
    for (const [k, v] of [['Dibujos por fotograma', miles(d.llamadas)], ['Triángulos', miles(d.triangulos)], ['Nitidez', `${num(d.nitidez, 2)} de ${num(devicePixelRatio, 2)}`], ['Calidad', nivel(d.nivel)], ['Tarjeta gráfica', nombre || 'todavía sin dibujar']]) {
      const g = document.createElement('div')
      g.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }))
      $('dl').append(g)
    }
    const a = $<HTMLElement>('.aviso')
    a.hidden = !sinGrafica()
    a.textContent = 'Este navegador está dibujando sin la tarjeta gráfica, con el procesador. Es la causa más corriente de que vaya a tirones. Mira en sus ajustes, en Sistema, que esté activada la aceleración por hardware.'
  }
  const nivel = (n: number) => (Number.isFinite(n) ? `${n + 1} de ${canal.datos?.niveles ?? '?'}` : 'sin dato')

  const texto = () => {
    const f = [
      `Ecopuerta, medida de fluidez, ${new Date().toLocaleString('es-ES')}`,
      `Gráfica: ${nombre || 'sin dato'}${sinGrafica() ? ' (SIN ACELERACIÓN)' : ''}`,
      `Navegador: ${navigator.userAgent}`,
      `Ventana: ${innerWidth}x${innerHeight}, densidad ${num(devicePixelRatio, 2)}, pantalla de ${Math.round(hz())} Hz, ${navigator.hardwareConcurrency ?? '?'} hilos${window.top !== window.self ? ', dentro de un marco' : ''}`,
      `Tiempo de gráfica: ${reloj ? 'disponible' : 'este navegador no lo da'}. Movimiento reducido: ${matchMedia('(prefers-reduced-motion: reduce)').matches ? 'sí' : 'no'}`,
      '',
      'Momento | fotogramas | FPS | mediana ms | p95 ms | peor ms | tirones | gráfica ms (p95) | JS ms | dibujos | triángulos | nitidez | calidad | s en reposo',
    ]
    for (const m of MOMENTOS) {
      const c = cuentas.get(m)
      if (!c) continue
      const d = deUno(c)
      f.push([m, d.n, num(d.fps), num(d.normal), num(d.p95), num(d.peor), d.tirones, `${num(d.gpu)} (${num(d.gpu95)})`, num(d.js), miles(d.llamadas), miles(d.triangulos), num(d.nitidez, 2), nivel(d.nivel), num(d.quieto / 1000)].join(' | '))
    }
    return f.join('\n')
  }

  const cierra = () => {
    vivo = false
    cancelAnimationFrame(cuadro)
    suelta()
    reloj?.fin()
    removeEventListener('pointermove', mueve)
    removeEventListener('keydown', tecla)
    removeEventListener('click', pulsa)
    casa.remove()
  }
  raiz.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (b?.dataset.k === 'cierra') {
      cierra()
      alCerrar()
    } else if (b?.dataset.k === 'pliega') {
      const si = $('section').toggleAttribute('data-plegado')
      b.textContent = si ? 'Ver todo' : 'Plegar'
      b.ariaExpanded = String(!si)
    } else if (b?.dataset.k === 'cero') {
      cuentas = new Map()
      ultimos.length = 0
      pinta()
    } else if (b?.dataset.k === 'copia') {
      const a = $<HTMLTextAreaElement>('textarea')
      a.value = texto()
      try {
        await navigator.clipboard.writeText(a.value)
        b.textContent = 'Copiado'
      } catch {
        // Dentro de un marco el portapapeles puede estar cerrado: se deja el texto seleccionado
        a.hidden = false
        a.select()
        b.textContent = document.execCommand('copy') ? 'Copiado' : 'Cópialo de aquí abajo'
      }
      setTimeout(() => { b.textContent = 'Copiar los datos' }, 2600)
    }
  })
  // Se aparta arrastrándolo por arriba
  $('header').addEventListener('pointerdown', ((e: PointerEvent) => {
    if (e.button || (e.target as Element).closest('button')) return
    const h = e.currentTarget as HTMLElement
    const c = casa.getBoundingClientRect()
    const [dx, dy] = [e.clientX - c.left, e.clientY - c.top]
    const lleva = (q: PointerEvent) => Object.assign(casa.style, {
      translate: 'none', bottom: 'auto',
      left: `${Math.max(8 - c.width / 2, Math.min(innerWidth - c.width / 2, q.clientX - dx))}px`,
      top: `${Math.max(4, Math.min(innerHeight - 44, q.clientY - dy))}px`,
    })
    h.setPointerCapture(e.pointerId)
    h.addEventListener('pointermove', lleva)
    h.addEventListener('lostpointercapture', () => h.removeEventListener('pointermove', lleva), { once: true })
  }) as EventListener)
  addEventListener('pointermove', mueve, { passive: true })
  addEventListener('keydown', tecla)
  addEventListener('click', pulsa)
  cuadro = requestAnimationFrame(paso)
  return cierra
}
