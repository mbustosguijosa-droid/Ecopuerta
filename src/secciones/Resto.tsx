import { useEffect, useRef, useState } from 'react'
import pino from '../fotos/tabla-pino.webp'
import sapelli from '../fotos/tabla-sapelli.webp'
import nogal from '../fotos/tabla-nogal.webp'
import { CORREO, FACEBOOK, INSTAGRAM, carta } from '../datos'

function useVisto<T extends HTMLElement>(margen = '0px 0px -25% 0px') {
  const ref = useRef<T>(null)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (e.target.classList.add('visto'), io.disconnect()), { rootMargin: margen })
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [margen])
  return ref
}

const TABLAS: { n: string; t: string; c: string; img?: string }[] = [
  { n: 'Pino', t: 'Claro y cálido, con la veta muy marcada.', c: 'claro', img: pino },
  { n: 'Sapelli', t: 'Rojizo. El de las puertas de siempre.', c: 'oscuro', img: sapelli },
  { n: 'Nogal', t: 'Oscuro y sereno, bueno en hojas lisas.', c: 'oscuro', img: nogal },
  { n: 'Lacado', t: 'Color liso, con líneas fresadas o molduras.', c: 'claro lacado' },
  { n: 'PVC', t: 'Aguanta la humedad y pide poco cuidado.', c: 'claro pvc' },
  { n: 'Aluminio', t: 'Ligero, resistente y de líneas finas.', c: 'claro aluminio' },
]

export function Materiales() {
  const ref = useVisto<HTMLUListElement>()
  return (
    <section id="materiales" className="materiales" data-tono="dia" tabIndex={-1} aria-labelledby="mat-t">
      <h2 id="mat-t">De qué está <i>hecho</i></h2>
      <ul ref={ref}>
        {TABLAS.map((t, i) => (
          <li key={t.n} className={`tabla ${t.c}`} style={{ ['--i' as string]: i, backgroundImage: t.img && `url(${t.img})` }}>
            <h3>{t.n}</h3>
            <p>{t.t}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const PASOS = [
  { v: 'Hablamos', t: 'Nos cuentas qué necesitas y te aconsejamos.', a: 6 },
  { v: 'Medimos', t: 'Vamos a tu casa y tomamos las medidas.', a: 32 },
  { v: 'Fabricamos', t: 'Lo hacemos a mano en el taller.', a: 62 },
  { v: 'Montamos', t: 'Lo instalamos nosotros mismos.', a: 90 },
]

/** Cada paso abre un poco más la puerta, dibujada en planta como en un plano. */
export function Pasos() {
  const ref = useVisto<HTMLOListElement>()
  return (
    <section className="pasos" data-tono="dia" aria-labelledby="pasos-t">
      <h2 id="pasos-t">Cuatro pasos <i>y se abre</i></h2>
      <ol ref={ref}>
        {PASOS.map((p, i) => {
          const r = (p.a * Math.PI) / 180
          const x = 40 + 200 * Math.cos(r)
          const y = 20 + 200 * Math.sin(r)
          return (
            <li key={p.v} style={{ ['--a' as string]: `${p.a}deg`, ['--i' as string]: i }}>
              <svg viewBox="0 0 280 236" aria-hidden="true">
                <path className="barrido" d={`M40 20L240 20A200 200 0 0 1 ${x} ${y}Z`} />
                <path className="arco" d="M240 20A200 200 0 0 1 40 220" />
                <path className="pared" d="M0 20h40M240 20h40" />
                <path className="hoja-planta" d="M40 20h200" />
                <circle cx="40" cy="20" r="6" />
              </svg>
              <h3>{i + 1}. {p.v}</h3>
              <p>{p.t}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function Familia() {
  return (
    <section id="taller" className="familia" data-tono="rojo" tabIndex={-1} aria-labelledby="fam-t">
      <h2 id="fam-t">Una familia, <i>un oficio</i></h2>
      <div className="familia-texto">
        <p>Llevamos más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory.</p>
        <p>Seguimos siendo un taller pequeño. Quien te aconseja es quien mide, quien fabrica y quien monta, y el trato es de persona a persona.</p>
      </div>
      <div className="falta"><p>Aquí va una foto de la familia en el taller</p></div>
    </section>
  )
}

export function Correo() {
  const ref = useVisto<HTMLElement>('0px 0px -45% 0px')
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(CORREO)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2200)
    } catch {
      getSelection()?.selectAllChildren(document.getElementById('dir')!)
    }
  }
  return (
    <section ref={ref} id="correo" className="correo" data-tono="noche" tabIndex={-1} aria-labelledby="cor-t">
      <span className="rendija" aria-hidden="true" />
      <h2 id="cor-t">Dejamos la puerta <i>entreabierta</i></h2>
      <p>Cuéntanos qué tienes en la cabeza. Si puedes, manda una foto del hueco y las medidas aproximadas.</p>
      <a id="dir" className="direccion" href={carta('Hola, Ecopuerta')}>{CORREO}</a>
      <button className="boton hueco" onClick={copiar} aria-live="polite">{copiado ? 'Copiado' : 'Copiar el correo'}</button>
      <footer>
        <span>Ecopuerta Factory, desde 2007</span>
        <a href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</a>
        <a href={FACEBOOK} target="_blank" rel="noreferrer">Facebook</a>
      </footer>
    </section>
  )
}
