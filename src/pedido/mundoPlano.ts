import type { Mundo, Vista } from '../mundo/api'
import { SALAS } from '../sistema/escena.ts'
import { hoja } from './dibujo.ts'
import { partida } from './diseno.ts'
import { MODELOS } from './reglas.ts'

/**
 * El mismo contrato que la escena 3D, dibujado en SVG y a escala. Es la alternativa sin WebGL y la que usa la página de desarrollo.
 * Llena `caja`, que tiene que tener tamaño y posición propios. En la galería enseña una puerta cada vez, en el orden de MODELOS;
 * `alCambiar` avisa de cuál está delante. Al salir, `parar()` la deja vacía.
 */
export function crearMundoPlano(caja: HTMLElement, alCambiar?: (i: number) => void): Mundo {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  const giraEn = (...p: string[]) => (quieto ? '' : p.map((x) => `${x} var(--s-hoja,520ms) var(--s-abrir,ease)`).join())
  let i = 0
  let d = partida(MODELOS[0])
  let vista: Vista = 'entera'
  let giro = 0
  let lejos = 0
  let hueco = [0, 0, 1, 1]
  let elegida = false
  const fondo = document.createElement('div')
  const cerco = document.createElement('div')
  const puerta = document.createElement('div')
  fondo.setAttribute('aria-hidden', 'true')
  Object.assign(fondo.style, { position: 'absolute', inset: '0', overflow: 'hidden', perspective: '1400px' })
  Object.assign(cerco.style, { position: 'absolute', background: 'linear-gradient(90deg,#2f7f68,#e1f09c 70%,#fbfde9)', transition: giraEn('transform', 'left', 'top') })
  Object.assign(puerta.style, { width: '100%', height: '100%', transition: giraEn('transform'), boxShadow: '18px 22px 50px rgb(4 30 23/.42)' })
  cerco.append(puerta)
  fondo.append(cerco)
  caja.append(fondo)

  const pinta = () => {
    const [W, H] = [fondo.clientWidth, fondo.clientHeight]
    const q = elegida ? hueco : W > 899 ? [0.5, 0.12, 0.96, 0.86] : [0.1, 0.1, 0.9, 0.59]
    const [w, h] = [(q[2] - q[0]) * W, (q[3] - q[1]) * H]
    // Siempre a la misma escala: una hoja más alta se ve más alta
    const k = Math.min(h / 2430, w / 1040)
    const [a, b] = [d.ancho * k, d.alto * k]
    const pie = q[1] * H + h
    const [pared, suelo] = SALAS[d.modelo]
    const corte = Math.min(pie - 12, H)
    fondo.style.background = `linear-gradient(${pared} ${corte}px,${suelo} ${corte}px)`
    Object.assign(cerco.style, { width: `${a}px`, height: `${b}px`, left: `${q[0] * W + (w - a) / 2 + lejos}px`, top: `${pie - b}px` })
    const s = d.mano === 'izquierda' ? 1 : -1
    // De cerca se mira la cerradura, que está enfrente de las bisagras
    cerco.style.transformOrigin = vista === 'detalle' ? `${s > 0 ? 90 : 10}% 48%` : '50% 50%'
    cerco.style.transform = `perspective(1400px) rotateY(${vista === 'perfil' ? 40 : giro}deg) scale(${vista === 'detalle' ? 2 : 1})`
    puerta.style.transformOrigin = `${s > 0 ? 0 : 100}% 50%`
    puerta.style.transform = `perspective(1400px) rotateY(${vista === 'abierta' ? -62 * s : 0}deg)`
  }
  const dibuja = () => {
    puerta.innerHTML = `<svg viewBox="0 0 ${d.ancho} ${d.alto}" width="100%" height="100%" style="display:block" focusable="false">${hoja(d)}</svg>`
    pinta()
  }
  const ir = (n: number) => {
    const k = Math.min(MODELOS.length - 1, Math.max(0, Math.round(n)))
    lejos = 0
    if (k !== i) {
      i = k
      d = partida(MODELOS[i])
      alCambiar?.(i)
    }
    dibuja()
  }
  const nada = () => {}
  const ro = new ResizeObserver(pinta)
  ro.observe(fondo)
  dibuja()
  return {
    entrar: async () => {},
    ir,
    arrastrar(dx) { lejos += dx; pinta() },
    soltar(vx) {
      const n = Math.abs(lejos) > 60 || Math.abs(vx) > 400 ? i - Math.sign(lejos || vx) : i
      ir(n)
    },
    async configurar(n) {
      elegida = n !== null
      vista = 'entera'
      giro = 0
      if (n === null) { d = partida(MODELOS[i]); dibuja() } else ir(n)
    },
    disenar(n) { d = n; dibuja() },
    mirar(v) { vista = v; giro = 0; pinta() },
    girar(dx) { if (vista !== 'detalle') { giro = Math.max(-60, Math.min(60, giro + dx * 0.3)); pinta() } },
    encuadre(...n) { hueco = n; pinta() },
    tocar(x, y) {
      const [r, f] = [cerco.getBoundingClientRect(), fondo.getBoundingClientRect()]
      const [a, b] = [f.left + ((x + 1) / 2) * f.width, f.top + ((y + 1) / 2) * f.height]
      return a > r.left && a < r.right && b > r.top && b < r.bottom ? i : -1
    },
    async foto(ancho = 900, alto = 1500) {
      const m = 120
      const im = new Image()
      im.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="${-m} ${-m} ${d.ancho + 2 * m} ${d.alto + 2 * m}">${hoja(d)}</svg>`)}`
      await im.decode()
      const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto })
      const x = c.getContext('2d')!
      x.fillStyle = '#e8f1ec'
      x.fillRect(0, 0, ancho, alto)
      x.drawImage(im, 0, 0)
      return new Promise((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error('Sin imagen'))), 'image/jpeg', 0.9))
    },
    puntero: nada, encima: nada, ver: nada,
    parar() { ro.disconnect(); fondo.remove() },
  }
}
