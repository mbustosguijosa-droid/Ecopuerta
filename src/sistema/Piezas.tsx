import { useEffect, useRef, type ReactNode } from 'react'
import { Boton, BotonIcono } from './Boton'
import { Icono } from './Iconos'
import { ABRIR, CERRAR, HOJA } from './movimiento'

/** Pasos del configurador: una puerta por paso. Hecha, abierta; la de ahora, entreabierta; las demás, cerradas. */
export function Pasos({ lista, ahora, hasta = ahora, ir }: { lista: string[]; ahora: number; /** Último paso al que se puede saltar */ hasta?: number; ir: (k: number) => void }) {
  return (
    <nav className="s-pasos" aria-label="Pasos">
      <ol>
        {lista.map((n, k) => (
          <li key={n}>
            <button type="button" disabled={k > Math.max(hasta, ahora)} aria-current={k === ahora ? 'step' : undefined} data-hecho={k < ahora || undefined} onClick={() => ir(k)}>
              <span className="s-paso-puerta" aria-hidden="true"><i /></span>
              <span>{n}{k < ahora && <span className="s-oculto"> (hecho)</span>}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function Etiqueta({ children, viva }: { children: ReactNode; viva?: boolean }) {
  return <span className={`s-etiqueta${viva ? ' s-viva' : ''}`}>{children}</span>
}

/** `clase`: nota (por defecto), bien o error */
export function Aviso({ children, titulo, clase = 'nota' }: { children: ReactNode; titulo?: string; clase?: 'nota' | 'bien' | 'error' }) {
  return (
    <div className="s-aviso" data-clase={clase} role={clase === 'error' ? 'alert' : 'status'}>
      <Icono n={clase === 'bien' ? 'visto' : 'aviso'} />
      <div>{titulo && <b>{titulo}</b>}<p>{children}</p></div>
    </div>
  )
}

/** Resumen de una puerta. `cambiar` añade un lápiz que lleva al paso donde se decide. */
export function Resumen({ filas, cambiar }: { filas: { n: string; v: ReactNode; paso?: number }[]; cambiar?: (paso: number) => void }) {
  return (
    <dl className="s-resumen">
      {filas.map((f) => (
        <div key={f.n}>
          <dt>{f.n}</dt>
          <dd>{f.v}</dd>
          {cambiar && f.paso !== undefined && <BotonIcono n="editar" nombre={`Cambiar ${f.n.toLowerCase()}`} onClick={() => cambiar(f.paso!)} />}
        </div>
      ))}
    </dl>
  )
}

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Diálogo que gira sobre su canto izquierdo, como una hoja. Se cierra con Escape, fuera o con el botón.
 * Con `sala` es una habitación a pantalla completa, sin cabecera ni pie: lo de dentro lo pone todo, también el botón de cerrar.
 */
export function Dialogo({ abierto, cerrar, titulo, children, acciones, sala, salida = 200, clase = '' }: {
  abierto: boolean
  cerrar: () => void
  titulo: string
  children: ReactNode
  acciones?: ReactNode
  sala?: boolean
  /** Con `sala`: lo que tarda en cerrarse del todo, si algo tiene que terminar por encima */
  salida?: number
  clase?: string
}) {
  const d = useRef<HTMLDialogElement>(null)
  const hoja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const e = d.current!
    const h = hoja.current!
    if (abierto) {
      if (!e.open) e.showModal()
      e.dataset.ver = ''
      document.documentElement.classList.add('s-quieta')
      if (!quieto()) h.animate(sala ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'rotateY(-62deg)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: sala ? 240 : HOJA, easing: ABRIR })
      return () => document.documentElement.classList.remove('s-quieta')
    }
    if (!e.open) return
    delete e.dataset.ver
    if (quieto()) return e.close()
    const a = h.animate(sala ? [{ opacity: getComputedStyle(h).opacity }, { opacity: 0, offset: 200 / salida }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'rotateY(-50deg)', opacity: 0 }], { duration: sala ? salida : HOJA * 0.6, easing: sala ? 'linear' : CERRAR, fill: 'forwards' })
    a.onfinish = () => {
      e.close()
      a.cancel()
    }
    return () => a.cancel()
    // `salida` se lee al cerrar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, sala])
  return (
    <dialog
      ref={d} className={`s-dialogo ${clase}`} aria-label={titulo}
      onCancel={(e) => { e.preventDefault(); cerrar() }}
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div ref={hoja} className="s-dialogo-hoja" data-tono={sala ? 'noche' : 'claro'}>
        {sala ? children : <><div className="s-dialogo-cab"><h2 className="s-pieza">{titulo}</h2><BotonIcono n="cerrar" nombre="Cerrar" onClick={cerrar} /></div>
        <div className="s-dialogo-cuerpo">{children}</div>
        <div className="s-dialogo-pie">{acciones ?? <Boton onClick={cerrar}>Entendido</Boton>}</div></>}
      </div>
    </dialog>
  )
}
