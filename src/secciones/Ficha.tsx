import Boton from '../Boton'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { OBRAS, carta, type Clave, type Obra } from '../datos'
import { quieto } from '../util'

/** La hoja se abre y detrás está la foto del trabajo entero. */
export default function Ficha({ obra: o, cambiar, cerrar }: { obra: Obra; cambiar: (c: Clave) => void; cerrar: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const hoja = useRef<HTMLImageElement>(null)
  const fuera = useRef(false)

  useLayoutEffect(() => {
    const d = dlg.current!
    if (!d.open) d.showModal()
    d.scrollTop = 0
    document.documentElement.classList.add('con-ficha')
    if (!quieto) {
      const h = hoja.current!
      h.animate(
        [{ transform: 'perspective(1600px) rotateY(0)' }, { transform: 'perspective(1600px) rotateY(-103deg)', offset: 0.72 }, { transform: 'perspective(1600px) rotateY(-96deg)' }],
        { duration: 1050, delay: 260, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' },
      )
    }
    return () => document.documentElement.classList.remove('con-ficha')
  }, [])

  const irse = useCallback(() => {
    if (fuera.current) return
    fuera.current = true
    const d = dlg.current!
    if (quieto) return cerrar()
    d.classList.add('sale')
    const h = hoja.current!
    h.getAnimations().forEach((a) => a.cancel())
    const a = h.animate(
      [{ transform: 'perspective(1600px) rotateY(-96deg)' }, { transform: 'perspective(1600px) rotateY(0)', offset: 1 }],
      { duration: 300, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    )
    a.onfinish = cerrar
  }, [cerrar])

  useEffect(() => {
    const d = dlg.current!
    const c = (e: Event) => {
      e.preventDefault()
      irse()
    }
    d.addEventListener('cancel', c)
    return () => d.removeEventListener('cancel', c)
  }, [irse])

  const n = OBRAS.indexOf(o)
  const sig = OBRAS[(n + 1) % OBRAS.length]
  return (
    <dialog ref={dlg} className="ficha" aria-labelledby="ficha-t" onClick={(e) => e.target === e.currentTarget && irse()}>
      <button className="cerrar" onClick={irse}>Cerrar</button>
      <div className="ficha-foto" style={{ aspectRatio: `${o.w}/${o.h}`, ['--r' as string]: o.w / o.h }}>
        <img src={o.foto} alt={o.alt} width={o.w} height={o.h} />
        <img ref={hoja} className="ficha-hoja" src={o.hoja} alt="" />
      </div>
      <div className="ficha-texto">
        <h2 id="ficha-t">{o.nombre.join(' ')}</h2>
        <p>{o.texto}</p>
        <dl>{o.detalles.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <div className="botones">
          <Boton href={carta(`Me interesa: ${o.nombre.join(' ').toLowerCase()}`)}>Preguntar por algo así</Boton>
          <Boton hueco onClick={() => cambiar(sig.clave)}>Siguiente: {sig.corto.toLowerCase()}</Boton>
        </div>
      </div>
    </dialog>
  )
}
