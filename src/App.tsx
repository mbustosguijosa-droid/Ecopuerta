import { useCallback, useEffect, useRef, useState } from 'react'
import { LogoMark } from './Logo'
import Portada from './secciones/Portada'
import Casa from './secciones/Casa'
import Buscador from './secciones/Buscador'
import { Correo, Familia, Materiales, Pasos } from './secciones/Resto'
import Ficha, { type Salida } from './secciones/Ficha'
import { obra, type Clave } from './datos'

function Cabecera() {
  const [tono, setTono] = useState('noche')
  useEffect(() => {
    const zonas = [...document.querySelectorAll<HTMLElement>('[data-tono]')]
    const mira = () => {
      const z = zonas.filter((e) => e.getBoundingClientRect().top <= 40).pop()
      setTono(z?.dataset.tono ?? 'noche')
    }
    mira()
    addEventListener('scroll', mira, { passive: true })
    const mo = new MutationObserver(mira)
    for (const z of zonas) mo.observe(z, { attributes: true, attributeFilter: ['data-tono'] })
    return () => {
      removeEventListener('scroll', mira)
      mo.disconnect()
    }
  }, [])
  return (
    <header className="cabecera" data-en={tono}>
      <a href="#inicio" className="marca"><LogoMark className="logo" />Ecopuerta</a>
      <nav aria-label="Principal">
        <a href="#trabajos" className="solo-ancho">Trabajos</a>
        <a href="#casa">Qué hacemos</a>
        <a href="#materiales" className="solo-ancho">Materiales</a>
        <a href="#taller" className="solo-ancho">El taller</a>
        <a href="#correo">Correo</a>
      </nav>
    </header>
  )
}

export default function App() {
  const [ficha, setFicha] = useState<{ clave: Clave; de?: Salida } | null>(null)
  const antes = useRef<HTMLElement | null>(null)
  const abrir = useCallback((clave: Clave, de?: Salida) => {
    const a = document.activeElement as HTMLElement | null
    if (!a?.closest('.ficha')) antes.current = a
    setFicha({ clave, de })
  }, [])
  const cerrar = useCallback(() => setFicha(null), [])
  // Al cerrar, el foco vuelve al botón desde el que se abrió
  useEffect(() => {
    if (!ficha) antes.current?.focus({ preventScroll: true })
  }, [ficha])
  return (
    <>
      <a className="saltar" href="#casa">Saltar a qué hacemos</a>
      <Cabecera />
      <main>
        <Portada abrir={abrir} />
        <Casa abrir={abrir} />
        <Buscador abrir={abrir} />
        <Materiales />
        <Pasos />
        <Familia />
        <Correo />
      </main>
      {ficha && <Ficha key={ficha.clave} obra={obra(ficha.clave)} de={ficha.de} cambiar={abrir} cerrar={cerrar} />}
    </>
  )
}
