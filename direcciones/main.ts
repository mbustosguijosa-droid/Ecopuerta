import castellana from '../public/img/hoja-castellana.webp'
import entrada from '../public/img/puerta-entrada-sapelli.webp'
import lacadas from '../public/img/puertas-lacadas.webp'
import { crearMotor, type Cuadro, type Cual, type Motor } from './motor'
import { REFS } from './refs'
import { CARTELES, MOVIL } from './carteles'

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!
const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M13 43V17.5a11 11 0 0 1 22 0V43M9 43h30M24 43V25"/><path fill="currentColor" stroke="none" d="M24 32c-6 0-8.5-4.2-8-9 5.2.1 8 3.5 8 9ZM24 28.5c4.8 0 7-3.5 6.6-7.5-4.3 0-6.6 2.8-6.6 7.5Z"/></svg>`
let orden = 0
/** Cada letra entra un poco después que la anterior. El texto completo queda en aria-label. */
const letras = (t: string) => [...t].map((c) => (c === ' ' ? ' ' : `<span class="ent"><span style="--i:${orden++}">${c}</span></span>`)).join('')
const cab = `<header class="cab"><a class="logo" href="#dentro" data-ir>${LOGO}Ecopuerta</a><nav class="menu" aria-label="Menú de muestra"><span class="raya"></span>${['Puertas', 'Cómo se hace', 'El taller'].map((t) => `<a href="#dentro" data-ir>${t}</a>`).join('')}<a class="pide" href="#dentro" data-ir>Presupuesto</a></nav></header>`
const marco = (c: Cual, dentro: string, detras = '') => `<section class="portada"><div class="marco"><picture><source media="(max-width: 767px)" srcset="${MOVIL[c]}"><img class="cartel" src="${CARTELES[c]}" alt="Puerta de madera en 3D"></picture>${detras ? `<div class="fondo-t p-${c}">${detras}</div>` : ''}<canvas aria-hidden="true"></canvas><div class="capa p-${c}">${cab}${dentro}</div></div></section>`

type Ficha = { titulo: string; lacas: [string, string, number, string][]; tipos: [string, string, string][]; notas: [string, string][] }
const ficha = (f: Ficha) => `<section class="ficha"><h2>${f.titulo}</h2>
<ul class="lacas">${f.lacas.map(([n, c, k, t]) => `<li style="--c:${c};--n:${k};--t:${t}">${n}<br>${c}</li>`).join('')}</ul>
<div class="tipos">${f.tipos.map(([m, e, d]) => `<div><p style="${e}">${m}</p><p>${d}</p></div>`).join('')}</div>
<div class="tres">${f.notas.map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></section>`

const CORREO = 'ecopuerta@me.com'
const pagina: Record<Cual, () => string> = {
  plano: () => marco('plano', `
<div class="datos nota" data-sale><span>Carpintería familiar</span><span>Chozas de Canales, Toledo</span><span>Desde 2007</span></div>
<div class="lema" data-sale><p>Tú traes un hueco. Nosotros lo medimos, lo dibujamos y lo hacemos de madera.</p><button class="boton" data-abrir>Abrir la puerta</button></div>
<span class="cota gra" data-c="mano"></span><span class="cota gra" data-c="nivel"></span><span class="cota alto" data-c="alto"><i>2040</i></span>
<div class="mira" aria-hidden="true"><i></i><i></i></div>`, `<h1 aria-label="Del plano a la puerta"><span class="l iz" aria-hidden="true" data-iz><em>del</em>${letras('Plano')}</span><span class="l de" aria-hidden="true" data-de><em>a la</em>${letras('Puerta')}</span></h1>`) + `
<section class="dentro" id="dentro" tabindex="-1"><img src="${castellana}" width="660" height="1560" alt="Hoja castellana de pino y sapelli hecha en el taller"><div><h2>Esta salió <em style="font-style:italic">del taller</em></h2><p>Puerta castellana de pino con cuarterones de sapelli. La foto es real, y la puerta que acabas de cruzar está dibujada a partir de ella.</p><a class="boton" href="mailto:${CORREO}">${CORREO}</a></div></section>` + ficha({
    titulo: 'A. El arco que dibuja una puerta al abrirse guía toda la web',
    lacas: [['Papel vegetal', '#dfe3e0', 5, '#3b1a12'], ['Tinta sapelli', '#3b1a12', 2, '#fff4ec'], ['Pino', '#dcbf83', 2, '#3b1a12'], ['Lápiz rojo', '#cf2e1c', 1.4, '#ffffff']],
    tipos: [['PUERTA', 'font:700 74px/1 Sofia', 'Sofia Sans Extra Condensed: alta y estrecha como una hoja.'], ['a la medida', 'font:italic 300 60px/1 Newsreader', 'Newsreader: la voz de la familia, en itálica y en los textos.'], ['860 × 2040', 'font:500 42px/1 Sometype', 'Sometype Mono: medidas, ángulos y referencias.']],
    notas: [['La galería', 'Las puertas vistas desde arriba, como en un plano. Al acercarte a una, traza su arco y se levanta hasta quedar de frente.'], ['Lo mejor', 'Explica el oficio: del dibujo a la madera. Es la más clara de leer.'], ['El riesgo', 'Es la más técnica. Las fotos tienen que aportar el calor.']],
  }),
  luz: () => marco('luz', `
<h1 aria-label="Deja pasar la luz"><span class="l" aria-hidden="true" data-iz>${letras('Deja pasar')}</span><em class="l" aria-hidden="true" data-iz>${letras('la luz')}</em></h1>
<div class="lema" data-sale><p>Puertas hechas a mano, a la medida de tu casa. Carpintería familiar en Toledo.</p><button class="boton" data-abrir>Abrir la puerta</button></div>`) + `
<section class="dentro" id="dentro" tabindex="-1"><div><h2>Ahora se ve <em>la madera</em></h2><p>Puerta de entrada de sapelli con herrajes dorados. A este lado la web es clara: se lee y se mira con luz de día.</p><a class="boton" href="mailto:${CORREO}">${CORREO}</a></div><img src="${entrada}" alt="Puerta de entrada de sapelli con herrajes dorados"></section>` + ficha({
    titulo: 'B. La luz decide qué se ve, y la puerta decide cuánta luz entra',
    lacas: [['Sombra de sapelli', '#2a120d', 5, '#ffdca6'], ['Madera en penumbra', '#6b3527', 2, '#ffdca6'], ['Luz de tarde', '#f7d79c', 3, '#33160f'], ['Latón', '#c79a45', 1.3, '#2a120d']],
    tipos: [['Deja pasar', 'font:400 62px/1 Playfair Variable;letter-spacing:-.04em', 'Playfair en su corte más fino, para titulares grandes.'], ['la luz', 'font:italic 300 62px/1 Playfair Variable;letter-spacing:-.03em', 'La misma, en itálica, para la segunda voz.'], ['Se lee fácil', 'font:500 42px/1 Instrument', 'Instrument Sans para todo lo que haya que leer.']],
    notas: [['La galería', 'Una fila de puertas de canto en un pasillo oscuro. La que tocas se abre, su luz cae al suelo y con ella aparece su nombre.'], ['Lo mejor', 'Es la más emotiva y la que más luce el barniz y el latón.'], ['El riesgo', 'La entrada es oscura. Por eso la página pasa a claro en cuanto cruzas.']],
  }),
  enfilada: () => marco('enfilada', `
${[['Cada|puerta', 'da a|otra'], ['Nuestras|puertas', 'una a|una'], ['Cómo|se hace', 'paso a|paso'], ['El|taller', 'en|familia']].map((par, i) => {
    const T = i ? 'h2' : 'h1'
    const [iz, de] = par.map((t) => t.replace(/(.*)\|(.*)/, '<em>$1</em> $2'))
    return `<${T} class="par" data-par="${i}"><span class="iz">${iz}</span> <span class="de">${de}</span></${T}>`
  }).join('')}
<div class="lema" data-sale><p>Carpintería familiar en Toledo. Hacemos cada puerta a la medida de su hueco.</p><button class="boton" data-abrir>Pedir presupuesto</button></div>
<div class="pasillo" role="group" aria-label="Ir a una puerta">${['Puertas', 'Cómo se hace', 'El taller', 'Tu puerta'].map((t, i) => `<button data-sala="${i + 1}"><i></i>${t}</button>`).join('')}</div>
<div class="cur" aria-hidden="true">Empuja</div>`) + `
<section class="dentro" id="dentro" tabindex="-1"><div><h2>La última es <em style="font-style:italic">la tuya</em></h2><p>Cuéntanos qué hueco tienes y qué puerta imaginas. Te contesta la familia.</p><a class="boton" href="mailto:${CORREO}">${CORREO}</a></div><img src="${lacadas}" alt="Puertas lacadas en blanco colocadas en un pasillo"></section>` + ficha({
    titulo: 'C. Cada puerta es una sección: para moverte por la web, las cruzas',
    lacas: [['Laca verde', '#0a5a3b', 5, '#fbe6b9'], ['Laca al sol', '#1f7a50', 2, '#ffffff'], ['Barniz claro', '#f0c878', 3, '#083f2a'], ['Sapelli', '#7a3018', 1.4, '#fbe6b9']],
    tipos: [['puerta', 'font:800 58px/1 Anybody;font-stretch:120%;letter-spacing:-.05em', 'Anybody: sus letras se ensanchan cuando la puerta se abre.'], ['da a otra', 'font:italic 300 60px/1 Piazzolla', 'Piazzolla: itálica con filo, casi tallada, y textos.'], ['01 / 04', 'font:500 42px/1 Spline', 'Spline Sans Mono: número de puerta y medidas.']],
    notas: [['La galería', 'El mismo pasillo visto de lado: las puertas de canto, en fila. Giran hacia ti al pasar y la elegida viaja hasta su ficha.'], ['Lo mejor', 'La puerta es de verdad la forma de moverse. Nadie más del gremio lo tiene, y el verde ya es vuestro.'], ['El riesgo', 'Es la más atrevida. El menú normal sigue siempre a la vista para quien tenga prisa.']],
  }),
}

const inicio = () => `<section class="ini"><h1>Tres maneras<br><em>de abrir</em></h1><p class="lema">Tres portadas distintas para Ecopuerta. Entra en cada una, baja despacio y prueba a tocar la puerta. Debajo están las seis webs de las que he aprendido.</p>
<div class="puertas">${([['plano', 'A. Plano', 'El dibujo se vuelve madera.', '8/7', '50%'], ['luz', 'B. Luz', 'La puerta se abre y la luz enseña la web.', '4/5', '72%'], ['enfilada', 'C. Enfilada', 'Te mueves cruzando puertas.', '1/1', '50%']] as const).map(([c, t, d, r, o]) => `<a href="#${c}"><figure><img src="${CARTELES[c]}" alt="" style="--r:${r};--o:${o}"></figure><h2>${t}</h2><p>${d}</p></a>`).join('')}</div></section>
<section class="refs"><h2>Seis referencias</h2>${REFS.map((r) => `<article class="ref"><img src="${r.img}" alt="Captura de ${r.nombre}" loading="lazy"><div><h3>${r.nombre}</h3><p>${r.veo}</p><p><b>Qué aprendo.</b> ${r.aprendo}</p><p><b>En las puertas.</b> ${r.puertas}</p><a href="${r.url}" rel="noreferrer">${r.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></div></article>`).join('')}</section>`

// ---------- Vistas ----------
const main = $('main')
let motor: Motor | null = null
let limpiar = () => {}
let vista = ''

async function montar(v: string) {
  limpiar()
  main.classList.remove('sin3d')
  vista = v
  orden = 0
  document.body.dataset.vista = v
  main.innerHTML = v === 'inicio' ? inicio() : pagina[v as Cual]()
  scrollTo(0, 0)
  marcar(v)
  document.title = v === 'inicio' ? 'Ecopuerta: tres direcciones' : `${{ plano: 'A. Plano', luz: 'B. Luz', enfilada: 'C. Enfilada' }[v as Cual]}: Ecopuerta`
  if (v !== 'inicio') limpiar = portada(v as Cual)
}
function marcar(v: string) {
  const s = $('.marca-sel')
  document.querySelectorAll<HTMLAnchorElement>('.selector a').forEach((a) => {
    const si = a.hash === '#' + v
    if (si) {
      a.setAttribute('aria-current', 'page')
      s.style.width = a.offsetWidth + 'px'
      s.style.transform = `translateX(${a.offsetLeft}px)`
    } else a.removeAttribute('aria-current')
  })
}

function portada(c: Cual) {
  const fin = new AbortController()
  const o = { signal: fin.signal }
  const sec = $('.portada')
  const mar = $('.marco')
  const canvas = $<HTMLCanvasElement>('canvas')
  const suave = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  const ver = (e: HTMLElement, op: number) => { e.style.opacity = String(op); e.style.visibility = op < 0.02 ? 'hidden' : '' }
  const iz = [...document.querySelectorAll<HTMLElement>('[data-iz]')]
  const de = [...document.querySelectorAll<HTMLElement>('[data-de]')]
  const sale = [...document.querySelectorAll<HTMLElement>('[data-sale]')]
  const pares = [...document.querySelectorAll<HTMLElement>('[data-par]')]
  const salas = [...document.querySelectorAll<HTMLElement>('[data-sala]')]
  const cotas = Object.fromEntries([...document.querySelectorAll<HTMLElement>('[data-c]')].map((e) => [e.dataset.c!, e]))
  const cabe = $('.cab')
  const menu = $('.menu')
  let vieja = -1

  const pintar = (k: Cuadro) => {
    const { p } = k
    if (Math.abs(p - vieja) > 1e-5) {
      vieja = p
      const w = innerWidth
      if (c === 'plano') {
        const t = suave(p, 0.08, 0.5)
        iz.forEach((e) => (e.style.transform = `translateX(${-t * w * 0.75}px)`))
        de.forEach((e) => (e.style.transform = `translateX(${t * w * 0.75}px)`))
        ;[...iz, ...de].forEach((e) => ver(e, 1 - suave(p, 0.2, 0.36)))
      } else if (c === 'luz') {
        iz.forEach((e, i) => { e.style.transform = `translateX(${-suave(p, 0.2, 0.62) * w * (0.5 + i * 0.2)}px)`; e.style.opacity = String(1 - suave(p, 0.34, 0.6)) })
      } else {
        pares.forEach((e, i) => {
          const a = i * 0.25
          const entra = i ? suave(p, a - 0.075, a - 0.01) : 1
          const va = suave(p, a + 0.045, a + 0.16)
          ver(e, entra * (1 - suave(p, a + 0.11, a + 0.165)))
          const [x, y] = e.children as unknown as HTMLElement[]
          const d = (va * 0.55 + (1 - entra) * -0.05) * w
          x.style.transform = `translateX(${-d}px)`
          y.style.transform = `translateX(${d}px)`
          e.style.setProperty('--ancho', Math.round(76 + entra * 44) + '%')
        })
        salas.forEach((e, i) => {
          e.style.setProperty('--ab', String(suave(p, i * 0.25 + 0.02, i * 0.25 + 0.16)))
          e.toggleAttribute('aria-current', Math.round(p / 0.25) === i + 1)
        })
      }
      sale.forEach((e) => ver(e, 1 - suave(p, 0.05, 0.2)))
      // Ya cruzada la puerta, el fondo es el color del otro lado: el paso no depende del 3D
      mar.classList.toggle('cruzada', p > TOPE - 0.004)
      ver(cabe, 1 - suave(p, 0.84, 0.9))
      const pas = document.querySelector<HTMLElement>('.pasillo')
      if (pas) ver(pas, 1 - suave(p, 0.84, 0.9))
      ver(menu, 1 - suave(p, c === 'enfilada' ? 0.86 : 0.56, c === 'enfilada' ? 0.92 : 0.64))
    }
    if (c === 'plano') {
      const m = k.punto('mano')
      const n = k.punto('nivel')
      const a = k.punto('arriba')
      const b = k.punto('abajo')
      cotas.mano.textContent = Math.max(0, Math.round(k.angulo)) + '°'
      cotas.mano.style.transform = `translate(${m.x - 20}px,${m.y + 12}px)`
      ver(cotas.mano, m.visible ? 1 - suave(p, 0.44, 0.5) : 0)
      const h = Math.round(Math.max(0, Math.min(2040, (n3 * 2040))))
      cotas.nivel.textContent = h + ' mm'
      cotas.nivel.style.transform = `translate(${Math.min(innerWidth - 104, n.x + 8)}px,${n.y - (innerWidth < 761 ? 30 : 10)}px)`
      ver(cotas.nivel, !n.visible ? 0 : 1 - suave(p, 0.4, 0.46))
      cotas.alto.style.transform = `translate(${Math.max(34, a.x)}px,${a.y}px)`
      cotas.alto.style.height = Math.max(0, b.y - a.y) + 'px'
      ver(cotas.alto, !a.visible ? 0 : suave(p, 0.44, 0.52) * (1 - suave(p, 0.6, 0.66)))
    }
  }
  let n3 = 0.5
  // El recorrido termina en cuanto el color de dentro llena la pantalla
  const TOPE = c === 'enfilada' ? 0.95 : 0.91
  const alto = () => sec.offsetHeight - innerHeight
  const leer = () => {
    const p = quieto ? 0 : Math.max(0, Math.min(1, (scrollY - sec.offsetTop) / alto())) * TOPE
    n3 = p < 0.08 ? 0.451 + p : 0.51 + suave(p, 0.08, 0.44) * 0.58
    motor?.progreso(p)
    if (!motor) pintar({ p, angulo: 0, punto: () => ({ x: 0, y: 0, visible: false }) })
  }
  addEventListener('scroll', leer, { ...o, passive: true })
  addEventListener('resize', leer, o)
  leer()

  const baja = (y: number) => scrollTo({ top: y, behavior: quieto ? 'auto' : 'smooth' })
  main.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement
    if (t.closest('[data-ir],[data-abrir]')) { ev.preventDefault(); baja($('#dentro').offsetTop); $('#dentro').focus({ preventScroll: true }) }
    const s = t.closest<HTMLElement>('[data-sala]')
    const fijo = s?.dataset.sala === '4' || quieto || main.classList.contains('sin3d')
    if (s) baja(fijo ? $('#dentro').offsetTop : sec.offsetTop + (alto() * 0.25 * +s.dataset.sala!) / TOPE)
  }, o)

  // La puerta se deja empujar; el puntero la mueve (A), lleva la luz (B) o asoma la cabeza (C)
  const mira = document.querySelector<HTMLElement>('.mira')
  const cur = document.querySelector<HTMLElement>('.cur')
  mar.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' || quieto) return
    mar.classList.add('movido')
    motor?.puntero((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1)
    if (mira) { (mira.children[0] as HTMLElement).style.transform = `translateX(${ev.clientX}px)`; (mira.children[1] as HTMLElement).style.transform = `translateY(${ev.clientY}px)` }
    if (cur) { cur.style.transform = `translate(${ev.clientX}px,${ev.clientY}px)`; cur.style.opacity = (ev.target as HTMLElement).closest('a,button') ? '0' : '' }
  }, o)
  mar.addEventListener('click', (ev) => { if (!(ev.target as HTMLElement).closest('a,button') && !quieto) motor?.empujar() }, o)

  // Subrayado que se desliza entre enlaces
  const raya = $('.raya')
  menu.addEventListener('pointerover', (ev) => {
    const a = (ev.target as HTMLElement).closest('a')
    if (a) { raya.style.opacity = '1'; raya.style.width = a.offsetWidth + 'px'; raya.style.transform = `translateX(${a.offsetLeft}px)` }
  }, o)
  menu.addEventListener('pointerleave', () => (raya.style.opacity = '0'), o)

  const io = new IntersectionObserver(([e]) => motor?.ver(e.isIntersecting))
  io.observe(sec)

  let vivo = true
  ;(async () => {
    try {
      await Promise.all([document.fonts.load('400 40px "Playfair Variable"'), document.fonts.load('700 40px Sofia')])
      if (!vivo) return
      motor = await crearMotor(canvas, pintar)
      if (!vivo) return
      motor.poner(c)
      vieja = -1
      leer()
      requestAnimationFrame(() => requestAnimationFrame(() => mar.classList.add('con3d')))
      document.documentElement.dataset.listo = c
      ;(window as unknown as { motor: Motor }).motor = motor
    } catch (e) {
      // Sin WebGL se queda la imagen fija; el texto y los enlaces funcionan igual
      console.warn('Sin 3D:', e)
      motor = null
      main.classList.add('sin3d')
      document.documentElement.dataset.listo = c
    }
  })()
  return () => {
    vivo = false
    fin.abort()
    io.disconnect()
    motor?.parar()
    motor = null
    delete document.documentElement.dataset.listo
  }
}

const ruta = () => {
  const h = location.hash.slice(1)
  const v = h in pagina ? h : 'inicio'
  if (h === 'dentro' || h === 'contenido') return
  if (v !== vista) void montar(v)
}
addEventListener('hashchange', ruta)
addEventListener('resize', () => marcar(vista))
document.fonts.ready.then(() => marcar(vista))
ruta()
