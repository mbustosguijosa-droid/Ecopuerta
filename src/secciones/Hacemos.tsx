import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HACEMOS, carta, obra, type Clave } from '../datos'
import { ABRIR, Boton, Enlace, HOJA, cuida } from '../sistema'
import { quieto, tramo } from '../util'
import pvc from '../fotos/det-pvc.webp'
import aluminio from '../fotos/det-aluminio.webp'
import herrajes from '../fotos/det-herrajes.webp'
import barnizado from '../fotos/det-barnizado.webp'
import montaje from '../fotos/det-montaje.webp'

const EN_3D: Record<string, string> = { 'carpintería de PVC': pvc, 'carpintería de aluminio': aluminio, herrajes, barnizado, montaje }
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)
const foto = (n: number) => {
  const h = HACEMOS[n]
  return h.ver ? { src: obra(h.ver).foto, alt: obra(h.ver).alt } : { src: EN_3D[h.nombre], alt: '' }
}
const pieFoto = (n: number) => (HACEMOS[n].ver ? 'Un trabajo nuestro.' : 'Imagen hecha en 3D. Pondremos una foto nuestra en cuanto la tengamos.')

/** Lo que hace la casa. Se entra por un arco de luz que se ensancha al bajar, y cada oficio es una hoja del mismo arco. */
export default function Hacemos({ verFoto }: { verFoto: (c: Clave) => void }) {
  const [k, setK] = useState(0)
  const seccion = useRef<HTMLElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const pie = useRef<HTMLDivElement>(null)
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
      s.toggleAttribute('data-umbral', u > 0)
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

  const piezas = () => [...lista.current!.children, pie.current!, lista.current!.previousElementSibling!] as HTMLElement[]
  const elegir = (n: number) => {
    if (n === k) return
    antes.current = piezas().map((e) => e.getBoundingClientRect().top)
    setK(n)
  }
  // La fila pulsada no se mueve de debajo del dedo; las demás se recolocan con la curva de una hoja
  useLayoutEffect(() => {
    const a = antes.current
    if (!a) return
    antes.current = null
    const e = piezas()
    e.forEach((x) => x.getAnimations().forEach((m) => m.cancel()))
    const d = e[k].getBoundingClientRect().top - a[k]
    if (Math.abs(d) > 1) scrollBy({ top: d, behavior: 'instant' })
    if (quieto) return
    e.forEach((x, n) => {
      const m = a[n] - x.getBoundingClientRect().top
      if (Math.abs(m) > 1) x.animate([{ transform: `translateY(${m}px)` }, { transform: 'none' }], { duration: HOJA, easing: ABRIR })
    })
  }, [k])

  return (
    <section ref={seccion} id="hacemos" className="hacemos" data-tono="claro" tabIndex={-1} aria-labelledby="hac-t">
      <i className="umbral-sombra" aria-hidden="true" />
      <i className="umbral-luz" aria-hidden="true" />
      <div className="hacemos-sala">
        <div className="hacemos-cab">
          <h2 id="hac-t" className="s-titulo">{cuida('Lo que sale del taller')}</h2>
          <p className="s-entradilla">Trabajamos la madera, el PVC y el aluminio. Lo hacemos, lo barnizamos y lo montamos nosotros.</p>
        </div>
        <ul ref={lista} className="oficios">
          {HACEMOS.map((h, n) => (
            <li key={h.nombre} data-abierto={n === k || undefined}>
              <button type="button" className="s-pieza" aria-expanded={n === k} aria-controls={`of-${n}`} onClick={() => elegir(n)}>
                <i aria-hidden="true" />{mayus(h.nombre)}
              </button>
              <div id={`of-${n}`} className="oficio" hidden={n !== k}>
                <p className="s-texto">{h.texto}</p>
                {h.ver
                  ? <Enlace icono="foto" onClick={() => verFoto(h.ver!)}>Ver un trabajo nuestro</Enlace>
                  : <Enlace icono="correo" href={carta(`Pregunta sobre ${h.nombre}`)}>Preguntar por esto</Enlace>}
                <div className="oficio-foto">
                  <div className="arco"><img {...foto(n)} loading="lazy" /></div>
                  <p className="s-menor s-suave">{pieFoto(n)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="arco-lado">
          <div className="nicho">
            <div className="arco">
              {HACEMOS.map((h, n) => (
                <span key={h.nombre} className="arco-foto" style={{ zIndex: HACEMOS.length - n }} data-pasada={n < k || undefined} data-detras={n > k || undefined}>
                  <img src={foto(n).src} alt="" loading="lazy" />
                </span>
              ))}
            </div>
          </div>
          <p className="s-menor s-suave">{pieFoto(k)}</p>
        </div>
        <div ref={pie} className="hacemos-pie"><Boton segundo icono="correo" href={carta('Tengo una idea para mi casa')}>Contarnos otra idea</Boton></div>
      </div>
    </section>
  )
}
