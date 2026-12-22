import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { HACEMOS, carta, obra, type Clave } from '../datos'
import { ABRIR, Boton, Enlace, HOJA, cuida } from '../sistema'
import { quieto, tramo, useMedia } from '../util'
import { Vano } from './Vano'
import pvc from '../fotos/det-pvc.webp'
import aluminio from '../fotos/det-aluminio.webp'
import herrajes from '../fotos/det-herrajes.webp'
import barnizado from '../fotos/det-barnizado.webp'
import montaje from '../fotos/det-montaje.webp'

const EN_3D: Record<string, string> = { 'carpintería de PVC': pvc, 'carpintería de aluminio': aluminio, herrajes, barnizado, montaje }
/** En la lista, «carpintería de PVC» es «PVC»: ya se ha dicho de qué va */
const corto = (s: string) => { const c = s.replace('carpintería de ', ''); return c[0].toUpperCase() + c.slice(1) }
const foto = (n: number) => {
  const h = HACEMOS[n]
  return h.ver ? { src: obra(h.ver).foto, alt: obra(h.ver).alt } : { src: EN_3D[h.nombre], alt: '' }
}
const PieFoto = ({ n }: { n: number }) => (HACEMOS[n].ver ? null : <p className="s-menor s-suave">Imagen hecha en 3D. Pondremos una foto nuestra en cuanto la tengamos.</p>)
/** Primero lo que se encarga entero; después, los materiales y el oficio */
const OBRA = HACEMOS.map((_, n) => n).filter((n) => HACEMOS[n].ver)
const OFICIO = HACEMOS.map((_, n) => n).filter((n) => !HACEMOS[n].ver)
/** El grueso de la pared del umbral, de fuera a dentro */
const CANTOS: [number, string][] = [[1, '#3f8f76'], [0.82, '#1c6a54'], [0.4, '#0a3d30']]

/** Lo que hace la casa. Se entra por un arco que se ensancha al bajar, y cada oficio es una hoja del mismo hueco. */
export default function Hacemos({ verFoto }: { verFoto: (c: Clave, desde?: Element | null) => void }) {
  const [k, setK] = useState(0)
  const ancha = useMedia('(min-width:900px)')
  const seccion = useRef<HTMLElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const antes = useRef<number[] | null>(null)

  // El umbral: de arco estrecho a sala entera, al paso del scroll
  useEffect(() => {
    if (quieto) return
    const s = seccion.current!
    let ultimo = -1
    const mide = () => {
      // Desde la portada no está en la página: aún no hay nada que medir
      if (!s.offsetHeight) return
      const y = s.getBoundingClientRect().top / innerHeight
      const u = 1 - tramo(1 - y, 0.02, 0.56)
      if (u === ultimo) return
      ultimo = u
      s.style.setProperty('--u', u.toFixed(4))
      s.style.setProperty('--sombra', tramo(1 - y, 0, 0.3).toFixed(3))
      // Pegado al borde de abajo no asoma nada: el arco empieza al empezar a bajar
      s.toggleAttribute('data-umbral', u > 0 && y < 0.992)
    }
    const ro = new ResizeObserver(mide)
    ro.observe(s)
    addEventListener('scroll', mide, { passive: true })
    addEventListener('resize', mide)
    return () => {
      ro.disconnect()
      removeEventListener('scroll', mide)
      removeEventListener('resize', mide)
    }
  }, [])

  const piezas = () => [...lista.current!.querySelectorAll<HTMLElement>('li,.oficios-mas,.hacemos-pie')]
  const elegir = (n: number) => {
    if (n === k) return
    if (!ancha) antes.current = piezas().map((e) => e.getBoundingClientRect().top)
    setK(n)
  }
  // En el móvil la fila pulsada no se mueve de debajo del dedo; las demás se recolocan con la curva de una hoja
  useLayoutEffect(() => {
    const a = antes.current
    if (!a) return
    antes.current = null
    const e = piezas()
    e.forEach((x) => x.getAnimations().forEach((m) => m.cancel()))
    const q = e.findIndex((x) => x.hasAttribute('data-abierto'))
    const d = e[q].getBoundingClientRect().top - a[q]
    if (Math.abs(d) > 1) scrollBy({ top: d, behavior: 'instant' })
    if (quieto) return
    e.forEach((x, n) => {
      const m = a[n] - x.getBoundingClientRect().top
      if (Math.abs(m) > 1) x.animate([{ transform: `translateY(${m}px)` }, { transform: 'none' }], { duration: HOJA, easing: ABRIR })
    })
  }, [k])

  const cuenta = (n: number) => {
    const h = HACEMOS[n]
    return (
      <>
        <p className="s-texto">{h.texto}</p>
        {h.ver
          ? <Enlace icono="foto" onClick={() => verFoto(h.ver!, seccion.current!.querySelector(ancha ? '.arco-foto[data-ahora] img' : '[data-abierto] .arco>img'))}>Ver un trabajo nuestro</Enlace>
          : <Enlace icono="correo" href={carta(`Pregunta sobre ${h.nombre}`)}>Preguntar por esto</Enlace>}
      </>
    )
  }
  const fila = (n: number) => (
    <li key={n} data-abierto={n === k || undefined}>
      <button type="button" className="s-pieza" {...(ancha ? { 'aria-pressed': n === k } : { 'aria-expanded': n === k })} onClick={() => elegir(n)}>
        <i aria-hidden="true" />{corto(HACEMOS[n].nombre)}
      </button>
      {!ancha && n === k && (
        <div className="oficio">
          {cuenta(n)}
          <Vano><img {...foto(n)} loading="lazy" /></Vano>
          <PieFoto n={n} />
        </div>
      )}
    </li>
  )
  return (
    <section ref={seccion} id="hacemos" className="hacemos" data-tono="claro" tabIndex={-1} aria-labelledby="hac-t">
      <i className="umbral-sombra" aria-hidden="true" />
      {CANTOS.map(([n, c]) => <i key={c} className="umbral-canto" style={{ '--n': n, '--c': c } as CSSProperties} aria-hidden="true" />)}
      <div className="hacemos-sala">
        <i className="pared" aria-hidden="true" />
        <div className="hacemos-cab">
          <h2 id="hac-t" className="s-titulo">{cuida('Lo que sale del taller')}</h2>
          <p className="s-entradilla">Trabajamos la madera, el PVC y el aluminio. Lo hacemos, lo barnizamos y lo montamos nosotros.</p>
        </div>
        <div ref={lista} className="oficios">
          <ul>{OBRA.map(fila)}</ul>
          <h3 className="oficios-mas s-texto">Y también</h3>
          <ul className="oficios-otros">{OFICIO.map(fila)}</ul>
          <div className="hacemos-pie"><Boton segundo icono="correo" href={carta('Tengo una idea para mi casa')}>Contarnos otra idea</Boton></div>
        </div>
        {ancha && (
          <>
            {/* La cartela, como la de un museo, al lado de lo que explica */}
            <div className="cartela" aria-live="polite"><div key={k}>{cuenta(k)}<PieFoto n={k} /></div></div>
            <div className="hacemos-hueco">
              <Vano>
                {[...OBRA, ...OFICIO].map((n, orden, todas) => (
                  <span key={n} className="arco-foto" style={{ zIndex: todas.length - orden }} data-pasada={orden < todas.indexOf(k) || undefined} data-ahora={n === k || undefined}>
                    <img src={foto(n).src} alt="" loading="lazy" />
                  </span>
                ))}
              </Vano>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
