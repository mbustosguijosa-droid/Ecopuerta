import { useEffect, useRef, useState } from 'react'
import { OBRAS, carta, type Clave } from '../datos'
import type { Motor } from '../puerta/motor'
import { irA, quieto, tramo } from '../util'
import type { Salida } from './Ficha'
import cartel from '../fotos/cartel.webp'
import cartelMovil from '../fotos/cartel-movil.webp'

const ENTRADA = 2.5 // pantallas de recorrido hasta cruzar la puerta
const PASO = 0.62 // pantallas por cada puerta de la fila
const N = OBRAS.length + 1 // la última es la que falta por hacer
const LARGO = ENTRADA + PASO * (N - 1) + 0.5

export default function Portada({ abrir }: { abrir: (c: Clave, de?: Salida) => void }) {
  const sec = useRef<HTMLElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const motor = useRef<Motor | null>(null)
  const izq = useRef<HTMLDivElement>(null)
  const sala = useRef<HTMLDivElement>(null)
  const [listo, setListo] = useState(false)
  const [plana, setPlana] = useState(quieto)
  const [i, setI] = useState(0)
  const [dentro, setDentro] = useState(false)

  useEffect(() => {
    if (plana) return
    let vivo = true
    let m: Motor | null = null
    const s = sec.current!
    const c = lienzo.current!
    const donde = () => {
      const y = (scrollY - s.offsetTop) / innerHeight
      return [Math.min(1, Math.max(0, y / ENTRADA)), Math.min(N - 1, Math.max(0, (y - ENTRADA - 0.1) / PASO))]
    }
    const leer = () => {
      const [t, g] = donde()
      m?.progreso(t, g)
    }
    const pintar = (t: number, g: number) => {
      const a = izq.current
      const b = sala.current
      if (!a || !b) return
      const f = 1 - tramo(t, 0.26, 0.46)
      a.style.opacity = String(f)
      a.style.visibility = f < 0.02 ? 'hidden' : 'visible'
      a.style.setProperty('--ir', String(tramo(t, 0.06, 0.5)))
      const d = tramo(t, 0.93, 0.995)
      b.style.opacity = String(d)
      b.style.visibility = d < 0.02 ? 'hidden' : 'visible'
      setDentro(t > 0.84)
      setI(Math.round(g))
    }
    import('../puerta/motor')
      .then(async ({ crearMotor }) => {
        await document.fonts.load('400 40px "Playfair Variable"')
        // Un lienzo solo admite un motor: si ya nos hemos ido, no se crea
        return vivo ? crearMotor(c, OBRAS.map((o) => o.hoja), pintar) : null
      })
      .then((x) => {
        if (!x) return
        if (!vivo) return x.parar()
        m = motor.current = x
        const [t, g] = donde()
        m.progreso(t, g, true)
        setListo(true)
        document.documentElement.dataset.listo = '1'
      })
      .catch((e) => {
        console.warn('Sin 3D:', e)
        if (vivo) setPlana(true)
      })
    const io = new IntersectionObserver(([e]) => m?.ver(e.isIntersecting))
    io.observe(s)
    addEventListener('scroll', leer, { passive: true })
    addEventListener('resize', leer)
    return () => {
      vivo = false
      io.disconnect()
      removeEventListener('scroll', leer)
      removeEventListener('resize', leer)
      m?.parar()
      motor.current = null
    }
  }, [plana])

  const ir = (g: number, suave = true) => {
    const s = sec.current!
    scrollTo({ top: s.offsetTop + (ENTRADA + 0.1 + g * PASO) * innerHeight, behavior: suave ? 'smooth' : 'auto' })
  }
  const verFicha = (k: number) => {
    const o = OBRAS[k]
    if (!o) return irA('correo')
    const m = motor.current
    const r = lienzo.current?.getBoundingClientRect()
    if (!m || !r) return abrir(o.clave)
    const q = m.caja(k)
    abrir(o.clave, { x: q.x + r.left, y: q.y + r.top, w: q.w, h: q.h })
  }
  const punto = (e: React.PointerEvent | React.MouseEvent) => {
    const r = lienzo.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1] as const
  }

  if (plana)
    return (
      <section id="inicio" className="portada plana" data-tono="noche" tabIndex={-1}>
        <div className="marco">
          <picture><source media="(max-width:767px)" srcSet={cartelMovil} /><img className="cartel" src={cartel} alt="" /></picture>
          <Titular verTrabajos={() => irA('trabajos')} />
        </div>
        <div id="trabajos" className="rejilla" data-tono="dia" tabIndex={-1}>
          <h2>Nuestros <i>trabajos</i></h2>
          <ul>
            {OBRAS.map((o) => (
              <li key={o.clave}>
                <button onClick={() => abrir(o.clave)}>
                  <img src={o.hoja} alt="" width={512} height={1216} loading="lazy" />
                  <span>{o.nombre.join(' ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    )

  const o = OBRAS[i]
  return (
    <section ref={sec} id="inicio" className="portada" data-tono={dentro ? 'dia' : 'noche'} tabIndex={-1} style={{ height: `${(LARGO + 1) * 100}svh` }}>
      <span id="trabajos" className="ancla" tabIndex={-1} style={{ top: `${(ENTRADA + 0.1) * 100}svh` }} />
      <div className="marco">
        <picture><source media="(max-width:767px)" srcSet={cartelMovil} /><img className="cartel" src={cartel} alt="" /></picture>
        <canvas
          ref={lienzo}
          className={listo ? 'listo' : ''}
          aria-hidden="true"
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return
            const [x, y] = punto(e)
            motor.current?.puntero(x, y)
            const k = motor.current?.cual(x, y) ?? -1
            motor.current?.sobre(k)
            e.currentTarget.style.cursor = k >= 0 || !dentro ? 'pointer' : ''
          }}
          onPointerLeave={() => motor.current?.sobre(-1)}
          onClick={(e) => {
            const m = motor.current
            if (!m) return
            if (!dentro) return m.empujar()
            const k = m.cual(...punto(e))
            if (k === i) verFicha(k)
            else if (k >= 0) ir(k)
          }}
        />
        <div ref={izq} className="titular-caja"><Titular verTrabajos={() => ir(0)} /></div>
        <div ref={sala} className="sala">
          <div className="obra-texto" key={i}>
            <h2>{o ? <>{o.nombre[0]} <i>{o.nombre[1]}</i></> : <>La siguiente <i>es la tuya</i></>}</h2>
            <p>{o ? o.texto : 'Esta todavía no existe. Cuéntanos cómo la imaginas y la dibujamos contigo.'}</p>
            {o ? (
              <button className="boton" onClick={() => verFicha(i)}>Abrir esta puerta</button>
            ) : (
              <a className="boton" href={carta('Una puerta a medida')}>Escribir un correo</a>
            )}
          </div>
          <ul className="indice" aria-label="Trabajos">
            {[...OBRAS.map((x) => x.corto), 'La tuya'].map((n, k) => (
              <li key={n}>
                <button
                  aria-current={k === i || undefined}
                  onClick={() => ir(k)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && motor.current?.sobre(k)}
                  onPointerLeave={() => motor.current?.sobre(-1)}
                >
                  <span>{n}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Titular({ verTrabajos }: { verTrabajos: () => void }) {
  return (
    <div className="titular">
      <h1><span>Pasa y mira</span> <i>lo que hacemos</i></h1>
      <div className="lema">
        <p>Somos una carpintería familiar. Hacemos puertas, armarios y vestidores a medida desde 2007.</p>
        <div className="botones">
          <button className="boton" onClick={verTrabajos}>Ver trabajos</button>
          <button className="boton hueco" onClick={() => irA('buscador')}>¿Hacéis lo que busco?</button>
        </div>
      </div>
    </div>
  )
}
