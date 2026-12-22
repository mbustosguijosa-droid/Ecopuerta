import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { Mundo } from './mundo/api'
import type { Modelo } from './pedido/tipos'
import type { Clave } from './datos'
import Escena, { FILA } from './secciones/Escena'
import Hacemos from './secciones/Hacemos'
import Pasos from './secciones/Pasos'
import Taller from './secciones/Taller'
import Correo from './secciones/Correo'
import Foto from './secciones/Foto'
import { Boton, Cabecera } from './sistema'
import { inerte, quieto } from './util'

const Configurador = lazy(() => import('./pedido/Configurador'))
const ENLACES = [{ n: 'Puertas', href: '#trabajos' }, { n: 'Qué hacemos', href: '#hacemos' }, { n: 'El taller', href: '#taller' }]
const DESTINOS = ['#trabajos', '#hacemos', '#taller', '#correo', '#mi-puerta']

export default function App() {
  // Un enlace a una sección no pasa por la portada
  const [dentro, setDentro] = useState(() => DESTINOS.some((d) => location.hash.startsWith(d)))
  const [mundo, setMundo] = useState<Mundo | null>(null)
  const [modelo, setModelo] = useState<Modelo | null>(null)
  const [foto, setFoto] = useState<Clave | null>(null)
  const [ver, setVer] = useState(false)
  const antes = useRef<HTMLElement | null>(null)
  const entrar = useCallback(() => setDentro(true), [])

  useEffect(() => {
    if (dentro && location.hash) document.querySelector(DESTINOS.find((d) => d !== '#mi-puerta' && location.hash === d) ?? '#inicio')?.scrollIntoView()
    // Solo al llegar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const configurar = useCallback((m: Modelo) => {
    if (!mundo) return
    antes.current = document.activeElement as HTMLElement | null
    setVer(false)
    const lejos = scrollY > 40
    if (lejos) scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' })
    mundo.ir(FILA.indexOf(m))
    setTimeout(() => {
      mundo.configurar(FILA.indexOf(m))
      setModelo(m)
    }, lejos && !quieto ? 600 : 0)
  }, [mundo])
  const cerrar = useCallback(() => {
    mundo?.configurar(null)
    setModelo(null)
    requestAnimationFrame(() => antes.current?.focus({ preventScroll: true }))
  }, [mundo])
  useEffect(() => {
    document.documentElement.classList.toggle('s-quieta', !!modelo)
  }, [modelo])
  // Quien abre un enlace compartido llega directamente a su puerta
  useEffect(() => {
    if (!mundo || !location.hash.startsWith('#mi-puerta')) return
    const suya = /=v1\.([a-z]+)\./.exec(location.hash)?.[1] as Modelo
    configurar(FILA.includes(suya) ? suya : 'entrada')
  }, [mundo, configurar])

  const verFoto = useCallback((c: Clave) => {
    setFoto(c)
    setVer(true)
  }, [])
  return (
    <>
      {dentro && <a className="saltar s-boton-icono" href="#hacemos">Saltar a qué hacemos</a>}
      {dentro && !modelo && <Cabecera enlaces={ENLACES} accion={<Boton corto segundo icono="correo" href="#correo">Escribir</Boton>} />}
      <main>
        <Escena dentro={dentro} alEntrar={entrar} alMundo={setMundo} configurar={configurar} verFoto={verFoto} tapada={!!modelo} />
        <div className="resto" data-fuera={!dentro || undefined} {...inerte(!dentro || !!modelo)}>
          <Hacemos verFoto={verFoto} />
          <Pasos />
          <Taller />
          <Correo configurar={() => configurar('entrada')} />
        </div>
      </main>
      {modelo && mundo && <Suspense><Configurador mundo={mundo} inicial={modelo} cerrar={cerrar} /></Suspense>}
      {foto && <Foto clave={foto} abierto={ver} cerrar={() => setVer(false)} configurar={configurar} />}
    </>
  )
}
