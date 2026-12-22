import type { ReactNode } from 'react'

/** Botón con manilla: al acercarse o pulsar, la manilla baja como la de una puerta. */
export default function Boton({ href, onClick, hueco, children }: { href?: string; onClick?: () => void; hueco?: boolean; children: ReactNode }) {
  const c = `boton${hueco ? ' hueco' : ''}`
  const d = (
    <>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect x="8" y="5" width="10" height="30" rx="5" />
        <circle className="ojo" cx="13" cy="28" r="1.9" />
        <path className="manilla" d="M13 14H33" />
      </svg>
      <span>{children}</span>
    </>
  )
  return href ? <a className={c} href={href}>{d}</a> : <button type="button" className={c} onClick={onClick}>{d}</button>
}
