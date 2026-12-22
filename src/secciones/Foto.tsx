import { useEffect, useRef, type CSSProperties } from 'react'
import { OBRAS, carta, obra, type Clave } from '../datos'
import type { Modelo } from '../pedido/tipos'
import { FILA } from './Escena'
import { ABRIR, HOJA, Boton, BotonIcono, Dialogo, Resumen, cuida } from '../sistema'
import { quieto } from '../util'

/** Lo que tarda la foto en volver a su arco */
const VUELTA = 320
/** El cuadro, al soltarlo, vuelve a su sitio colgando de la pared */
const CUELGA = { duration: HOJA, easing: 'cubic-bezier(.3,1.4,.5,1)' }
type Gesto = { id: number; x: number; y: number; /** Dónde empezó a contar como arrastre */ desde: number; ultimo: number; v: number; t: number; lado: boolean }

/** La foto real de un trabajo, dentro de su cerco. Una hoja se abre y la descubre; se pasa de una a otra sin salir. */
export default function Foto({ clave, abierto, cerrar, configurar, cambiar, origen }: {
  clave: Clave
  abierto: boolean
  cerrar: () => void
  configurar: (m: Modelo) => void
  cambiar: (c: Clave) => void
  /** El arco donde estaba la foto al pulsarla: de ahí sale y ahí vuelve */
  origen: { clave: Clave; arco: Element } | null
}) {
  const o = obra(clave)
  const n = o.nombre.join(' ')
  const tapa = useRef<HTMLElement>(null)
  const sitio = useRef<HTMLDivElement>(null)
  const otras = useRef<HTMLDivElement>(null)
  const cerco = useRef<HTMLDivElement>(null)
  const lado = useRef<HTMLDivElement>(null)
  const dedo = useRef<Gesto | null>(null)
  const estaba = useRef(false)
  const vuelo = useRef<{ foto: HTMLElement; arco: Element } | null>(null)
  const casa = origen?.clave === clave && !quieto ? origen.arco : null

  /** Al cambiar, el cuadro de antes se va fundiendo sobre la hoja cerrada del siguiente: sin corte aunque cambie de tamaño */
  const despide = () => {
    const c = cerco.current!
    const v = vuelo.current
    let f = v?.foto
    if (v) {
      vuelo.current = null
      limpia(v.arco)
    } else {
      f = c.cloneNode(true) as HTMLElement
      f.className = 'foto-cerco foto-antes'
      const { transform } = getComputedStyle(c)
      const h = getComputedStyle(tapa.current!)
      Object.assign((f.lastElementChild as HTMLElement).style, { transform: h.transform, opacity: h.opacity, visibility: h.visibility })
      Object.assign(f.style, { left: `${c.offsetLeft}px`, top: `${c.offsetTop}px`, width: `${c.offsetWidth}px`, height: `${c.offsetHeight}px`, transform: '' })
      c.after(f)
      if (transform !== 'none') f.animate([{ transform }, { transform: 'none' }], CUELGA)
    }
    const va = f!
    va.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => va.remove()
  }
  /** `golpe`: con el teclado se pasa de una a otra sin esperar a nada */
  const cambia = (c: Clave, golpe = false) => {
    if (c === clave) return
    if (!golpe && !quieto) despide()
    lado.current!.toggleAttribute('data-golpe', golpe)
    cambiar(c)
  }
  const pasa = (d: number, golpe?: boolean) => cambia(OBRAS[(OBRAS.indexOf(o) + d + OBRAS.length) % OBRAS.length].clave, golpe)

  const limpia = (arco: Element) => {
    arco.removeAttribute('data-vacio')
    cerco.current?.removeAttribute('data-vuela')
  }
  const aterriza = () => {
    const v = vuelo.current
    if (!v) return
    vuelo.current = null
    v.foto.remove()
    limpia(v.arco)
  }
  /** La misma foto va de su arco al cerco, o vuelve, por encima de todo. El cerco se forma a su alrededor durante el viaje */
  const vuela = (arco: Element, ida: boolean) => {
    const c = cerco.current!
    const r = c.getBoundingClientRect()
    const a = arco.getBoundingClientRect()
    const k = Math.max(a.width / r.width, a.height / r.height)
    const curva = a.width / 2 / k
    const enArco = {
      transform: `translate(${a.x + a.width / 2 - r.x - r.width / 2}px,${a.y + a.height / 2 - r.y - r.height / 2}px) scale(${k})`,
      clipPath: `inset(${(r.height - a.height / k) / 2}px ${(r.width - a.width / k) / 2}px round ${curva}px ${curva}px 0px 0px)`,
    }
    const enCerco = { transform: 'none', clipPath: 'inset(0px 0px round 0px 0px 0px 0px)' }
    // Si se cierra a medio camino, vuelve desde donde esté
    let foto = vuelo.current?.foto
    let de = ida ? { ...enArco, marco: 0 } : { ...enCerco, marco: 1 }
    if (foto) {
      const img = foto.firstElementChild!
      de = { transform: getComputedStyle(foto).transform, clipPath: getComputedStyle(img).clipPath, marco: +getComputedStyle(foto, '::after').opacity }
      for (const m of foto.getAnimations({ subtree: true })) m.cancel()
    } else {
      foto = c.cloneNode() as HTMLElement
      foto.className = 'foto-cerco foto-vuelo'
      foto.append(c.firstElementChild!.cloneNode())
      Object.assign(foto.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` })
      foto.style.setProperty('--cerco', getComputedStyle(c).marginLeft)
      c.closest('dialog')!.append(foto)
    }
    vuelo.current = { foto, arco }
    arco.setAttribute('data-vacio', '')
    c.setAttribute('data-vuela', '')
    const a2 = ida ? enCerco : enArco
    const t = { duration: ida ? HOJA : VUELTA, easing: ABRIR, fill: 'both' as const }
    foto.firstElementChild!.animate([{ clipPath: de.clipPath }, { clipPath: a2.clipPath }], t)
    foto.animate([{ opacity: de.marco }, { opacity: ida ? 1 : 0 }], { duration: ida ? 260 : 120, delay: ida ? 110 : 0, fill: 'both', pseudoElement: '::after' })
    foto.animate([{ transform: de.transform }, { transform: a2.transform }], t).onfinish = () => { if (vuelo.current?.foto === foto) aterriza() }
  }

  // El cuadro cuelga de la pared: sigue al dedo, cede cada vez menos y al soltarlo vuelve a su sitio
  const suelta = (x: number | null) => {
    const g = dedo.current
    dedo.current = null
    if (!g?.lado) return
    const c = cerco.current!
    const antes = c.style.transform
    c.style.transform = ''
    if (!quieto && antes) c.animate([{ transform: antes }, { transform: 'none' }], CUELGA)
    if (x === null) return
    // Cuenta lo recorrido y el impulso con el que se suelta: vale un gesto corto y rápido, y se puede volver atrás
    const d = x - g.desde
    const llega = d + (performance.now() - g.t > 80 ? 0 : g.v) * 150
    if (Math.abs(llega) > 56 && llega * d > 0) pasa(d > 0 ? -1 : 1)
  }

  useEffect(() => {
    const c = cerco.current!
    const l = lado.current!
    const t = tapa.current!
    const llega = abierto && !estaba.current
    estaba.current = abierto
    dedo.current = null
    if (!abierto) {
      c.style.transform = ''
      // Vuelve a su arco si sigue ahí y a la vista, sin meterse bajo la cabecera
      const r = casa?.isConnected ? casa.getBoundingClientRect() : null
      if (r?.width && r.top < innerHeight && r.top > (document.querySelector<HTMLElement>('.s-cabecera')?.offsetHeight ?? 0)) vuela(casa!, false)
      else aterriza()
      return
    }
    aterriza()
    if (llega) {
      l.removeAttribute('data-golpe')
      c.closest('.s-dialogo-hoja')!.scrollTo(0, 0)
    }
    // En el móvil las demás van en fila: que se vea la de ahora
    const f = otras.current!
    const b = f.querySelector<HTMLElement>('[aria-current]')!
    f.scrollLeft = b.offsetLeft - (f.clientWidth - b.clientWidth) / 2
    // Con las flechas, el foco va con la foto elegida
    if (!llega && l.hasAttribute('data-golpe') && f.contains(document.activeElement)) b.focus({ preventScroll: true })
    const viene = llega && casa
    const seVe = quieto || viene || l.hasAttribute('data-golpe')
    l.toggleAttribute('data-espera', !!viene)
    t.style.visibility = seVe ? 'hidden' : ''
    if (viene) vuela(viene, true)
    if (seVe) return
    // La hoja no se abre hasta que hay foto detrás
    let a: Animation | undefined
    let vale = true
    const abre = () => {
      if (vale) a = t.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: 'rotateY(-104deg)', opacity: 0 }], { duration: 760, delay: 90, easing: ABRIR, fill: 'both' })
    }
    void (t.previousElementSibling as HTMLImageElement).decode().then(abre, abre)
    return () => { vale = false; a?.cancel() }
    // El viaje solo depende de abrir, cerrar o cambiar de foto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, abierto])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { aterriza(); estaba.current = false }, [])

  // Con la pantalla ampliada, el dedo la recorre: el cuadro se queda quieto
  useEffect(() => {
    const v = visualViewport
    if (!abierto || !v) return
    const mira = () => sitio.current?.toggleAttribute('data-ampliada', v.scale > 1.05)
    mira()
    v.addEventListener('resize', mira)
    return () => v.removeEventListener('resize', mira)
  }, [abierto])

  return (
    <Dialogo sala abierto={abierto} cerrar={cerrar} titulo={n} clase="foto" salida={casa ? VUELTA : undefined}>
      <i className="pared" aria-hidden="true" />
      <div
        ref={sitio} className="foto-sitio"
        onPointerDown={(e) => {
          if (dedo.current || vuelo.current || e.button || e.currentTarget.hasAttribute('data-ampliada')) return
          dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY, desde: 0, ultimo: 0, v: 0, t: 0, lado: false }
        }}
        onPointerMove={(e) => {
          const g = dedo.current
          if (g?.id !== e.pointerId) return
          // Se soltó fuera y no nos enteramos
          if (!(e.buttons & 1)) return suelta(null)
          const c = cerco.current!
          const t = performance.now()
          if (!g.lado) {
            const d = Math.abs(e.clientX - g.x)
            if (d < 6 || d < Math.abs(e.clientY - g.y)) return
            // Si aún estaba volviendo, se coge donde esté
            const x = new DOMMatrix(getComputedStyle(c).transform).m41
            for (const a of c.getAnimations()) a.cancel()
            Object.assign(g, { lado: true, desde: g.x, x: e.clientX - (150 * x) / (0.75 * (150 - Math.min(140, Math.abs(x)))), v: (e.clientX - g.x) / 16, t, ultimo: e.clientX })
            e.currentTarget.setPointerCapture(e.pointerId)
          } else {
            g.v = g.v * 0.4 + ((e.clientX - g.ultimo) / Math.max(1, t - g.t)) * 0.6
            g.ultimo = e.clientX
            g.t = t
          }
          const d = e.clientX - g.x
          const x = (d * 0.75 * 150) / (150 + 0.75 * Math.abs(d))
          if (!quieto) c.style.transform = `translateX(${x}px) rotate(${-x * 0.022}deg)`
        }}
        onPointerUp={(e) => dedo.current?.id === e.pointerId && suelta(e.clientX)}
        onPointerCancel={(e) => dedo.current?.id === e.pointerId && suelta(null)}
      >
        <div ref={cerco} className="foto-cerco" style={{ '--a': o.w / o.h } as CSSProperties}>
          <img key={clave} className="foto-img" src={o.foto} alt={o.alt} width={o.w} height={o.h} draggable={false} />
          <i ref={tapa} className="foto-tapa" aria-hidden="true" />
        </div>
      </div>
      <div ref={lado} className="foto-lado" onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d) { e.preventDefault(); pasa(d, true) }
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
            <button key={x.clave} type="button" aria-label={x.nombre.join(' ')} title={x.nombre.join(' ')} aria-current={x === o || undefined} onClick={(e) => cambia(x.clave, !e.detail)}>
              <img src={x.foto} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      <BotonIcono n="cerrar" nombre="Cerrar" onClick={cerrar} />
    </Dialogo>
  )
}
