import { useEffect, useRef, useState } from 'react'
import Boton from '../Boton'
import { OBRAS, carta, type Clave } from '../datos'
import { ACABADOS, MUESTRAS, type NombreAcabado } from '../puerta/acabados'
import type { Motor } from '../puerta/motor'
import { irA, quieto, tramo } from '../util'
import cartel from '../fotos/cartel.webp'
import cartelMovil from '../fotos/cartel-movil.webp'

const ENTRADA = 4.2 // pantallas de recorrido hasta cruzar la puerta
const PASO = 0.7 // pantallas por cada trabajo de la fila
const N = OBRAS.length + 1 // el último es el que falta por hacer
const LARGO = ENTRADA + PASO * (N - 1) + 0.5
const SALAS: [string, string][] = [...OBRAS.map((o) => o.sala), ['#ffc93c', '#eab32c']]

/** Qué es cada pieza de la puerta */
const PIEZAS: Record<string, [string, string]> = {
  montante: ['Montante', 'Las dos piezas largas de los lados. Sujetan toda la hoja.'],
  travesano: ['Travesaño', 'Cruza la puerta de lado a lado y une los montantes.'],
  peinazo: ['Peinazo', 'La pieza corta que separa un cuarterón del siguiente.'],
  cuarteron: ['Cuarterón', 'El panel tallado que rellena cada hueco.'],
  bisagra: ['Bisagra', 'De aquí cuelga la puerta.'],
  cerradura: ['Cerradura', 'El cierre, con su escudo dorado.'],
  herraje: ['Herraje', 'Las piezas de metal que se ven y se tocan.'],
}
// Cuándo aparece y se va cada texto del recorrido
const ACTOS: [number, number, number, number][] = [[-1, 0, 0.05, 0.12], [0.17, 0.24, 0.4, 0.47], [0.57, 0.63, 0.73, 0.78]]

export default function Portada({ abrir }: { abrir: (c: Clave) => void }) {
  const sec = useRef<HTMLElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const motor = useRef<Motor | null>(null)
  const actos = useRef<(HTMLDivElement | null)[]>([])
  const sala = useRef<HTMLDivElement>(null)
  const senas = useRef<(HTMLSpanElement | null)[]>([])
  const nota = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ x: number; y: number; movido: boolean } | null>(null)
  const [listo, setListo] = useState(false)
  const [plana, setPlana] = useState(quieto)
  const [i, setI] = useState(0)
  const [dentro, setDentro] = useState(false)
  const [abierta, setAbierta] = useState(false)
  const [pieza, setPieza] = useState<string | null>(null)
  const [color, setColor] = useState<Record<number, NombreAcabado | null>>({})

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
    const muestra = (e: HTMLElement | null, x: number) => {
      if (!e) return
      e.style.opacity = String(x)
      e.style.visibility = x < 0.02 ? 'hidden' : 'visible'
    }
    const pintar = (t: number, g: number, ab: boolean) => {
      ACTOS.forEach(([a, b, d, e], k) => muestra(actos.current[k], tramo(t, a, b) * (1 - tramo(t, d, e))))
      muestra(sala.current, tramo(t, 0.94, 0.995))
      if (t < 0.15 || t > 0.6) setPieza(null)
      const k = Math.round(g)
      const cerca = t > 0.985 && !ab ? 1 - tramo(Math.abs(g - k), 0.06, 0.16) : 0
      senas.current.forEach((e, n) => {
        const q = OBRAS[k]?.senas[n]
        const p = q && cerca ? m?.punto(k, q[1], q[2]) : null
        muestra(e, p ? cerca : 0)
        if (!e || !p) return
        e.style.transform = `translate(${p[0]}px,${p[1]}px)`
        e.toggleAttribute('data-izq', p[0] > c.clientWidth - 190)
      })
      setDentro(t > 0.9)
      setAbierta(ab)
      setI(Math.round(g))
    }
    import('../puerta/motor')
      // Un lienzo solo admite un motor: si ya nos hemos ido, no se crea
      .then(({ crearMotor }) => (vivo ? crearMotor(c, OBRAS.map((o) => o.clave), SALAS, pintar, () => {}) : null))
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

  const ir = (g: number) => scrollTo({ top: sec.current!.offsetTop + (ENTRADA + 0.1 + g * PASO) * innerHeight, behavior: 'smooth' })
  const punto = (e: React.PointerEvent) => {
    const r = lienzo.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1] as const
  }
  const senala = (e: React.PointerEvent) => {
    const p = motor.current?.pieza(...punto(e)) ?? null
    setPieza(p)
    const r = lienzo.current!.getBoundingClientRect()
    const x = Math.min(e.clientX - r.left, r.width - 290)
    if (nota.current) nota.current.style.transform = `translate(${Math.max(12, x)}px,${Math.max(80, Math.min(e.clientY - r.top, r.height - 130))}px)`
    return p
  }
  const pinta = (k: number, n: NombreAcabado | null) => {
    motor.current?.acabado(k, n)
    setColor((c) => ({ ...c, [k]: n }))
  }

  if (plana)
    return (
      <section id="inicio" className="portada plana" tabIndex={-1}>
        <div className="marco">
          <div className="escena">
            <picture><source media="(max-width:767px)" srcSet={cartelMovil} /><img className="cartel" src={cartel} alt="" /></picture>
            <div className="acto uno"><Titular verTrabajos={() => irA('trabajos')} /></div>
          </div>
        </div>
        <div id="trabajos" className="rejilla" tabIndex={-1}>
          <h2>Nuestros trabajos</h2>
          <ul>
            {OBRAS.map((o) => (
              <li key={o.clave}>
                <button onClick={() => abrir(o.clave)}>
                  <img src={o.foto} alt="" width={o.w} height={o.h} loading="lazy" />
                  <span>{o.nombre.join(' ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    )

  const o = OBRAS[i]
  // Las puertas se abren para ver su foto; los muebles se abren de verdad
  const verbo = o?.clave === 'armario' ? 'Abrir el armario' : o?.clave === 'vestidor' ? 'Abrir los cajones' : null
  return (
    <section ref={sec} id="inicio" className="portada" tabIndex={-1} style={{ height: `${(LARGO + 1) * 100}svh` }}>
      <span id="trabajos" className="ancla" tabIndex={-1} style={{ top: `${(ENTRADA + 0.1) * 100}svh` }} />
      <div className="marco">
        <div className="escena" data-dentro={dentro || undefined}>
          <picture><source media="(max-width:767px)" srcSet={cartelMovil} /><img className="cartel" src={cartel} alt="" /></picture>
          <canvas
            ref={lienzo}
            className={listo ? 'listo' : ''}
            aria-hidden="true"
            onPointerDown={(e) => {
              gesto.current = { x: e.clientX, y: e.clientY, movido: false }
              if (dentro) e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const g = gesto.current
              if (g && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 6) g.movido = true
              if (g?.movido && dentro) {
                motor.current?.girar((e.clientX - g.x) * 0.008)
                g.x = e.clientX
                return
              }
              if (e.pointerType !== 'mouse') return
              motor.current?.puntero(...punto(e))
              const k = dentro ? (motor.current?.tocar(...punto(e)) ?? -1) : -1
              motor.current?.sobre(k)
              const h = dentro ? k >= 0 : !!senala(e)
              e.currentTarget.style.cursor = h ? 'pointer' : ''
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return
              setPieza(null)
              motor.current?.sobre(-1)
            }}
            onPointerCancel={() => (gesto.current = null)}
            onPointerUp={(e) => {
              const g = gesto.current
              gesto.current = null
              const m = motor.current
              if (!m || !g || g.movido) return
              if (!dentro) return void senala(e)
              const k = m.tocar(...punto(e))
              if (k === i && verbo) m.abrir(!abierta)
              else if (k === i && o) abrir(o.clave)
              else if (k >= 0) ir(k)
            }}
          />
          <div className="acto uno" ref={(e) => { actos.current[0] = e }}>
            <Titular verTrabajos={() => ir(0)} />
            <Muestras titulo="Prueba otro acabado" ahora={color[-1] ?? null} foto="Pino y sapelli" pon={(n) => pinta(-1, n)} />
          </div>
          <div className="acto dos" ref={(e) => { actos.current[1] = e }}>
            <h2>Una puerta por dentro</h2>
            <p>Montantes, travesaños, peinazos y cuarterones. Cada uno se corta para su hueco y encaja con el de al lado.</p>
            <p className="pista">Toca una pieza y verás qué es.</p>
          </div>
          <div className="acto dos" ref={(e) => { actos.current[2] = e }}>
            <h2>Montada y barnizada</h2>
            <p>El barniz protege la madera y le saca el color. Se lo damos en nuestro taller, antes de llevarla a tu casa.</p>
          </div>
          <div ref={nota} className="nota" data-ver={pieza ? '' : undefined} role="status">
            {pieza && PIEZAS[pieza] && <div><b>{PIEZAS[pieza][0]}</b><p>{PIEZAS[pieza][1]}</p></div>}
          </div>

          <div ref={sala} className="sala" style={{ ['--fondo' as string]: SALAS[i][0], ['--anillo' as string]: SALAS[i][0] }}>
            {[0, 1].map((n) => (
              <span key={n} className="sena" ref={(e) => { senas.current[n] = e }}><i /><b>{o?.senas[n]?.[0]}</b></span>
            ))}
            <div className="obra-texto" key={i}>
              <h2>{o ? o.nombre.join(' ') : 'La siguiente es la tuya'}</h2>
              <p>{o ? o.texto : 'Esta todavía no existe. Cuéntanos cómo la imaginas y la hacemos a tu medida.'}</p>
              {o && <Muestras titulo="Prueba otro acabado" ahora={color[i] ?? null} foto="Como en la foto" pon={(n) => pinta(i, n)} />}
              <div className="botones">
                {o ? (
                  <>
                    {verbo && <Boton onClick={() => motor.current?.abrir(!abierta)}>{abierta ? 'Cerrar' : verbo}</Boton>}
                    <Boton hueco={!!verbo} onClick={() => abrir(o.clave)}>{verbo ? 'Ver la foto' : 'Abrir y ver la foto'}</Boton>
                  </>
                ) : <Boton href={carta('Una puerta a medida')}>Escribir un correo</Boton>}
              </div>
            </div>
            <p className="arrastra">Modelo 3D orientativo. Arrastra para girarlo.</p>
            <ul className="indice" aria-label="Trabajos">
              {[...OBRAS.map((x) => x.corto), 'La tuya'].map((n, k) => (
                <li key={n}><button aria-current={k === i || undefined} onClick={() => ir(k)}><span>{n}</span></button></li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Muestras({ titulo, ahora, foto, pon }: { titulo: string; ahora: NombreAcabado | null; foto?: string; pon: (n: NombreAcabado | null) => void }) {
  const todas = foto ? [{ id: null, n: foto }, ...MUESTRAS] : MUESTRAS
  return (
    <div className="muestras" role="group" aria-label={titulo}>
      <p>{titulo}: <b>{todas.find((x) => x.id === ahora)!.n}</b></p>
      <ul>
        {todas.map(({ id, n }) => (
          <li key={n}>
            <button aria-label={n} title={n} aria-pressed={ahora === id} onClick={() => pon(id)}>
              <span style={{ background: id ? `linear-gradient(105deg,${ACABADOS[id].a} 35%,${ACABADOS[id].b})` : 'linear-gradient(135deg,#f2c987 50%,#8a3d1d 50%)' }} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Titular({ verTrabajos }: { verTrabajos: () => void }) {
  return (
    <div className="titular">
      <h1>Puertas hechas <span>pieza a pieza</span></h1>
      <div className="lema">
        <p>Somos una carpintería familiar. Hacemos puertas, armarios y vestidores a medida desde 2007.</p>
        <div className="botones">
          <Boton onClick={verTrabajos}>Ver trabajos</Boton>
          <Boton hueco onClick={() => irA('hacemos')}>¿Hacéis lo que busco?</Boton>
        </div>
      </div>
    </div>
  )
}
