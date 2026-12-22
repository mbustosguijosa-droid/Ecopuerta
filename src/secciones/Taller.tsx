import { useEffect, useRef, useState } from 'react'
import { quieto } from '../util'
import { Boton, cuida } from '../sistema'
import banco from '../fotos/taller-banco.mp4'
import bancoFoto from '../fotos/taller-banco.webp'
import maquina from '../fotos/taller-maquina.mp4'
import maquinaFoto from '../fotos/taller-maquina.webp'
import muestras from '../fotos/taller-muestras.webp'

const VENTANAS = [
  { n: 'El banco', t: 'Una hoja blanca sobre los caballetes, en mitad del taller.', foto: bancoFoto, video: banco },
  { n: 'La máquina', t: 'Una de las máquinas del taller, con su mesa de rodillos.', foto: maquinaFoto, video: maquina },
  { n: 'Las muestras', t: 'Maderas y tonos, para verlos y tocarlos antes de elegir.', foto: muestras },
]

/** El taller de verdad, detrás de tres puertas que se abren al llegar. */
export default function Taller() {
  const lista = useRef<HTMLUListElement>(null)
  const [abiertas, setAbiertas] = useState([quieto, quieto, quieto])
  const [marcha, setMarcha] = useState(!quieto)
  const [cerca, setCerca] = useState(false)
  useEffect(() => {
    const u = lista.current!
    const tiempos: number[] = []
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue
        const k = [...u.children].indexOf(e.target)
        io.unobserve(e.target)
        tiempos.push(window.setTimeout(() => setAbiertas((a) => a.map((x, i) => x || i === k)), innerWidth > 767 ? k * 160 : 0))
      }
    }, { threshold: 0.4 })
    for (const li of u.children) io.observe(li)
    const io2 = new IntersectionObserver(([e]) => setCerca(e.isIntersecting), { rootMargin: '20% 0px' })
    io2.observe(u)
    return () => {
      io.disconnect()
      io2.disconnect()
      tiempos.forEach(clearTimeout)
    }
  }, [])
  // Los vídeos solo corren cuando se ven: con la sección delante y su puerta abierta
  useEffect(() => {
    ;[...lista.current!.children].forEach((li, k) => {
      const v = li.querySelector('video')
      if (!v) return
      if (marcha && cerca && abiertas[k]) v.play().catch(() => {})
      else v.pause()
    })
  }, [marcha, cerca, abiertas])
  return (
    <section id="taller" className="taller" data-tono="noche" tabIndex={-1} aria-labelledby="fam-t">
      <div className="taller-cab">
        <h2 id="fam-t" className="s-titulo">{cuida('Una familia y un oficio')}</h2>
        <div>
          <p className="s-entradilla">Llevamos más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory.</p>
          <p className="s-texto s-suave">Seguimos siendo un taller pequeño. Quien te aconseja es quien mide, quien fabrica y quien monta, y el trato es de persona a persona.</p>
        </div>
      </div>
      <ul ref={lista} className="vanos">
        {VENTANAS.map((v, k) => (
          <li key={v.n} data-abierta={abiertas[k] || undefined}>
            <div className="nicho"><div className="arco">
              {v.video
                ? <video src={v.video} poster={v.foto} muted loop playsInline preload="none" aria-label={v.t} />
                : <img src={v.foto} alt={v.t} loading="lazy" />}
              <i className="arco-hoja" aria-hidden="true" />
              <button type="button" className="arco-abrir" aria-label={`${abiertas[k] ? 'Cerrar' : 'Abrir'} la puerta: ${v.n}`} onClick={() => setAbiertas((a) => a.map((x, i) => (i === k ? !x : x)))} />
            </div></div>
            <h3 className="s-pieza">{v.n}</h3>
            <p className="s-menor s-suave">{v.t}</p>
          </li>
        ))}
      </ul>
      <Boton segundo corto icono={marcha ? 'pausa' : 'ir'} onClick={() => setMarcha(!marcha)}>{marcha ? 'Parar los vídeos' : 'Poner los vídeos'}</Boton>
    </section>
  )
}
