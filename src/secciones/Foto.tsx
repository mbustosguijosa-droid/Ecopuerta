import { useEffect, useRef, type CSSProperties } from 'react'
import { OBRAS, carta, obra, type Clave } from '../datos'
import type { Modelo } from '../pedido/tipos'
import { FILA } from './Escena'
import { ABRIR, Boton, BotonIcono, Dialogo, Resumen, cuida } from '../sistema'
import { quieto } from '../util'

/** La foto real de un trabajo, dentro de su cerco. Una hoja se abre y la descubre; se pasa de una a otra sin salir. */
export default function Foto({ clave, abierto, cerrar, configurar, cambiar }: {
  clave: Clave
  abierto: boolean
  cerrar: () => void
  configurar: (m: Modelo) => void
  cambiar: (c: Clave) => void
}) {
  const o = obra(clave)
  const n = o.nombre.join(' ')
  const tapa = useRef<HTMLElement>(null)
  const hoja = useRef<HTMLDivElement>(null)
  const otras = useRef<HTMLDivElement>(null)
  const x0 = useRef<number | null>(null)
  const pasa = (d: number) => cambiar(OBRAS[(OBRAS.indexOf(o) + d + OBRAS.length) % OBRAS.length].clave)

  useEffect(() => {
    if (!abierto) return
    const t = tapa.current!
    hoja.current?.closest('.s-dialogo-hoja')?.scrollTo(0, 0)
    // En el móvil las demás van en fila: que se vea la de ahora
    const f = otras.current!
    const b = f.querySelector<HTMLElement>('[aria-current]')!
    f.scrollLeft = b.offsetLeft - (f.clientWidth - b.clientWidth) / 2
    if (quieto) return void (t.style.visibility = 'hidden')
    // La hoja no se abre hasta que hay foto detrás
    let a: Animation | undefined
    let vale = true
    const abre = () => {
      if (vale) a = t.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: 'rotateY(-104deg)', opacity: 0 }], { duration: 760, delay: 90, easing: ABRIR, fill: 'both' })
    }
    void (t.previousElementSibling as HTMLImageElement).decode().then(abre, abre)
    return () => { vale = false; a?.cancel() }
  }, [clave, abierto])

  return (
    <Dialogo sala abierto={abierto} cerrar={cerrar} titulo={n} clase="foto">
      <i className="pared" aria-hidden="true" />
      <div
        ref={hoja} className="foto-sitio"
        onPointerDown={(e) => { x0.current = e.pointerType === 'mouse' ? null : e.clientX }}
        onPointerUp={(e) => {
          const d = x0.current === null ? 0 : e.clientX - x0.current
          x0.current = null
          if (Math.abs(d) > 50) pasa(d > 0 ? -1 : 1)
        }}
        onPointerCancel={() => { x0.current = null }}
      >
        <div className="foto-cerco" style={{ '--a': o.w / o.h } as CSSProperties}>
          <img key={clave} className="foto-img" src={o.foto} alt={o.alt} width={o.w} height={o.h} draggable={false} />
          <i ref={tapa} className="foto-tapa" aria-hidden="true" />
        </div>
      </div>
      <div className="foto-lado" onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d) { e.preventDefault(); pasa(d) }
      }}>
        <div aria-live="polite">
          <h2 className="s-titulo">{cuida(n)}</h2>
          <p className="s-entradilla">{o.texto}</p>
        </div>
        <Resumen filas={o.detalles.map(([a, v]) => ({ n: a, v }))} />
        <div className="s-dialogo-pie">
          {FILA.includes(clave as Modelo)
            ? <Boton onClick={() => configurar(clave as Modelo)}>Hazla a tu medida</Boton>
            : <Boton icono="correo" href={carta(`Me interesa: ${n.toLowerCase()}`)}>Preguntar por algo así</Boton>}
        </div>
        <div ref={otras} className="foto-otras" role="group" aria-label="Otros trabajos">
          {OBRAS.map((x) => (
            <button key={x.clave} type="button" aria-label={x.nombre.join(' ')} title={x.nombre.join(' ')} aria-current={x === o || undefined} onClick={() => cambiar(x.clave)}>
              <img src={x.foto} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <BotonIcono n="cerrar" nombre="Cerrar" onClick={cerrar} />
    </Dialogo>
  )
}
