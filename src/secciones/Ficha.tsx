import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { OBRAS, carta, type Clave, type Obra } from '../datos'
import { quieto } from '../util'

export type Salida = { x: number; y: number; w: number; h: number }

/** La puerta sale de la fila, se planta delante de su foto y se abre: detrás está el trabajo entero. */
export default function Ficha({ obra: o, de, cambiar, cerrar }: { obra: Obra; de?: Salida; cambiar: (c: Clave) => void; cerrar: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const hoja = useRef<HTMLImageElement>(null)
  const fuera = useRef(false)

  const vuelo = useCallback(() => {
    const h = hoja.current!
    const r = h.getBoundingClientRect()
    const d = de ?? { x: r.x, y: r.y + 40, w: r.width, h: r.height }
    return `translate(${d.x - r.x}px,${d.y - r.y}px) scale(${d.w / r.width},${d.h / r.height})`
  }, [de])

  useLayoutEffect(() => {
    const d = dlg.current!
    if (!d.open) d.showModal()
    d.scrollTop = 0
    document.documentElement.classList.add('con-ficha')
    if (!quieto) {
      const h = hoja.current!
      const desde = vuelo()
      h.animate([{ transform: desde }, { transform: 'none' }], { duration: de ? 620 : 380, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' })
      h.animate(
        [{ transform: 'perspective(1600px) rotateY(0)' }, { transform: 'perspective(1600px) rotateY(-103deg)', offset: 0.72 }, { transform: 'perspective(1600px) rotateY(-96deg)' }],
        { duration: 1050, delay: de ? 560 : 330, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' },
      )
    }
    return () => document.documentElement.classList.remove('con-ficha')
  }, [de, vuelo])

  const irse = useCallback(() => {
    if (fuera.current) return
    fuera.current = true
    const d = dlg.current!
    if (quieto) return cerrar()
    d.classList.add('sale')
    const h = hoja.current!
    h.getAnimations().forEach((a) => a.cancel())
    const a = h.animate(
      [{ transform: 'perspective(1600px) rotateY(-96deg)' }, { transform: 'perspective(1600px) rotateY(0)', offset: 0.55 }, { transform: de ? vuelo() : 'none' }],
      { duration: de ? 520 : 300, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    )
    a.onfinish = cerrar
  }, [cerrar, de, vuelo])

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
        <h2 id="ficha-t">{o.nombre[0]} <i>{o.nombre[1]}</i></h2>
        <p>{o.texto}</p>
        <dl>{o.detalles.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <div className="botones">
          <a className="boton" href={carta(`Me interesa: ${o.nombre.join(' ').toLowerCase()}`)}>Preguntar por algo así</a>
          <button className="boton hueco" onClick={() => cambiar(sig.clave)}>Siguiente: {sig.corto.toLowerCase()}</button>
        </div>
      </div>
    </dialog>
  )
}
