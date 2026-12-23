import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { quieto } from '../util'
import { BotonIcono, cuida } from '../sistema'
import banco from '../fotos/taller-banco.mp4'
import bancoFoto from '../fotos/taller-banco.webp'
import maquina from '../fotos/taller-maquina.mp4'
import maquinaFoto from '../fotos/taller-maquina.webp'
import muestras from '../fotos/taller-muestras.webp'

/** Para cambiar una foto o un vídeo basta con cambiarlo aquí. Mejor de pie, y cuanto más grandes, más nítidos */
const HOJAS = [
  { n: 'El banco', t: 'Una hoja blanca sobre los caballetes, en mitad del taller.', foto: bancoFoto, video: banco },
  { n: 'La máquina', t: 'Una de las máquinas del taller, con su mesa de rodillos.', foto: maquinaFoto, video: maquina },
  { n: 'Las muestras', t: 'Maderas y tonos, para verlos y tocarlos antes de elegir.', foto: muestras },
]

/** El taller de verdad, en un armario de correderas: la hoja que se toca se descubre entera y las otras se apartan. */
export default function Taller() {
  const mueble = useRef<HTMLUListElement>(null)
  const [cual, setCual] = useState(quieto ? 0 : HOJAS.length - 1)
  const [marcha, setMarcha] = useState(!quieto)
  const [cerca, setCerca] = useState(false)
  const tocado = useRef(false)
  const gesto = useRef<{ x: number; y: number } | null>(null)
  const corrida = useRef(false) // el clic que llega al soltar un arrastre no cuenta
  const elige = (k: number) => {
    tocado.current = true
    setCual(Math.min(HOJAS.length - 1, Math.max(0, k)))
  }
  useEffect(() => {
    // La primera vez se corren solas hasta el banco: así se entiende que se mueven
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      if (!tocado.current) setCual(0)
    }, { threshold: 0.45 })
    io.observe(mueble.current!)
    const io2 = new IntersectionObserver(([e]) => setCerca(e.isIntersecting))
    io2.observe(mueble.current!)
    return () => {
      io.disconnect()
      io2.disconnect()
    }
  }, [])
  // Solo corre el vídeo que se ve entero
  useEffect(() => {
    ;[...mueble.current!.children].forEach((li, k) => {
      const v = li.querySelector('video')
      if (marcha && cerca && k === cual) v?.play().catch(() => {})
      else v?.pause()
    })
  }, [marcha, cerca, cual])
  const suelta = (e: PointerEvent) => {
    const g = gesto.current
    gesto.current = null
    if (!g) return
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y]
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    corrida.current = true
    elige(cual - Math.sign(dx))
  }
  return (
    <section id="taller" className="taller" data-tono="salvia" tabIndex={-1} aria-labelledby="fam-t">
      <i className="pared" aria-hidden="true" />
      <div className="taller-texto">
        <h2 id="fam-t" className="s-titulo">{cuida('Una familia y un oficio')}</h2>
        <p className="s-entradilla">Llevamos más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory.</p>
        <p className="s-texto">Seguimos siendo un taller pequeño. Quien te aconseja es quien mide, quien fabrica y quien monta, y el trato es de persona a persona.</p>
      </div>
      <div className="correderas">
        <ul
          ref={mueble}
          onPointerDown={(e) => {
            corrida.current = false
            gesto.current = { x: e.clientX, y: e.clientY }
          }}
          onPointerUp={suelta} onPointerCancel={() => { gesto.current = null }}
          onClickCapture={(e) => {
            if (corrida.current) e.stopPropagation()
            corrida.current = false
          }}
        >
          {HOJAS.map((h, k) => (
            <li key={h.n} className="corredera" data-abierta={k === cual || undefined} style={{ '--i': k, '--t': +(k > cual) } as CSSProperties}>
              <div className="corredera-vista">
                {h.video
                  ? <video src={h.video} poster={h.foto} muted loop playsInline preload="none" aria-label={h.t} />
                  : <img src={h.foto} alt={h.t} loading="lazy" draggable={false} />}
              </div>
              <button type="button" className="corredera-abrir" aria-expanded={k === cual} aria-label={`Ver ${h.n.toLowerCase()}`} onClick={() => elige(k)}><i aria-hidden="true" /></button>
              <div className="corredera-pie">
                <h3 className="s-pieza">{h.n}</h3>
                <p className="s-texto">{h.t}</p>
              </div>
              {h.video && <BotonIcono n={marcha ? 'pausa' : 'poner'} nombre={marcha ? 'Parar el vídeo' : 'Poner el vídeo'} disabled={k !== cual} onClick={() => setMarcha(!marcha)} />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
