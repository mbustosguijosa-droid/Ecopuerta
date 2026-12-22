import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Icono, type NombreIcono } from './Iconos'
import type { NombreAcabado } from '../puerta/acabados'
import { fondoAcabado } from './veta'

function Pie({ id, ayuda, error }: { id: string; ayuda?: ReactNode; error?: string }) {
  return (
    <>
      {ayuda && !error && <p className="s-ayuda" id={`${id}a`}>{ayuda}</p>}
      <p className="s-error" id={`${id}e`} role="alert">{error && <><Icono n="aviso" t={18} />{error}</>}</p>
    </>
  )
}

type Texto = { nombre: string; ayuda?: ReactNode; error?: string; opcional?: boolean }
/** Campo de texto. Con `largo` es un área de varias líneas. */
export function Campo({ nombre, ayuda, error, opcional, largo, ...p }: Texto & (
  | ({ largo?: false } & InputHTMLAttributes<HTMLInputElement>)
  | ({ largo: true } & TextareaHTMLAttributes<HTMLTextAreaElement>)
)) {
  const id = useId()
  const a = { id, className: 's-entrada', 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}e` : ayuda ? `${id}a` : undefined }
  return (
    <div className="s-campo" data-error={error ? '' : undefined}>
      <label htmlFor={id}>{nombre}{opcional && <span className="s-suave"> (si quieres)</span>}</label>
      {largo
        ? <textarea rows={4} {...(p as TextareaHTMLAttributes<HTMLTextAreaElement>)} {...a} />
        : <input {...(p as InputHTMLAttributes<HTMLInputElement>)} {...a} />}
      <Pie id={id} ayuda={ayuda} error={error} />
    </div>
  )
}

/** Medida en milímetros: regla para el dedo, número para quien ya la sabe. */
export function Medida({ nombre, valor, min, max, alCambiar, paso = 5, ayuda, desactivado }: {
  nombre: string
  valor: number
  min: number
  max: number
  alCambiar: (mm: number) => void
  /** Salto al arrastrar. Con el teclado y al escribir va de milímetro en milímetro. */
  paso?: number
  ayuda?: ReactNode
  desactivado?: boolean
}) {
  const id = useId()
  const dedo = useRef(false)
  const [borrador, setBorrador] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const cabe = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
  const escrito = borrador === null ? valor : /^\d+$/.test(borrador) ? +borrador : NaN
  const mal = borrador !== null && borrador !== '' && !(escrito >= min && escrito <= max)
  const pon = (n: number) => {
    setAviso('')
    setBorrador(null)
    alCambiar(cabe(n))
  }
  const cierra = () => {
    if (borrador === null) return
    if (Number.isNaN(escrito)) setAviso('')
    else if (mal) {
      alCambiar(cabe(escrito))
      setAviso(`${borrador} mm no entra aquí. Lo hemos dejado en ${cabe(escrito)} mm.`)
    }
    setBorrador(null)
  }
  const largo = max - min
  const rayas = (cada: number, menos?: number) => {
    let d = ''
    for (let x = Math.ceil(min / cada) * cada; x <= max; x += cada) if (!menos || x % menos) d += `M${x - min} 0V1`
    return d
  }
  const cientos = Array.from({ length: Math.floor(max / 100) - Math.ceil(min / 100) + 1 }, (_, k) => (Math.ceil(min / 100) + k) * 100)
  const pc = (x: number) => `${((x - min) / largo) * 100}%`
  return (
    <div className="s-campo s-medida" data-error={mal ? '' : undefined} data-desactivado={desactivado ? '' : undefined}>
      <div className="s-medida-cab">
        <label htmlFor={id}>{nombre}</label>
        <span className="s-medida-num">
          <button type="button" aria-label={`${nombre}: un milímetro menos`} disabled={desactivado || valor <= min} onClick={() => pon(valor - 1)}><Icono n="menos" t={20} /></button>
          <span className="s-medida-caja">
            <input
              id={id} inputMode="numeric" autoComplete="off" disabled={desactivado} maxLength={4}
              value={borrador ?? valor} aria-invalid={mal || undefined} aria-describedby={`${id}p`}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '')
                setBorrador(v)
                setAviso('')
                if (v && +v >= min && +v <= max) alCambiar(+v)
              }}
              onFocus={(e) => e.target.select()}
              onBlur={cierra}
              onKeyDown={(e) => {
                if (e.key === 'Enter') cierra()
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  pon(valor + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))
                }
              }}
            />
            <span aria-hidden="true">mm</span>
          </span>
          <button type="button" aria-label={`${nombre}: un milímetro más`} disabled={desactivado || valor >= max} onClick={() => pon(valor + 1)}><Icono n="mas" t={20} /></button>
        </span>
      </div>
      <div className="s-regla" style={{ ['--v' as string]: (valor - min) / largo }}>
        <svg viewBox={`0 0 ${largo} 1`} preserveAspectRatio="none" aria-hidden="true">
          <path d={rayas(10, 50)} className="s-raya-1" />
          <path d={rayas(50, 100)} className="s-raya-2" />
          <path d={rayas(100)} className="s-raya-3" />
        </svg>
        <span className="s-regla-n" aria-hidden="true">{cientos.map((c) => <i key={c} style={{ left: pc(c) }}>{c}</i>)}</span>
        <input
          type="range" min={min} max={max} step={1} value={valor} disabled={desactivado}
          aria-label={`${nombre} en milímetros`} aria-valuetext={`${valor} milímetros`}
          onPointerDown={() => (dedo.current = true)}
          onPointerUp={() => (dedo.current = false)}
          onPointerCancel={() => (dedo.current = false)}
          onKeyDown={() => (dedo.current = false)}
          onChange={(e) => pon(dedo.current ? Math.round(+e.target.value / paso) * paso : +e.target.value)}
        />
      </div>
      <p className="s-ayuda" id={`${id}p`} role="status">
        {mal ? <span className="s-error"><Icono n="aviso" t={18} />Tiene que estar entre {min} y {max} mm.</span> : aviso || ayuda || `De ${min} a ${max} mm.`}
      </p>
    </div>
  )
}

/** Muestras de acabado: hojas pequeñas; la elegida se entreabre. */
export function MuestrasAcabado({ nombre, lista, valor, alCambiar }: {
  nombre: string
  lista: { id: NombreAcabado; n: string }[]
  valor: NombreAcabado
  alCambiar: (n: NombreAcabado) => void
}) {
  const id = useId()
  return (
    <fieldset className="s-grupo">
      <legend>{nombre}</legend>
      <div className="s-muestras">
        {lista.map((m) => (
          <label key={m.id} className="s-muestra">
            <input type="radio" name={id} checked={valor === m.id} onChange={() => alCambiar(m.id)} />
            <span className="s-hueco"><span className="s-hueco-hoja" style={{ background: fondoAcabado(m.id) }} /></span>
            <span className="s-muestra-n">{m.n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export type Opcion<T extends string> = { id: T; n: string; imagen?: string; icono?: NombreIcono; nota?: string; desactivada?: boolean }
/** Elegir una entre pocas. Con `imagen` enseña una hoja; con `icono`, un dibujo; sin nada, solo la palabra. */
export function Opciones<T extends string>({ nombre, lista, valor, alCambiar }: { nombre: string; lista: Opcion<T>[]; valor: T; alCambiar: (v: T) => void }) {
  const id = useId()
  const clase = lista[0]?.imagen ? 's-con-imagen' : lista[0]?.icono ? 's-con-icono' : 's-con-palabra'
  return (
    <fieldset className="s-grupo">
      <legend>{nombre}</legend>
      <div className={`s-opciones ${clase}`}>
        {lista.map((o) => (
          <label key={o.id} className="s-opcion">
            <input type="radio" name={id} checked={valor === o.id} disabled={o.desactivada} onChange={() => alCambiar(o.id)} />
            {o.imagen && <span className="s-hueco"><img className="s-hueco-hoja" src={o.imagen} alt="" /></span>}
            {o.icono && <Icono n={o.icono} t={30} />}
            <span className="s-opcion-n">{o.n}{o.nota && <small>{o.nota}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Sí o no: un cerrojo que se corre. */
export function Cerrojo({ nombre, valor, alCambiar, ayuda }: { nombre: string; valor: boolean; alCambiar: (v: boolean) => void; ayuda?: string }) {
  return (
    <label className="s-cerrojo">
      <span><b>{nombre}</b>{ayuda && <small>{ayuda}</small>}</span>
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => alCambiar(e.target.checked)} />
      <span className="s-cerrojo-caja" aria-hidden="true"><i /></span>
    </label>
  )
}
