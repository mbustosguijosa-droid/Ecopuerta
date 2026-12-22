import { useEffect, useRef, useState, type ButtonHTMLAttributes, type AnchorHTMLAttributes, type ReactNode } from 'react'
import { Icono, IconoVivo, Rotulo, type NombreIcono } from './Iconos'

type Comun = {
  children: ReactNode
  /** Segundo en importancia. Solo un botón principal por pantalla. */
  segundo?: boolean
  /** Para barras y fichas: 44 px en vez de 54 */
  corto?: boolean
  /** Sin icono lleva la manilla. Con icono, este la sustituye. */
  icono?: NombreIcono
  /** Ocupa todo el ancho */
  ancho?: boolean
}
type Props = Comun & (
  | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'>)
  | ({ href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>)
)

/** El botón es una hoja: al acercarse baja la manilla y se entreabre; al pulsar, se empuja. */
export function Boton({ children, segundo, corto, icono, ancho, className = '', ...p }: Props) {
  const c = `s-boton${segundo ? ' s-segundo' : ''}${corto ? ' s-corto' : ''}${ancho ? ' s-ancho' : ''} ${className}`
  const dentro = (
    <span className="s-boton-hoja">
      <span className="s-boton-letra">{children}</span>
      {icono ? <IconoVivo n={icono} t={22} /> : (
        <svg className="s-manilla" width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
          <rect x="15" y="1" width="10" height="28" rx="3.5" fill="currentColor" />
          <circle className="s-ojo" cx="20" cy="22" r="1.9" />
          <g className="s-palanca">
            <path className="s-corte" d="M20 10H4.5" />
            <path d="M20 10H4.5" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
          </g>
        </svg>
      )}
    </span>
  )
  if (p.href !== undefined) return <a className={c} {...p}>{dentro}</a>
  return <button type="button" className={c} {...(p as ButtonHTMLAttributes<HTMLButtonElement>)}>{dentro}</button>
}

/** Copia un texto y lo confirma en el propio botón. Si se pulsa otra vez, la confirmación dura desde la última. */
export function BotonCopiar({ copia, nombre, hecho, aviso = hecho, corto, alFallar }: { copia: string; nombre: string; hecho: string; /** Lo que oye quien no lo ve */ aviso?: string; corto?: boolean; alFallar: () => void }) {
  const [listo, setListo] = useState(false)
  const reloj = useRef(0)
  useEffect(() => () => clearTimeout(reloj.current), [])
  // Si cambia lo que se copia, lo copiado ya no vale
  useEffect(() => setListo(false), [copia])
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(copia)
    } catch {
      return alFallar()
    }
    setListo(true)
    clearTimeout(reloj.current)
    reloj.current = window.setTimeout(() => setListo(false), 2400)
  }
  return (
    <>
      <Boton segundo corto={corto} icono={listo ? 'visto' : 'copiar'} onClick={copiar}><Rotulo textos={[nombre, hecho]} n={+listo} /></Boton>
      <span className="s-oculto" role="status">{listo && aviso}</span>
    </>
  )
}

/** Enlace dentro o fuera de un texto. Con `onClick` y sin `href` es un botón con el mismo aspecto. */
export function Enlace({ children, icono, href, ...p }: { children: ReactNode; icono?: NombreIcono; href?: string } & Omit<AnchorHTMLAttributes<HTMLElement>, 'href' | 'children' | 'type'>) {
  const d = <><span>{children}</span>{icono && <Icono n={icono} t={20} />}</>
  return href ? <a className="s-enlace" href={href} {...p}>{d}</a> : <button type="button" className="s-enlace" {...p}>{d}</button>
}

/** Botón cuadrado de solo icono. `nombre` es lo que oye quien no lo ve. */
export function BotonIcono({ n, nombre, ...p }: { n: NombreIcono; nombre: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="s-boton-icono" aria-label={nombre} title={nombre} {...p}><Icono n={n} /></button>
}
