import { useId, useMemo, useState } from 'react'
import { HACEMOS, carta, type Clave } from '../datos'
import { llano } from '../util'

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'con', 'en', 'y', 'a', 'mi', 'que', 'hacen', 'haceis', 'a', 'medida'])

// Un sitio de la casa no basta: «cocina» no es lo mismo que «puerta de cocina»
const SITIOS = /^(cocina|bano|salon|dormitorio|habitacion|cuarto|pasillo|casa|piso|calle|pared|ropa|interior|exterior)$/

/** Busca por palabras sueltas: puntúa cuántas coinciden y descarta si sobra alguna que no conocemos. */
function buscar(q: string) {
  const ps = llano(q).split(/[^a-z0-9]+/).filter((p) => p && !VACIAS.has(p)).map((p) => (p.length > 4 ? p.replace(/e?s$/, '') : p))
  if (!ps.length || ps.join('').length < 3) return null
  if (ps.every((p) => SITIOS.test(p))) return false
  const n = HACEMOS.map((h) => {
    const w = `${llano(h.nombre)} ${h.palabras}`.split(' ')
    const m = ps.filter((p) => w.some((k) => k.startsWith(p) || (k.length > 4 && p.startsWith(k)))).length
    return { h, m }
  }).sort((a, b) => b.m - a.m)
  return n[0].m === ps.length ? n[0].h : false
}

export default function Buscador({ abrir }: { abrir: (c: Clave) => void }) {
  const [q, setQ] = useState('')
  const id = useId()
  const r = useMemo(() => buscar(q), [q])
  const estado = r === null ? 'espera' : r ? 'si' : 'duda'
  return (
    <section id="buscador" className="buscador" data-tono="verde" data-estado={estado} tabIndex={-1} aria-labelledby={`${id}t`}>
      <div className="busca-puerta" aria-hidden="true"><span /></div>
      <h2 id={`${id}t`}><label htmlFor={id}>¿Hacéis…</label></h2>
      <div className="pregunta">
        <input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="lo que busco" autoComplete="off" spellCheck={false} maxLength={40} />
        <span aria-hidden="true">?</span>
      </div>
      <div className="respuesta" role="status">
        {r === null && <p>Escribe lo que necesitas, o elige de la lista.</p>}
        {r && (
          <>
            <strong>Sí.</strong>
            <div>
              <p><b>{r.nombre[0].toUpperCase() + r.nombre.slice(1)}.</b> {r.texto}</p>
              <div className="botones">
                {r.ver && <button className="boton" onClick={() => abrir(r.ver!)}>Ver un ejemplo</button>}
                <a className={`boton ${r.ver ? 'hueco' : ''}`} href={carta(`Pregunta sobre ${r.nombre}`)}>Preguntar por correo</a>
              </div>
            </div>
          </>
        )}
        {r === false && (
          <>
            <strong>Pregúntanos.</strong>
            <div>
              <p>No está en nuestra lista, pero eso no quiere decir que no. Escríbenos y te lo decimos.</p>
              <div className="botones"><a className="boton" href={carta(`¿Hacéis ${q.trim()}?`)}>Preguntar por correo</a></div>
            </div>
          </>
        )}
      </div>
      <ul className="sugerencias" aria-label="Lo que hacemos">
        {HACEMOS.map((h) => (
          <li key={h.nombre}><button aria-pressed={r === h} onClick={() => setQ(h.nombre)}>{h.nombre}</button></li>
        ))}
      </ul>
    </section>
  )
}
