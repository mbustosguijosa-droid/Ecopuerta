import { useState } from 'react'
import { HACEMOS, carta, obra, type Clave } from '../datos'
import { Boton, Enlace, cuida } from '../sistema'
import { inerte } from '../util'
import pvc from '../fotos/det-pvc.webp'
import aluminio from '../fotos/det-aluminio.webp'
import herrajes from '../fotos/det-herrajes.webp'
import barnizado from '../fotos/det-barnizado.webp'
import montaje from '../fotos/det-montaje.webp'

const EN_3D: Record<string, string> = { 'carpintería de PVC': pvc, 'carpintería de aluminio': aluminio, herrajes, barnizado, montaje }
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Lo que hace la casa. Cada oficio se asoma por el mismo arco que las puertas de la galería. */
export default function Hacemos({ verFoto }: { verFoto: (c: Clave) => void }) {
  const [k, setK] = useState(0)
  const foto = (n: number) => {
    const h = HACEMOS[n]
    return h.ver ? { src: obra(h.ver).foto, alt: obra(h.ver).alt } : { src: EN_3D[h.nombre], alt: '' }
  }
  return (
    <section id="hacemos" className="hacemos" data-tono="claro" tabIndex={-1} aria-labelledby="hac-t">
      <div className="hacemos-cab">
        <h2 id="hac-t" className="s-titulo">{cuida('Lo que sale del taller')}</h2>
        <p className="s-entradilla">Trabajamos la madera, el PVC y el aluminio. Lo hacemos, lo barnizamos y lo montamos nosotros.</p>
      </div>
      <ul className="oficios">
        {HACEMOS.map((h, n) => (
          <li key={h.nombre} data-abierto={n === k || undefined}>
            <button type="button" className="s-pieza" aria-expanded={n === k} aria-controls={`of-${n}`} onClick={() => setK(n)} onPointerEnter={(e) => e.pointerType === 'mouse' && setK(n)}>
              <i aria-hidden="true" />{mayus(h.nombre)}
            </button>
            <div id={`of-${n}`} className="oficio" {...inerte(n !== k)}>
              <div>
                <p className="s-texto">{h.texto}</p>
                {h.ver
                  ? <Enlace icono="foto" onClick={() => verFoto(h.ver!)}>Ver un trabajo nuestro</Enlace>
                  : <Enlace icono="correo" href={carta(`Pregunta sobre ${h.nombre}`)}>Preguntar por esto</Enlace>}
                <img className="oficio-foto" {...foto(n)} loading="lazy" />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="arco-lado">
        <div className="arco">
          {HACEMOS.map((h, n) => <img key={h.nombre} src={foto(n).src} alt="" loading="lazy" data-ver={n === k || undefined} />)}
        </div>
        <p className="s-menor s-suave">{HACEMOS[k].ver ? 'Un trabajo nuestro.' : 'Imagen hecha en 3D. Pondremos una foto nuestra en cuanto la tengamos.'}</p>
      </div>
      <div className="hacemos-pie"><Boton segundo icono="correo" href={carta('Tengo una idea para mi casa')}>Contarnos otra idea</Boton></div>
    </section>
  )
}
