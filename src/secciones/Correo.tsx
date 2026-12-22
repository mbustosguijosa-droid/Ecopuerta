import { useEffect, useRef, useState } from 'react'
import { CORREO, FACEBOOK, INSTAGRAM, carta } from '../datos'
import abierta from '../fotos/abierta.webp'
import abierta1 from '../fotos/abierta-1x.webp'
import abiertaMovil from '../fotos/abierta-movil.webp'
import cartel from '../fotos/cartel.webp'
import cartel1 from '../fotos/cartel-1x.webp'
import cartelMovil from '../fotos/cartel-movil.webp'
import { LogoMark } from '../Logo'
import { Boton, Enlace, cuida } from '../sistema'
import { quieto } from '../util'

export default function Correo({ configurar }: { configurar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const fondo = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState(quieto)
  // La última puerta se abre una vez, al llegar: es la misma fachada de la portada, en el mismo sitio
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      setVista(true)
      io.disconnect()
    }, { threshold: 0.35 })
    io.observe(fondo.current!)
    return () => io.disconnect()
  }, [])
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
    <section id="correo" className="correo" data-tono="noche" tabIndex={-1} aria-labelledby="cor-t">
      <div ref={fondo} className="correo-fondo" aria-hidden="true" data-abierta={vista || undefined}>
        <picture><source media="(max-width:599px)" srcSet={abiertaMovil} /><img src={abierta} srcSet={`${abierta1} 1x, ${abierta} 2x`} alt="" loading="lazy" /></picture>
        <picture><source media="(max-width:599px)" srcSet={cartelMovil} /><img className="correo-cerrada" src={cartel} srcSet={`${cartel1} 1x, ${cartel} 2x`} alt="" loading="lazy" /></picture>
      </div>
      <h2 id="cor-t" className="s-titulo">{cuida('La puerta está abierta')}</h2>
      <p className="s-entradilla">Cuéntanos qué necesitas. Si puedes, manda una foto del hueco y unas medidas aproximadas.</p>
      <a id="dir" className="correo-dir" href={carta('Hola, Ecopuerta')}>{CORREO}</a>
      <div className="s-botones">
        <Boton icono="correo" href={carta('Hola, Ecopuerta')}>Escribir un correo</Boton>
        <Boton segundo icono={copiado ? 'visto' : 'copiar'} onClick={copiar}><span aria-live="polite">{copiado ? 'Dirección copiada' : 'Copiar la dirección'}</span></Boton>
      </div>
      <Enlace icono="puerta" onClick={configurar}>O diseña tu puerta y envíanosla</Enlace>
      <footer className="s-menor">
        <span className="correo-marca"><LogoMark className="s-logo" />Ecopuerta Factory, desde 2007</span>
        <Enlace icono="instagram" href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</Enlace>
        <Enlace icono="facebook" href={FACEBOOK} target="_blank" rel="noreferrer">Facebook</Enlace>
      </footer>
    </section>
  )
}
