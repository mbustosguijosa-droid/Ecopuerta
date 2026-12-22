import { useEffect, useRef, useState } from 'react'
import Boton from '../Boton'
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
    <section ref={ref} id="correo" className="correo" tabIndex={-1} aria-labelledby="cor-t">
      <h2 id="cor-t">La puerta está abierta</h2>
      <p>Cuéntanos qué tienes en la cabeza. Si puedes, manda una foto del hueco y las medidas aproximadas.</p>
      <a id="dir" className="direccion" href={carta('Hola, Ecopuerta')}>{CORREO}</a>
      <div className="botones">
        <Boton href={carta('Hola, Ecopuerta')}>Escribir un correo</Boton>
        <Boton hueco onClick={copiar}><span aria-live="polite">{copiado ? 'Copiado' : 'Copiar la dirección'}</span></Boton>
      </div>
      <footer>
        <span>Ecopuerta Factory, desde 2007</span>
        <a href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</a>
        <a href={FACEBOOK} target="_blank" rel="noreferrer">Facebook</a>
      </footer>
    </section>
  )
}
