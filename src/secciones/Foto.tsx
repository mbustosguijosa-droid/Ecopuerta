import { useEffect, useRef, type CSSProperties } from 'react'
import { OBRAS, carta, obra, type Clave } from '../datos'
import type { Modelo } from '../pedido/tipos'
import { FILA } from './Escena'
import { ABRIR, HOJA, Boton, BotonIcono, Dialogo, Resumen, cuida } from '../sistema'
import { quieto } from '../util'

/** La foto real de un trabajo, dentro de su cerco. Una hoja se abre y la descubre; se pasa de una a otra sin salir. */
export default function Foto({ clave, abierto, cerrar, configurar, cambiar, origen }: {
  clave: Clave
  abierto: boolean
  cerrar: () => void
  configurar: (m: Modelo) => void
  cambiar: (c: Clave) => void
  /** De dónde sale la foto, si estaba a la vista al pulsar */
  origen: DOMRect | null
}) {
  const o = obra(clave)
  const n = o.nombre.join(' ')
  const tapa = useRef<HTMLElement>(null)
  const hoja = useRef<HTMLDivElement>(null)
  const otras = useRef<HTMLDivElement>(null)
  const cerco = useRef<HTMLDivElement>(null)
  const dedo = useRef<{ x: number; y: number; t: number; id: number; dx: number; lado: boolean } | null>(null)
  /** Con el teclado se pasa de una a otra sin esperar a la hoja */
  const deGolpe = useRef(false)
  const pasa = (d: number) => cambiar(OBRAS[(OBRAS.indexOf(o) + d + OBRAS.length) % OBRAS.length].clave)

  // El cuadro cuelga de la pared: sigue al dedo, cede cada vez menos y al soltarlo vuelve a su sitio
  const suelta = (cambia: boolean) => {
    const g = dedo.current
    dedo.current = null
    const c = cerco.current!
    const antes = c.style.transform
    c.style.transform = ''
    if (!g?.lado) return
    if (!quieto && antes) c.animate([{ transform: antes }, { transform: 'none' }], { duration: HOJA, easing: 'cubic-bezier(.3,1.4,.5,1)' })
    if (cambia && (Math.abs(g.dx) > 50 || (Math.abs(g.dx) > 16 && Math.abs(g.dx) / Math.max(1, performance.now() - g.t) > 0.35))) pasa(g.dx > 0 ? -1 : 1)
  }

  useEffect(() => {
    if (!abierto) return
    const t = tapa.current!
    const rapida = deGolpe.current
    deGolpe.current = false
    hoja.current?.closest('.s-dialogo-hoja')?.scrollTo(0, 0)
    // En el móvil las demás van en fila: que se vea la de ahora
    const f = otras.current!
    const b = f.querySelector<HTMLElement>('[aria-current]')!
    f.scrollLeft = b.offsetLeft - (f.clientWidth - b.clientWidth) / 2
    t.style.visibility = quieto || rapida || origen ? 'hidden' : ''
    if (quieto || rapida) return
    const foto = t.previousElementSibling as HTMLImageElement
    if (origen) {
      // La misma foto que se ha pulsado va de su arco al cerco: mismo centro, misma altura y el mismo recorte
      const r = foto.getBoundingClientRect()
      const k = Math.max(origen.width / r.width, origen.height / r.height)
      const [lx, ly] = [(1 - origen.width / k / r.width) * 50, (1 - origen.height / k / r.height) * 50]
      const v = foto.animate([
        { transform: `translate(${origen.x + origen.width / 2 - r.x - r.width / 2}px,${origen.y + origen.height / 2 - r.y - r.height / 2}px) scale(${k})`, clipPath: `inset(${ly}% ${lx}%)`, zIndex: 2 },
        // Llega por delante del cerco y, ya casi en su sitio, entra detrás de él
        { zIndex: 2, offset: 0.94 }, { zIndex: 0, offset: 0.95 },
        { transform: 'none', clipPath: 'inset(0)', zIndex: 0 },
      ], { duration: HOJA, easing: ABRIR })
      return () => v.cancel()
    }
    // La hoja no se abre hasta que hay foto detrás
    let a: Animation | undefined
    let vale = true
    const abre = () => {
      if (vale) a = t.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: 'rotateY(-104deg)', opacity: 0 }], { duration: 760, delay: 90, easing: ABRIR, fill: 'both' })
    }
    void foto.decode().then(abre, abre)
    return () => { vale = false; a?.cancel() }
  }, [clave, abierto, origen])

  return (
    <Dialogo sala abierto={abierto} cerrar={cerrar} titulo={n} clase="foto">
      <i className="pared" aria-hidden="true" />
      <div
        ref={hoja} className="foto-sitio"
        onPointerDown={(e) => { if (!dedo.current && !e.button) dedo.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, dx: 0, lado: false } }}
        onPointerMove={(e) => {
          const g = dedo.current
          if (g?.id !== e.pointerId) return
          g.dx = e.clientX - g.x
          if (!g.lado) {
            if (Math.abs(g.dx) < 6 || Math.abs(g.dx) < Math.abs(e.clientY - g.y)) return
            g.lado = true
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          const x = (g.dx * 0.75 * 150) / (150 + 0.75 * Math.abs(g.dx))
          if (!quieto) cerco.current!.style.transform = `translateX(${x}px) rotate(${-x * 0.022}deg)`
        }}
        onPointerUp={(e) => dedo.current?.id === e.pointerId && suelta(true)}
        onPointerCancel={(e) => dedo.current?.id === e.pointerId && suelta(false)}
      >
        <div ref={cerco} className="foto-cerco" style={{ '--a': o.w / o.h } as CSSProperties}>
          <img key={clave} className="foto-img" src={o.foto} alt={o.alt} width={o.w} height={o.h} draggable={false} />
          <i ref={tapa} className="foto-tapa" aria-hidden="true" />
        </div>
      </div>
      <div className="foto-lado" onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d) { e.preventDefault(); deGolpe.current = true; pasa(d) }
      }}>
        <div aria-live="polite">
          <h2 key={clave} className="s-titulo">{cuida(n)}</h2>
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
            <button key={x.clave} type="button" aria-label={x.nombre.join(' ')} title={x.nombre.join(' ')} aria-current={x === o || undefined} onClick={(e) => { deGolpe.current = !e.detail && x !== o; cambiar(x.clave) }}>
              <img src={x.foto} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <BotonIcono n="cerrar" nombre="Cerrar" onClick={cerrar} />
    </Dialogo>
  )
}
