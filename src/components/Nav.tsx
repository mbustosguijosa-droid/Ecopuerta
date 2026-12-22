import { useEffect, useRef, useState } from 'react'
import { LogoMark } from './Logo'

export const NAV_LINKS = [
  { label: 'Trabajos', id: 'trabajos' },
  { label: 'Dibuja tu puerta', id: 'tu-puerta' },
  { label: 'El taller', id: 'taller' },
  { label: 'Dónde estamos', id: 'donde' },
]

export default function Nav() {
  const [open, setOpen] = useState(false)
  const [claro, setClaro] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)

  // Transparente sobre la portada; pared clara en el resto
  useEffect(() => {
    const on = () => {
      const t = document.getElementById('trabajos')
      setClaro(!!t && t.getBoundingClientRect().top < 70)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      boton.current?.focus()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [open])

  const solido = claro || open
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${solido ? 'bg-cal text-tinta shadow-[0_1px_0_rgba(22,36,27,.14)]' : 'oscuro text-white'}`}
    >
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-page items-center justify-between gap-2 px-4 sm:px-8 lg:px-12">
        <a href="#inicio" className="flex min-h-[44px] items-center gap-1.5 min-[380px]:gap-2" aria-label="Ecopuerta Factory, inicio">
          <LogoMark className="h-8 w-8 min-[380px]:h-9 min-[380px]:w-9" />
          <span className="titulo text-[1.2rem] min-[350px]:text-[1.35rem] min-[380px]:text-[1.55rem]">
            Ecopuerta<span className="max-sm:hidden"> Factory</span>
          </span>
        </a>
        <ul className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`} className="flex min-h-[44px] items-center decoration-2 underline-offset-8 hover:underline">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          <a
            href="#presupuesto"
            onClick={() => setOpen(false)}
            className={`inline-flex min-h-[44px] items-center rounded-[4px] px-2.5 text-[16px] font-semibold transition-colors min-[380px]:px-4 min-[380px]:text-[17px] ${
              solido ? 'bg-hoja text-white hover:bg-pared' : 'bg-white text-tinta hover:bg-pino'
            }`}
          >
            Presupuesto
          </a>
          <button
            ref={boton}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="menu"
            className="-mr-2 shrink-0 inline-flex min-h-[44px] items-center px-2 text-[16px] min-[380px]:text-[17px] font-semibold lg:hidden"
          >
            {open ? 'Cerrar' : 'Menú'}
          </button>
        </div>
      </nav>
      <ul id="menu" hidden={!open} className="border-t border-tinta/15 px-5 pb-5 pt-2 sm:px-8 lg:hidden">
        {NAV_LINKS.map((l) => (
          <li key={l.id}>
            <a href={`#${l.id}`} onClick={() => setOpen(false)} className="titulo flex min-h-[58px] items-center text-[2rem]">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </header>
  )
}
