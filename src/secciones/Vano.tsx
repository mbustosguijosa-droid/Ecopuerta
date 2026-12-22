import type { ReactNode } from 'react'
import cerco from '../salas/arco.webp'

/** Un hueco en arco con su cerco de moldura. Lo que se le pase queda dentro, detrás de la moldura. */
export const Vano = ({ children, clase = '' }: { children: ReactNode; clase?: string }) => (
  <div className={`hueco-arco ${clase}`}><div className="arco">{children}</div><img src={cerco} alt="" loading="lazy" /></div>
)
