import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LogoMark } from '../Logo'

export type Tono = 'escena' | 'noche' | 'sala' | 'claro' | 'salvia' | 'luz'
/**
 * Cabecera fija. Toma el tono de la sección que tiene debajo (la que lleve `data-tono`);
 * sobre la escena 3D va sin fondo. En móvil el menú es una puerta que se abre desde la derecha.
 */
export function Cabecera({ enlaces, accion, pie, ahora, tono, alInicio = '#inicio' }: {
  enlaces: { n: string; href: string }[]
  accion?: ReactNode
  /** Solo en el menú del móvil, al final: cómo escribir y las redes */
  pie?: ReactNode
  /** href de la sección actual */
  ahora?: string
  /** Fuerza un tono; si falta, se deduce al bajar */
  tono?: Tono
  alInicio?: string
}) {
  const [visto, setVisto] = useState<Tono>('escena')
  const [menu, setMenu] = useState(false)
  const [solida, setSolida] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    if (tono) return
    // Una franja fina bajo el borde de arriba: la sección que la toca manda
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setVisto((e.target as HTMLElement).dataset.tono as Tono)
    }, { rootMargin: '-8px 0px -96% 0px' })
    document.querySelectorAll('main [data-tono],section[data-tono]').forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [tono])
  // Sobre la escena no lleva fondo hasta que empieza a pasar contenido por debajo
  useEffect(() => {
    const mira = () => setSolida(scrollY > innerHeight * 0.4)
    mira()
    addEventListener('scroll', mira, { passive: true })
    return () => removeEventListener('scroll', mira)
  }, [])
  useEffect(() => {
    if (!menu) return
    const c = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        boton.current?.focus()
      }
      if (e.key === 'Tab') {
        const f = [boton.current!, ...nav.current!.querySelectorAll<HTMLElement>('a,button')]
        const k = f.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus()
      }
    }
    const m = matchMedia('(min-width:900px)')
    const fuera = () => m.matches && setMenu(false)
    addEventListener('keydown', c)
    m.addEventListener('change', fuera)
    document.documentElement.classList.add('s-quieta')
    return () => {
      removeEventListener('keydown', c)
      m.removeEventListener('change', fuera)
      document.documentElement.classList.remove('s-quieta')
    }
  }, [menu])
  return (
    <header className="s-cabecera" data-tono={menu ? 'escena' : (tono ?? visto)} data-solida={solida || undefined} data-menu={menu || undefined}>
      <a className="s-marca" href={alInicio} aria-label="Ecopuerta, al inicio" onClick={() => setMenu(false)}><LogoMark className="s-logo" /><span>Ecopuerta</span></a>
      <button ref={boton} type="button" className="s-menu-boton" aria-expanded={menu} aria-controls="s-menu" onClick={() => setMenu(!menu)}>
        <span>{menu ? 'Cerrar' : 'Menú'}</span><i aria-hidden="true" />
      </button>
      <nav ref={nav} id="s-menu" aria-label="Principal">
        <ul>{enlaces.map((e) => <li key={e.href}><a href={e.href} aria-current={e.href === ahora ? 'true' : undefined} onClick={() => setMenu(false)}>{e.n}</a></li>)}</ul>
        {accion && <div className="s-cabecera-accion" onClick={() => setMenu(false)}>{accion}</div>}
        {pie && <div className="s-cabecera-pie">{pie}</div>}
      </nav>
    </header>
  )
}
