import { useEffect, useRef, useState } from 'react'
import Boton from '../Boton'
import { carta } from '../datos'
import { MUESTRAS, type NombreAcabado } from '../puerta/acabados'
import type { Banco, Dibujo } from '../puerta/banco'
import { quieto, tramo } from '../util'
import { Muestras } from './Portada'
import final from '../fotos/pasos.webp'

const PASOS = [
  { v: 'Hablamos', t: 'Nos cuentas qué necesitas y te aconsejamos. Todo empieza con un dibujo.' },
  { v: 'Medimos', t: 'Vamos a tu casa y tomamos las medidas de tu hueco.' },
  { v: 'Fabricamos', t: 'Cortamos cada pieza, la montamos y le damos el acabado en el taller.' },
  { v: 'Montamos', t: 'La llevamos a tu casa y la colocamos nosotros mismos.' },
]
const DIBUJOS: [Dibujo, string][] = [['castellana', 'Castellana'], ['molduras', 'Con molduras'], ['fresada', 'Fresada']]
const TRAMO = 0.85 // pantallas de recorrido por paso

/** Cuatro pasos que se tocan: quien mira dibuja, mide, acaba y abre su propia puerta. */
export default function Pasos() {
  const sec = useRef<HTMLElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const banco = useRef<Banco | null>(null)
  const cotas = useRef<(HTMLElement | null)[]>([])
  const [plana, setPlana] = useState(quieto)
  const [paso, setPaso] = useState(0)
  const [dib, setDib] = useState<Dibujo>('castellana')
  const [ancho, setAncho] = useState(82)
  const [alto, setAlto] = useState(203)
  const [color, setColor] = useState<NombreAcabado>('nogal')
  const [abierta, setAbierta] = useState(false)

  useEffect(() => {
    if (plana) return
    let vivo = true
    let b: Banco | null = null
    let pedido = false
    const s = sec.current!
    const c = lienzo.current!
    // Mientras se llega a la sección, la puerta ya se va dibujando
    const donde = () => Math.min(3.999, Math.max(0, (scrollY - s.offsetTop) / innerHeight / TRAMO))
    const leer = () => {
      const p = donde()
      setPaso(Math.floor(p))
      if (p < 3.2) setAbierta(false)
      b?.progreso(p)
    }
    const pintar = (p: number, xy: [number, number][]) => {
      const o = tramo(p, 1.25, 1.45) * (1 - tramo(p, 1.9, 2))
      cotas.current.forEach((e, k) => {
        if (!e) return
        e.style.opacity = String(o)
        e.style.transform = `translate(${xy[k][0]}px,${xy[k][1]}px) translate(-50%,-50%)`
      })
    }
    // La escena se prepara un poco antes de llegar, no al abrir la web
    const io = new IntersectionObserver(([e]) => {
      b?.ver(e.isIntersecting)
      if (!e.isIntersecting || pedido) return
      pedido = true
      import('../puerta/banco')
        .then(({ crearBanco }) => (vivo ? crearBanco(c, pintar) : null))
        .then((x) => {
          if (!x) return
          if (!vivo) return x.parar()
          b = banco.current = x
          x.ver(true)
          x.progreso(donde(), true)
          c.classList.add('listo')
          s.dataset.listo = '1'
        })
        .catch((err) => {
          console.warn('Sin 3D:', err)
          if (vivo) setPlana(true)
        })
    }, { rootMargin: '60% 0px' })
    io.observe(s)
    addEventListener('scroll', leer, { passive: true })
    addEventListener('resize', leer)
    leer()
    return () => {
      vivo = false
      io.disconnect()
      removeEventListener('scroll', leer)
      removeEventListener('resize', leer)
      b?.parar()
      banco.current = null
    }
  }, [plana])

  useEffect(() => banco.current?.puerta(dib, ancho / 100, alto / 100), [dib, ancho, alto])
  useEffect(() => banco.current?.acabado(color), [color])
  useEffect(() => banco.current?.abrir(abierta), [abierta])

  const ir = (k: number) => scrollTo({ top: sec.current!.offsetTop + (k + 0.72) * TRAMO * innerHeight, behavior: 'smooth' })
  const nDib = DIBUJOS.find((d) => d[0] === dib)![1].toLowerCase()
  const nColor = MUESTRAS.find((m) => m.id === color)!.n.toLowerCase()

  if (plana)
    return (
      <section id="pasos" className="pasos plana" tabIndex={-1} aria-labelledby="pasos-t">
        <div className="pasos-marco">
          <h2 id="pasos-t">Del hueco a la puerta</h2>
          <div className="pasos-escena"><img src={final} alt="Una puerta de nogal recién colocada en su hueco" /></div>
          <ol>{PASOS.map((p, k) => <li key={p.v} data-activo=""><h3><span>{k + 1}</span>{p.v}</h3><div className="paso-dentro"><p>{p.t}</p></div></li>)}</ol>
        </div>
      </section>
    )

  const mandos = [
    <div className="opciones" role="group" aria-label="Elige un dibujo" key="0">
      {DIBUJOS.map(([d, n]) => <button key={d} aria-pressed={dib === d} onClick={() => setDib(d)}>{n}</button>)}
    </div>,
    <div className="medidas" key="1">
      <label>Ancho <b>{ancho} cm</b><input type="range" min={62} max={102} value={ancho} onChange={(e) => setAncho(+e.target.value)} /></label>
      <label>Alto <b>{alto} cm</b><input type="range" min={185} max={225} value={alto} onChange={(e) => setAlto(+e.target.value)} /></label>
    </div>,
    <Muestras key="2" titulo="Elige el acabado" ahora={color} pon={(n) => n && setColor(n)} />,
    <div className="botones" key="3">
      <Boton onClick={() => setAbierta(!abierta)}>{abierta ? 'Cerrar la puerta' : 'Abrir la puerta'}</Boton>
      <Boton hueco href={carta('Quiero una puerta como esta', `Hola:\n\nHe hecho esta puerta en vuestra web:\n- Dibujo: ${nDib}\n- Medidas aproximadas: ${ancho} x ${alto} cm\n- Acabado: ${nColor}\n\n¿Podéis hacerla?`)}>Preguntar por ella</Boton>
    </div>,
  ]
  return (
    <section ref={sec} id="pasos" className="pasos" tabIndex={-1} aria-labelledby="pasos-t" style={{ height: `calc(${4 * TRAMO * 100}svh + 100svh)` }}>
      <div className="pasos-marco">
        <h2 id="pasos-t">Del hueco a la puerta</h2>
        <div className="pasos-escena" onPointerMove={(e) => e.pointerType === 'mouse' && banco.current?.puntero((e.nativeEvent.offsetX / e.currentTarget.clientWidth) * 2 - 1)}>
          <canvas ref={lienzo} aria-hidden="true" onClick={() => paso === 3 && setAbierta(!abierta)} />
          <span className="cota" ref={(e) => { cotas.current[0] = e }} aria-hidden="true">{ancho} cm</span>
          <span className="cota" ref={(e) => { cotas.current[1] = e }} aria-hidden="true">{alto} cm</span>
        </div>
        <ol>
          {PASOS.map((p, k) => (
            <li key={p.v} data-activo={k === paso ? '' : undefined}>
              <h3><button aria-expanded={k === paso} aria-controls={`paso${k}`} onClick={() => ir(k)}><span>{k + 1}</span>{p.v}</button></h3>
              <div className="paso-texto" id={`paso${k}`} {...(k === paso ? {} : { inert: '' })}>
                <div className="paso-dentro"><p>{p.t}</p>{mandos[k]}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
