import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ABRIR, BotonIcono, Boton, HOJA, Icono, Pasos, cuida, type NombreIcono } from '../sistema'
import { quieto } from '../util'
import type { Mundo, Vista } from '../mundo/api'
import { fotoLigera, usePuerta } from './estado.ts'
import { PasoColor, PasoDiseno, PasoHerrajes, PasoMedidas } from './Pasos.tsx'
import { REGLAS } from './reglas.ts'
import Solicitud, { type Fase } from './Solicitud.tsx'
import type { Modelo } from './tipos'
import './pedido.css'

const PASOS = ['Medidas', 'Diseño', 'Color', 'Herrajes', 'Resumen']
const TITULO = ['¿Cuánto mide la hoja?', '¿De cuál partimos?', '¿Qué acabado te gusta?', '¿Cómo se abre?', '']
const SIGUE = ['Elegir el diseño', 'Elegir el color', 'Elegir los herrajes', 'Ver el resumen']
const FASE: Record<Fase, string> = { resumen: 'Así es tu puerta', datos: '¿Cómo te localizamos?', revision: 'Míralo antes de enviar', enviado: 'Nos ha llegado tu puerta' }
const MIRA: Vista[] = ['entera', 'entera', 'entera', 'detalle', 'entera']
const VISTAS: [Vista, string, NombreIcono][] = [['entera', 'Entera', 'puerta'], ['detalle', 'De cerca', 'manilla'], ['abierta', 'Abierta', 'abierta']]

/** Dos iconos que el sistema no tiene, con su mismo trazo */
const trazo = (d: ReactNode) => <svg className="s-icono" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const DESHACER = trazo(<path d="M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10H9.5" />)
const DADO = trazo(<><rect x="4.5" y="4.5" width="15" height="15" rx="3.2" /><path d="M9 9v.1M15 15v.1M12 12v.1M15 9v.1M9 15v.1" strokeWidth="2.4" /></>)

/** Va encima del lienzo 3D, a pantalla completa. La puerta se ve siempre; el panel ocupa el resto. */
export default function Configurador({ mundo, inicial, cerrar }: { mundo: Mundo; inicial: Modelo; cerrar: () => void }) {
  const { d, nota, cambia, deshacer, puedeDeshacer, sorprende, callar } = usePuerta(inicial)
  const [paso, setPaso] = useState(0)
  const [fase, setFase] = useState<Fase>('resumen')
  const [vista, setVista] = useState<Vista>('entera')
  const [imagen, setImagen] = useState<string | null>(null)
  const [pie, setPie] = useState<HTMLElement | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const escena = useRef<HTMLDivElement>(null)
  const cuerpo = useRef<HTMLDivElement>(null)
  const hoja = useRef<HTMLDivElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)

  /** Mientras se manda, la puerta no se cambia */
  const enviando = useRef(false)
  const [ocupado, setOcupado] = useState(false)
  const ocupa = useCallback((si: boolean) => { enviando.current = si; setOcupado(si) }, [])
  const mirar = useCallback((v: Vista) => { setVista(v); mundo.mirar(v) }, [mundo])
  const ir = useCallback((k: number) => { if (enviando.current) return; setPaso(k); setFase('resumen'); callar(); mirar(MIRA[k]) }, [callar, mirar])

  useEffect(() => { mundo.disenar(d) }, [mundo, d])
  // Si la puerta cambia después de enviarla, ya es otra solicitud
  useEffect(() => setFase((f) => (f === 'enviado' ? 'resumen' : f)), [d])

  // El hueco libre se mide, no se supone: vale para cualquier pantalla y para el teclado del móvil
  useEffect(() => {
    const e = escena.current!
    const di = () => {
      const r = e.getBoundingClientRect()
      const s = getComputedStyle(e)
      const [W, H] = [innerWidth, innerHeight]
      mundo.encuadre(
        (r.left + parseFloat(s.paddingLeft)) / W, Math.max(0, r.top + parseFloat(s.paddingTop)) / H,
        (r.right - parseFloat(s.paddingRight)) / W, (r.bottom - parseFloat(s.paddingBottom)) / H,
      )
    }
    const ro = new ResizeObserver(di)
    ro.observe(e)
    addEventListener('resize', di)
    di()
    return () => {
      ro.disconnect()
      removeEventListener('resize', di)
      mundo.encuadre(0, 0, 1, 1)
      mundo.mirar('entera')
    }
  }, [mundo])

  // Cada paso empieza por su título, para la vista y para el lector de pantalla
  useEffect(() => {
    cuerpo.current!.scrollTop = 0
    titulo.current!.focus({ preventScroll: true })
    // Un diálogo que se cierra a la vez puede llevarse el foco: se recupera
    const t = setTimeout(() => { if (!raiz.current?.contains(document.activeElement)) titulo.current?.focus({ preventScroll: true }) }, 600)
    if (!quieto) hoja.current!.animate([{ transform: 'perspective(1200px) rotateY(16deg)', opacity: 0 }, { transform: 'perspective(1200px)', opacity: 1 }], { duration: HOJA, easing: ABRIR })
    return () => clearTimeout(t)
  }, [paso, fase])

  useEffect(() => {
    if (paso !== 4) return
    let vale = true
    setImagen(null)
    fotoLigera(() => mundo.foto(720, 1200)).then((x) => vale && setImagen(x))
    return () => { vale = false }
  }, [mundo, paso, d])

  useEffect(() => {
    const c = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const escribe = t.matches?.('textarea,input:not([type=range],[type=radio],[type=checkbox])')
      if (e.key === 'Escape') { e.preventDefault(); cerrar() }
      else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !escribe) { e.preventDefault(); if (!enviando.current) deshacer() }
      else if (e.key === 'Tab') {
        // El foco no se escapa a la página de detrás
        const f = [...raiz.current!.querySelectorAll<HTMLElement>('a[href],button,input,textarea,summary')].filter((q) => q.tabIndex >= 0 && !q.matches(':disabled') && q.getClientRects().length)
        const [a, z] = [f[0], f[f.length - 1]]
        const dentro = raiz.current!.contains(document.activeElement)
        if (!dentro || (e.shiftKey ? document.activeElement === a : document.activeElement === z)) { e.preventDefault(); (e.shiftKey ? z : a)?.focus() }
      }
    }
    addEventListener('keydown', c)
    return () => removeEventListener('keydown', c)
  }, [cerrar, deshacer])

  // Arrastrar gira la puerta; tocarla la abre
  const dedo = useRef<{ x: number; y: number; lejos: number } | null>(null)
  const baja = (e: PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dedo.current = { x: e.clientX, y: e.clientY, lejos: 0 }
  }
  const mueve = (e: PointerEvent) => {
    const p = dedo.current
    if (e.pointerType === 'mouse') mundo.puntero((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
    if (!p) return
    const dx = e.clientX - p.x
    p.lejos += Math.abs(dx) + Math.abs(e.clientY - p.y)
    p.x = e.clientX
    p.y = e.clientY
    if (p.lejos > 6) mundo.girar(dx)
  }
  const sube = (e: PointerEvent) => {
    if (dedo.current && dedo.current.lejos <= 6 && e.type === 'pointerup' && mundo.tocar((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1) >= 0) mirar(vista === 'abierta' ? 'entera' : 'abierta')
    dedo.current = null
  }

  const p = { d, cambia, mirar, ir }
  const atras = ocupado ? null : paso === 4 && fase !== 'resumen' ? () => setFase(fase === 'revision' ? 'datos' : 'resumen') : paso ? () => ir(paso - 1) : null
  return (
    <div ref={raiz} className="p" role="dialog" aria-modal="true" aria-label="Haz tu puerta">
      <div ref={escena} className="p-escena" onPointerDown={baja} onPointerMove={mueve} onPointerUp={sube} onPointerCancel={sube}>
        <div className="p-barra p-cerrar" data-tono="sala"><BotonIcono n="cerrar" nombre="Dejarlo aquí y volver a las puertas" onClick={cerrar} /></div>
        <div className="p-barra p-vistas" data-tono="sala" role="group" aria-label="Cómo verla">
          {VISTAS.map(([v, n, i]) => <button key={v} type="button" aria-pressed={vista === v} onClick={() => mirar(v)}><Icono n={i} /><span>{n}</span></button>)}
        </div>
        <div className="p-barra p-juego" data-tono="sala">
          <button type="button" aria-disabled={!puedeDeshacer || ocupado || undefined} onClick={() => !ocupado && deshacer()}>{DESHACER}<span>Deshacer</span></button>
          <button type="button" onClick={sorprende} disabled={ocupado || fase === 'enviado'}>{DADO}<span>Sorpréndeme</span></button>
        </div>
      </div>
      <section className="p-panel" data-tono="sala" data-forma={paso === 4 || undefined}>
        <Pasos lista={PASOS} ahora={paso} hasta={4} ir={ir} />
        <div ref={cuerpo} className="p-cuerpo">
          <div ref={hoja} className="p-paso">
            <h2 ref={titulo} tabIndex={-1} className="s-pieza">{cuida(TITULO[paso] || FASE[fase])}</h2>
            {paso === 0 && <PasoMedidas {...p} />}
            {paso === 1 && <PasoDiseno {...p} />}
            {paso === 2 && <PasoColor {...p} />}
            {paso === 3 && <PasoHerrajes {...p} />}
            {paso === 4 && <Solicitud d={d} imagen={imagen} fase={fase} pasa={setFase} ir={ir} cerrar={cerrar} pie={pie} ocupa={ocupa} />}
          </div>
        </div>
        <div className="p-nota" role="status">{nota.length > 0 && <p><Icono n="aviso" t={20} /><span>{nota.join(' ')}</span></p>}</div>
        <div className="p-pie">
          <div className="p-mandos">
            {atras && fase !== 'enviado' && <Boton segundo icono="volver" onClick={atras}>Volver</Boton>}
            {/* En el resumen, el botón principal lo pone Solicitud: siempre está a mano, sin bajar */}
            <div ref={setPie} className="p-sigue">{paso < 4 && <Boton ancho onClick={() => ir(paso + 1)}>{SIGUE[paso]}</Boton>}</div>
          </div>
          {!REGLAS.confirmado && fase !== 'revision' && fase !== 'enviado' && <p className="s-menor p-provisional"><Icono n="aviso" t={18} /><span>Medidas y opciones por confirmar<span className="p-ancha"> con el taller</span></span></p>}
        </div>
      </section>
    </div>
  )
}
