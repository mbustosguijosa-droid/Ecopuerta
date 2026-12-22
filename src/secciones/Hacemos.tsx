import { useId, useMemo, useRef, useState } from 'react'
import Boton from '../Boton'
import { HACEMOS, carta, obra, type Clave } from '../datos'
import { llano } from '../util'
import pvc from '../fotos/det-pvc.webp'
import aluminio from '../fotos/det-aluminio.webp'
import herrajes from '../fotos/det-herrajes.webp'
import barnizado from '../fotos/det-barnizado.webp'
import montaje from '../fotos/det-montaje.webp'

// Mientras no haya foto de estos trabajos, se enseña una imagen hecha en 3D
const DETALLES: Record<string, string> = { 'carpintería de PVC': pvc, 'carpintería de aluminio': aluminio, herrajes, barnizado, montaje }
const FORMA: Partial<Record<string, string>> = { 'puertas de entrada': 'alta', 'armarios empotrados': 'ancha', vestidores: 'alta', barnizado: 'ancha' }

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'con', 'en', 'y', 'a', 'mi', 'que', 'hacen', 'haceis', 'medida'])
// Un sitio de la casa no basta: «cocina» no es lo mismo que «puerta de cocina»
const SITIOS = /^(cocina|bano|salon|dormitorio|habitacion|cuarto|pasillo|casa|piso|calle|pared|ropa|interior|exterior)$/

/** Busca por palabras sueltas: puntúa cuántas coinciden y descarta si sobra alguna que no conocemos. */
function buscar(q: string) {
  const ps = llano(q).split(/[^a-z0-9]+/).filter((p) => p && !VACIAS.has(p)).map((p) => (p.length > 4 ? p.replace(/e?s$/, '') : p))
  if (!ps.length || ps.join('').length < 3) return null
  if (ps.every((p) => SITIOS.test(p))) return false
  const n = HACEMOS.map((h) => {
    const w = `${llano(h.nombre)} ${h.palabras}`.split(' ')
    const en = ps.map((p) => w.findIndex((k) => k.startsWith(p) || (k.length > 4 && p.startsWith(k)))).filter((x) => x >= 0)
    // A igualdad, gana el trabajo que lleva la palabra más al principio de su lista
    return { h, m: en.length, lejos: en.reduce((a, b) => a + b, 0) }
  }).sort((a, b) => b.m - a.m || a.lejos - b.lejos)
  return n[0].m === ps.length ? n[0].h : false
}
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)

export default function Hacemos({ abrir }: { abrir: (c: Clave) => void }) {
  const [q, setQ] = useState('')
  const [tocada, setTocada] = useState<string | null>(null)
  const id = useId()
  const r = useMemo(() => buscar(q), [q])
  const abierta = r ? r.nombre : tocada
  const lista = useRef<HTMLUListElement>(null)
  const toca = (n: string, k: number) => {
    const abre = abierta !== n
    setTocada(abre ? n : null)
    setQ('')
    // El foco entra en la casilla al abrirla y vuelve a su puerta al cerrarla
    requestAnimationFrame(() => lista.current?.children[k].querySelector<HTMLElement>(abre ? '.caja-acciones>*' : '.hoja')?.focus({ preventScroll: true }))
  }
  return (
    <section id="hacemos" className="hacemos" tabIndex={-1} aria-labelledby={`${id}t`}>
      <div className="hacemos-cab">
        <h2 id={`${id}t`}>Abre y mira qué hacemos</h2>
        <div className="busca" data-estado={r === null ? undefined : r ? 'si' : 'duda'}>
          <label htmlFor={id}>¿Hacéis…</label>
          <div className="pregunta">
            <input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="lo que busco" autoComplete="off" spellCheck={false} maxLength={40} />
            <span aria-hidden="true">?</span>
          </div>
          <p role="status">
            {r === null && 'Escríbelo y se abre su puerta. También puedes abrirlas tú.'}
            {r && <><b>Sí, {r.nombre}.</b> {r.texto}</>}
            {r === false && <><b>Pregúntanos.</b> No está en la lista, pero eso no quiere decir que no. <a href={carta(`¿Hacéis ${q.trim()}?`)}>Escribir un correo</a></>}
          </p>
        </div>
      </div>
      <ul ref={lista} className="cajas" data-busca={r ? '' : undefined}>
        {HACEMOS.map((h, k) => {
          const ab = abierta === h.nombre
          const o = h.ver && obra(h.ver)
          return (
            <li key={h.nombre} className={`caja ${FORMA[h.nombre] ?? ''}`} data-abierta={ab || undefined}>
              <div className="dentro" id={`${id}${k}`} {...(ab ? {} : { inert: '' })}>
                <h3>{mayus(h.nombre)}</h3>
                <p>{h.texto}</p>
                <div className="caja-acciones">
                  {h.ver && <button onClick={() => abrir(h.ver!)}>Ver la foto</button>}
                  <a href={carta(`Pregunta sobre ${h.nombre}`)}>Preguntar</a>
                  <button onClick={() => toca(h.nombre, k)}>Cerrar</button>
                </div>
              </div>
              <button className="hoja" tabIndex={ab ? -1 : undefined} aria-expanded={ab} aria-controls={`${id}${k}`} onClick={() => toca(h.nombre, k)}>
                <img src={o ? o.foto : DETALLES[h.nombre]} alt="" loading="lazy" data-clave={h.ver} />
                <span className="hoja-nombre">{mayus(h.nombre)}</span>
                <i className="tirador" aria-hidden="true" />
              </button>
            </li>
          )
        })}
        <li className="caja otra">
          <h3>¿Otra cosa?</h3>
          <p>Cuéntanosla. Si no la hacemos, te lo decimos.</p>
          <Boton href={carta('¿Hacéis esto?')}>Preguntar</Boton>
        </li>
      </ul>
      <p className="aviso">Las imágenes de PVC, aluminio, herrajes, barnizado y montaje son recreaciones en 3D. Pondremos fotos nuestras en cuanto las tengamos.</p>
    </section>
  )
}
