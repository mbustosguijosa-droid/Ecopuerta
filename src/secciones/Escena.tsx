import { useCallback, useEffect, useRef, useState } from 'react'
import { obra, type Clave } from '../datos'
import type { Mundo } from '../mundo/api'
import type { Modelo } from '../pedido/tipos'
import { Boton, BotonIcono, Icono, cuida } from '../sistema'
import { LogoMark } from '../Logo'
import { inerte, quieto, tramo } from '../util'
import cartel from '../fotos/cartel.webp'
import cartel1 from '../fotos/cartel-1x.webp'
import cartelMedio from '../fotos/cartel-medio.webp'
import cartelMedio1 from '../fotos/cartel-medio-1x.webp'
import cartelMovil from '../fotos/cartel-movil.webp'

export const FILA: Modelo[] = ['entrada', 'seguridad', 'lacadas', 'blanca', 'castellana']

/** Portada y galería: el mismo lienzo. Se entra pulsando la puerta y se recorre arrastrando. */
export default function Escena({ dentro, alEntrar, alMundo, configurar, verFoto, tapada }: {
  dentro: boolean
  alEntrar: () => void
  alMundo: (m: Mundo | null) => void
  configurar: (m: Modelo) => void
  verFoto: (c: Clave) => void
  /** El configurador está encima */
  tapada: boolean
}) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const fijo = useRef<HTMLDivElement>(null)
  const dibujo = useRef<HTMLDivElement>(null)
  const puerta = useRef<HTMLButtonElement>(null)
  const texto = useRef<HTMLDivElement>(null)
  const galeria = useRef<HTMLDivElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const mundo = useRef<Mundo | null>(null)
  const pedida = useRef(false)
  const yaDentro = useRef(dentro)
  const gesto = useRef<{ x: number; y: number; t: number; v: number; id: number; movido: boolean; /** Se ha movido hacia arriba o abajo: ya no es un toque */ lejos?: boolean } | null>(null)
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'plano'>('cargando')
  const [espera, setEspera] = useState(false)
  const [cruza, setCruza] = useState(false)
  const [i, setI] = useState(0)
  const [usada, setUsada] = useState(false)
  const [aviso, setAviso] = useState(0)

  const cruzar = useCallback(async () => {
    const m = mundo.current
    if (!m) {
      pedida.current = true
      setEspera(true)
      return
    }
    setEspera(false)
    setCruza(true)
    await m.entrar()
    scrollTo(0, 0)
    alEntrar()
  }, [alEntrar])

  useEffect(() => {
    let vivo = true
    let m: Mundo | null = null
    const c = lienzo.current!
    import('../mundo/mundo')
      .then(({ crearMundo }) => (vivo ? crearMundo(c, (a) => {
        const p = puerta.current
        // Mientras se prepara, la cámara va y viene: el botón no se mueve de la puerta de la imagen
        if (p && mundo.current && a.lugar === 'fuera') Object.assign(p.style, { left: `${a.caja[0]}px`, top: `${a.caja[1]}px`, width: `${a.caja[2]}px`, height: `${a.caja[3]}px` })
        if (texto.current) texto.current.style.opacity = String(1 - tramo(Math.abs(a.g - Math.round(a.g)), 0.12, 0.42))
        setI(Math.min(FILA.length - 1, Math.max(0, Math.round(a.g))))
      }, quieto) : null))
      .then((x) => {
        if (!x) return
        if (!vivo) return x.parar()
        m = mundo.current = x
        if (yaDentro.current) x.entrar(true)
        alMundo(x)
        setEstado('listo')
        document.documentElement.dataset.listo = '1'
        if (pedida.current) cruzar()
      })
      .catch((e) => {
        console.warn('Sin 3D:', e)
        // Sin WebGL la web es la misma, con las puertas dibujadas a escala
        return import('../pedido/mundoPlano').then(({ crearMundoPlano }) => {
          if (!vivo || !dibujo.current) return
          m = mundo.current = crearMundoPlano(dibujo.current, setI)
          alMundo(m)
          setEstado('plano')
          document.documentElement.dataset.listo = '1'
          if (pedida.current) cruzar()
        })
      })
    const baja = () => {
      const y = scrollY
      if (fijo.current) fijo.current.style.transform = quieto || y > innerHeight ? '' : `translateY(${y * 0.45}px)`
      // Lo escrito se va antes de que la cabecera pase por encima
      const q = Math.max(0, 1 - y / (innerHeight * 0.35))
      const ga = galeria.current
      if (ga) {
        ga.style.setProperty('--queda', String(q))
        ga.dataset.baja = y < 2 ? 'no' : q > 0 ? 'si' : 'fuera'
      }
      m?.ver(y < innerHeight * 0.98 && !document.hidden)
    }
    addEventListener('scroll', baja, { passive: true })
    document.addEventListener('visibilitychange', baja)
    return () => {
      vivo = false
      removeEventListener('scroll', baja)
      document.removeEventListener('visibilitychange', baja)
      m?.parar()
      mundo.current = null
      alMundo(null)
    }
  }, [alMundo, cruzar])

  // Al otro lado, el foco sigue a la persona: empieza en la galería
  useEffect(() => {
    if (dentro && !yaDentro.current) titulo.current?.focus({ preventScroll: true })
  }, [dentro])

  // En la portada no hay scroll. Si alguien lo intenta, la puerta le contesta
  useEffect(() => {
    if (dentro) return
    let y0 = 0
    let t = 0
    const llama = () => {
      setAviso((n) => n + 1)
      mundo.current?.encima(true)
      clearTimeout(t)
      t = window.setTimeout(() => mundo.current?.encima(false), 900)
    }
    const rueda = (e: WheelEvent) => Math.abs(e.deltaY) > 4 && llama()
    const toca = (e: TouchEvent) => { y0 = e.touches[0].clientY }
    const mueve = (e: TouchEvent) => Math.abs(e.touches[0].clientY - y0) > 40 && llama()
    const tecla = (e: KeyboardEvent) => ['ArrowDown', 'PageDown', 'End'].includes(e.key) && llama()
    scrollTo(0, 0)
    addEventListener('wheel', rueda, { passive: true })
    addEventListener('touchstart', toca, { passive: true })
    addEventListener('touchmove', mueve, { passive: true })
    addEventListener('keydown', tecla)
    return () => {
      clearTimeout(t)
      removeEventListener('wheel', rueda)
      removeEventListener('touchstart', toca)
      removeEventListener('touchmove', mueve)
      removeEventListener('keydown', tecla)
    }
  }, [dentro])

  const donde = (e: React.PointerEvent) => {
    const r = lienzo.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1] as const
  }
  const ir = (k: number) => {
    setUsada(true)
    mundo.current?.ir(k)
  }
  const o = obra(FILA[i])
  return (
    <section
      id="inicio" className="escena" data-tono="escena" data-dentro={dentro || undefined} data-cruza={cruza || undefined} data-estado={estado} data-tapada={tapada || undefined}
      onPointerMove={(e) => e.pointerType === 'mouse' && !tapada && mundo.current?.puntero(...donde(e))}
    >
      <div ref={fijo} className="escena-fijo">
        <picture aria-hidden="true"><source media="(max-aspect-ratio:1/2)" srcSet={cartelMovil} /><source media="(max-aspect-ratio:17/20)" srcSet={`${cartelMedio1} 1x, ${cartelMedio} 2x`} /><img className="escena-cartel" {...({ fetchpriority: 'high' } as object)} src={cartel} srcSet={`${cartel1} 1x, ${cartel} 2x`} alt="" /></picture>
        <div ref={dibujo} className="escena-plano" aria-hidden="true" />
        <canvas
          ref={lienzo} aria-hidden="true"
          onPointerDown={(e) => {
            if (!dentro || gesto.current || e.button) return
            gesto.current = { x: e.clientX, y: e.clientY, t: performance.now(), v: 0, id: e.pointerId, movido: false }
          }}
          onPointerMove={(e) => {
            const g = gesto.current
            const m = mundo.current
            if (!m || !dentro) return
            if (!g) {
              if (e.pointerType === 'mouse') e.currentTarget.style.cursor = m.tocar(...donde(e)) >= 0 ? 'pointer' : 'grab'
              return
            }
            if (g.id !== e.pointerId) return
            if (!(e.buttons & 1)) {
              // Se soltó encima de otra cosa y aquí no llegó el aviso
              if (g.movido) m.soltar(0)
              gesto.current = null
              return
            }
            const dx = e.clientX - g.x
            if (!g.movido) {
              if (Math.abs(e.clientY - g.y) > 6) g.lejos = true
              if (Math.abs(dx) < 6) return
              g.movido = true
              e.currentTarget.setPointerCapture(e.pointerId)
              e.currentTarget.style.cursor = 'grabbing'
              setUsada(true)
            }
            const t = performance.now()
            const dt = Math.max(1, t - g.t)
            m.arrastrar(dx)
            g.v = g.v * 0.6 + ((dx / dt) * 1000) * 0.4
            g.x = e.clientX
            g.t = t
          }}
          onPointerUp={(e) => {
            const g = gesto.current
            if (g?.id !== e.pointerId) return
            gesto.current = null
            const m = mundo.current
            if (!m || !g) return
            if (g.movido) return m.soltar(performance.now() - g.t > 90 ? 0 : g.v)
            if (g.lejos) return
            const k = m.tocar(...donde(e))
            if (k === i) configurar(FILA[k])
            else if (k >= 0) ir(k)
          }}
          onPointerCancel={(e) => {
            if (gesto.current?.id !== e.pointerId) return
            if (gesto.current?.movido) mundo.current?.soltar(0)
            gesto.current = null
          }}
        />

        <div className="portada" {...inerte(dentro || cruza)}>
          <span className="portada-marca"><LogoMark className="s-logo" />Ecopuerta</span>
          <div className="portada-texto">
            <h1 className="s-portada">{cuida('Puertas hechas a tu medida')}</h1>
            <p className="s-entradilla">Somos una carpintería familiar. Hacemos puertas, armarios y vestidores desde 2007.</p>
            <p className="s-entradilla portada-corta">Carpintería familiar desde 2007. También armarios y vestidores.</p>
          </div>
          <button
            ref={puerta} type="button" className="portada-puerta"
            onPointerEnter={(e) => e.pointerType === 'mouse' && mundo.current?.encima(true)}
            onPointerLeave={() => mundo.current?.encima(false)}
            onFocus={() => mundo.current?.encima(true)} onBlur={() => mundo.current?.encima(false)}
            onClick={cruzar} aria-busy={espera || undefined}
          >
            <i aria-hidden="true" key={aviso} />
            <span>{espera ? 'Abriendo la puerta' : 'Abrir la puerta'}</span>
          </button>
        </div>

        <div
          ref={galeria} id="trabajos" className="galeria" role="group" aria-roledescription="galería" aria-label="Nuestros trabajos" {...inerte(!dentro || tapada)}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!d) return
            e.preventDefault()
            ir(Math.min(FILA.length - 1, Math.max(0, i + d)))
          }}
        >
          <h2 ref={titulo} tabIndex={-1} className="galeria-seccion s-entradilla">Nuestros trabajos</h2>
          <div ref={texto} className="galeria-texto" aria-live="polite">
            <h3 key={`t${i}`} className="s-titulo">{cuida(o.nombre.join(' '))}</h3>
            <p key={`p${i}`} className="s-texto">{o.texto}</p>
          </div>
          <div className="s-botones galeria-botones">
            <Boton onClick={() => configurar(FILA[i])}>Hazla a tu medida</Boton>
            <Boton segundo icono="foto" onClick={() => verFoto(FILA[i])}>Ver la foto</Boton>
          </div>
          <div className="galeria-pie">
            <BotonIcono n="volver" nombre="Puerta anterior" disabled={i === 0} onClick={() => ir(i - 1)} />
            <ol>
              {FILA.map((c, k) => <li key={c}><button type="button" aria-current={k === i || undefined} onClick={() => ir(k)}><i aria-hidden="true" /><span>{obra(c).corto}</span></button></li>)}
            </ol>
            <BotonIcono n="ir" nombre="Puerta siguiente" disabled={i === FILA.length - 1} onClick={() => ir(i + 1)} />
            <span className="galeria-pista s-menor" data-fuera={usada || undefined}><Icono n="ancho" t={20} />Arrastra para ver más</span>
          </div>
        </div>
      </div>
    </section>
  )
}
