import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { Mundo } from './mundo/api'
import type { Modelo } from './pedido/tipos'
import { CORREO, FACEBOOK, INSTAGRAM, carta, type Clave } from './datos'
import Escena, { FILA } from './secciones/Escena'
import Hacemos from './secciones/Hacemos'
import Pasos from './secciones/Pasos'
import Taller from './secciones/Taller'
import Correo from './secciones/Correo'
import Foto from './secciones/Foto'
import { Boton, Cabecera, Enlace } from './sistema'
import { COMO_LA_FOTO } from './mundo/fila'
import { Red } from './Red'
import { inerte, quieto } from './util'

const Configurador = lazy(() => import('./pedido/Configurador'))
const ENLACES = [{ n: 'Puertas', href: '#trabajos' }, { n: 'Qué hacemos', href: '#hacemos' }, { n: 'El taller', href: '#taller' }, { n: 'Escribir', href: '#correo' }]
const DESTINOS = ['#trabajos', '#hacemos', '#taller', '#correo', '#mi-puerta']

export default function App() {
  // Un enlace a una sección no pasa por la portada
  const [dentro, setDentro] = useState(() => DESTINOS.some((d) => location.hash.startsWith(d)))
  const [mundo, setMundo] = useState<Mundo | null>(null)
  const [modelo, setModelo] = useState<Modelo | null>(null)
  const [foto, setFoto] = useState<Clave | null>(null)
  const [ver, setVer] = useState(false)
  const [vez, setVez] = useState(0)
  /** A dónde se vuelve al cerrar: qué tenía el foco y por dónde iba la página */
  const antes = useRef<{ foco: HTMLElement | null; y: number }>({ foco: null, y: 0 })
  const antesFoto = useRef<HTMLElement | null>(null)
  /** El arco de donde sale la foto que se ha pulsado, para que viaje a su cerco y vuelva */
  const [origen, setOrigen] = useState<{ clave: Clave; arco: Element } | null>(null)
  const abierto = useRef<Modelo | null>(null)
  const vuelve = useRef(false)
  const saliendo = useRef(false)
  const entrar = useCallback(() => setDentro(true), [])

  useEffect(() => {
    if (dentro && location.hash) document.querySelector(DESTINOS.find((d) => d !== '#mi-puerta' && location.hash === d) ?? '#inicio')?.scrollIntoView()
    // Solo al llegar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const abre = useCallback((m: Modelo) => {
    if (!mundo) return
    if (!abierto.current) {
      const a = document.activeElement as HTMLElement | null
      antes.current = { foco: a?.closest('dialog') ? antesFoto.current : a, y: scrollY }
    }
    abierto.current = m
    // De la foto se pasa a la puerta: ya no vuelve a su arco
    setOrigen(null)
    setVer(false)
    const lejos = scrollY > 40
    if (lejos) scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' })
    mundo.ir(FILA.indexOf(m))
    setTimeout(() => {
      if (abierto.current !== m) return
      mundo.configurar(FILA.indexOf(m))
      setModelo(m)
      setVez((n) => n + 1)
    }, lejos && !quieto ? 600 : 0)
  }, [mundo])
  const cierra = useCallback(() => {
    saliendo.current = false
    const m = abierto.current
    if (!m) return
    abierto.current = null
    mundo?.configurar(null)
    // La galería enseña los trabajos como son. La puerta a medio hacer queda guardada para la próxima vez
    mundo?.disenar(COMO_LA_FOTO[m])
    setModelo(null)
    vuelve.current = true
  }, [mundo])
  // Ya cerrado y con la página otra vez activa: la vista y el foco, donde estaban
  useEffect(() => {
    if (modelo || !vuelve.current) return
    vuelve.current = false
    const { foco, y } = antes.current
    // Un cuadro después: «Atrás» mueve la página por su cuenta
    const c = requestAnimationFrame(() => {
      scrollTo({ top: y, behavior: 'instant' })
      // La cabecera se quita mientras el configurador está abierto: su botón ya es otro
      const vale = foco?.isConnected ? foco : [...document.querySelectorAll<HTMLElement>('.s-cabecera-accion button,.s-menu-boton')].find((q) => q.checkVisibility({ visibilityProperty: true }))
      vale?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(c)
  }, [modelo])
  // El configurador es una página más: con «Atrás» se cierra, no se sale de la web
  const configurar = useCallback((m: Modelo) => {
    if (!mundo || abierto.current) return
    try { history.pushState({ puerta: m }, '', location.href) } catch { /* dentro de otra página no se puede: se cierra igual con su botón */ }
    abre(m)
  }, [mundo, abre])
  const cerrar = useCallback(() => {
    if (!abierto.current || saliendo.current) return
    // «Atrás» cierra por su cuenta. Si se cerrara antes, con un enlace a una sección en la dirección la página saltaría a ella al final
    if ((history.state as { puerta?: Modelo } | null)?.puerta) {
      saliendo.current = true
      history.back()
    } else cierra()
  }, [cierra])
  useEffect(() => {
    const mueve = (e: PopStateEvent) => {
      const m = (e.state as { puerta?: Modelo } | null)?.puerta
      if (m && FILA.includes(m) && !abierto.current) abre(m)
      else if (!m) cierra()
    }
    addEventListener('popstate', mueve)
    return () => removeEventListener('popstate', mueve)
  }, [abre, cierra])
  useEffect(() => {
    document.documentElement.classList.toggle('s-quieta', !dentro || !!modelo)
  }, [dentro, modelo])
  // Quien abre un enlace compartido llega directamente a su puerta, también con la web ya abierta
  useEffect(() => {
    if (!mundo) return
    const mira = () => {
      const h = location.hash
      if (!h.startsWith('#mi-puerta')) return
      setDentro(true)
      mundo.entrar(true)
      try {
        // Se quita de la entrada de debajo, para que «Atrás» no vuelva a abrirla
        history.replaceState(null, '', location.pathname + location.search)
        history.pushState({ puerta: 'entrada' }, '', location.pathname + location.search + h)
      } catch { /* sin historial */ }
      const suya = /=v1\.([a-z]+)\./.exec(h)?.[1] as Modelo
      abre(FILA.includes(suya) ? suya : 'entrada')
    }
    mira()
    addEventListener('hashchange', mira)
    return () => removeEventListener('hashchange', mira)
  }, [mundo, abre])
  // Se trae mientras la persona mira la galería, para que abra al momento
  useEffect(() => {
    if (!mundo || !dentro) return
    const t = setTimeout(() => { import('./pedido/Configurador').catch(() => {}) }, 1500)
    return () => clearTimeout(t)
  }, [mundo, dentro])

  const verFoto = useCallback((c: Clave, arco?: Element | null) => {
    antesFoto.current = document.activeElement as HTMLElement | null
    setOrigen(arco ? { clave: c, arco } : null)
    setFoto(c)
    setVer(true)
  }, [])
  return (
    <>
      {dentro && <a className="saltar s-boton-icono" href="#hacemos">Saltar a qué hacemos</a>}
      {dentro && !modelo && <Cabecera enlaces={ENLACES} accion={<Boton corto onClick={() => configurar('entrada')}>Haz tu puerta</Boton>}
        pie={<><Enlace icono="correo" href={carta('Hola, Ecopuerta')}>{CORREO}</Enlace><Enlace icono="instagram" href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram</Enlace><Enlace icono="facebook" href={FACEBOOK} target="_blank" rel="noreferrer">Facebook</Enlace></>} />}
      <main>
        {dentro && <h1 className="s-oculto">Ecopuerta Factory, puertas hechas a tu medida</h1>}
        <Escena dentro={dentro} alEntrar={entrar} alMundo={setMundo} configurar={configurar} verFoto={verFoto} tapada={!!modelo} />
        <div className="resto" data-fuera={!dentro || undefined} {...inerte(!dentro || !!modelo)}>
          <Hacemos verFoto={verFoto} />
          <Pasos />
          <Taller />
          <Correo configurar={() => configurar('entrada')} />
        </div>
      </main>
      {modelo && mundo && <Red key={vez} volver={cerrar}><Suspense><Configurador mundo={mundo} inicial={modelo} cerrar={cerrar} /></Suspense></Red>}
      {foto && <Foto clave={foto} abierto={ver} cerrar={() => setVer(false)} configurar={configurar} cambiar={setFoto} origen={origen} />}
    </>
  )
}
