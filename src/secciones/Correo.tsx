import { useState } from 'react'
import { CORREO, FACEBOOK, INSTAGRAM, carta } from '../datos'
import abierta from '../fotos/abierta.webp'
import abiertaMovil from '../fotos/abierta-movil.webp'
import { LogoMark } from '../Logo'
import { Boton, Enlace, cuida } from '../sistema'

export default function Correo({ configurar }: { configurar: () => void }) {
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
    <section id="correo" className="correo" data-tono="noche" tabIndex={-1} aria-labelledby="cor-t">
      <picture className="correo-fondo" aria-hidden="true"><source media="(max-width:899px)" srcSet={abiertaMovil} /><img src={abierta} alt="" loading="lazy" /></picture>
      <h2 id="cor-t" className="s-titulo">{cuida('La puerta está abierta')}</h2>
      <p className="s-entradilla">Cuéntanos qué necesitas. Si puedes, manda una foto del hueco y unas medidas aproximadas.</p>
      <a id="dir" className="correo-dir" href={carta('Hola, Ecopuerta')}>{CORREO}</a>
      <div className="s-botones">
        <Boton icono="correo" href={carta('Hola, Ecopuerta')}>Escribir un correo</Boton>
        <Boton segundo icono={copiado ? 'visto' : 'copiar'} onClick={copiar}><span aria-live="polite">{copiado ? 'Dirección copiada' : 'Copiar la dirección'}</span></Boton>
      </div>
      <p className="s-texto"><Enlace icono="puerta" onClick={configurar}>O diseña tu puerta y envíanosla</Enlace></p>
      <footer className="s-menor">
        <span className="correo-marca"><LogoMark className="s-logo" />Ecopuerta Factory, desde 2007</span>
        <Enlace icono="instagram" href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</Enlace>
        <Enlace icono="facebook" href={FACEBOOK} target="_blank" rel="noreferrer">Facebook</Enlace>
      </footer>
    </section>
  )
}
