import { useCallback, useEffect, useRef, useState } from 'react'
import { LogoMark } from './Logo'
import Boton from './Boton'
import Portada from './secciones/Portada'
import Hacemos from './secciones/Hacemos'
import { Correo } from './secciones/Resto'
import Pasos from './secciones/Pasos'
import Taller from './secciones/Taller'
import Ficha from './secciones/Ficha'
import { carta, obra, type Clave } from './datos'

const MENU = [['#trabajos', 'Trabajos'], ['#hacemos', 'Qué hacemos'], ['#pasos', 'Cómo trabajamos'], ['#taller', 'El taller']]

function Cabecera() {
  const [menu, setMenu] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!menu) return
    const t = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      boton.current?.focus()
    }
    addEventListener('keydown', t)
    return () => removeEventListener('keydown', t)
  }, [menu])
  return (
    <header className="cabecera" data-menu={menu || undefined}>
      <a href="#inicio" className="marca" onClick={() => setMenu(false)}><LogoMark className="logo" />Ecopuerta</a>
      <button ref={boton} className="menu-boton" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>
        <i aria-hidden="true" />{menu ? 'Cerrar' : 'Menú'}
      </button>
      <nav id="menu" aria-label="Principal" onClick={(e) => (e.target as HTMLElement).closest('a') && setMenu(false)}>
        {MENU.map(([h, n]) => <a key={h} href={h}>{n}</a>)}
        <a href="#correo" className="solo-movil">Correo</a>
      </nav>
      <div className="cab-boton"><Boton href={carta('Hola, Ecopuerta')}>Escríbenos</Boton></div>
    </header>
  )
}

export default function App() {
  const [ficha, setFicha] = useState<Clave | null>(null)
  const antes = useRef<HTMLElement | null>(null)
  const abrir = useCallback((c: Clave) => {
    const a = document.activeElement as HTMLElement | null
    if (!a?.closest('.ficha')) antes.current = a
    setFicha(c)
  }, [])
  const cerrar = useCallback(() => setFicha(null), [])
  // Al cerrar, el foco vuelve al botón desde el que se abrió
  useEffect(() => {
    if (!ficha) antes.current?.focus({ preventScroll: true })
  }, [ficha])
  return (
    <>
      <a className="saltar" href="#hacemos">Saltar a qué hacemos</a>
      <Cabecera />
      <main>
        <Portada abrir={abrir} />
        <Hacemos abrir={abrir} />
        <Pasos />
        <Taller />
        <Correo />
      </main>
      {ficha && <Ficha key={ficha} obra={obra(ficha)} cambiar={abrir} cerrar={cerrar} />}
    </>
  )
}
