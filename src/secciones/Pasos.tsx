import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { obra, type Clave } from '../datos'
import { Icono, cuida } from '../sistema'
import { quieto } from '../util'

const PASOS = [
  { n: 'Hablamos', t: 'Nos cuentas qué necesitas y te aconsejamos.' },
  { n: 'Medimos', t: 'Vamos a tu casa y tomamos las medidas.' },
  { n: 'Fabricamos', t: 'Cortamos, montamos y barnizamos en el taller.' },
  { n: 'Montamos', t: 'La llevamos y la colocamos nosotros.' },
]
/** Las puertas que esperan a los lados del hueco: dos y dos */
const PUERTAS: Clave[] = ['entrada', 'seguridad', 'lacadas', 'castellana']
/** Cuándo empieza cada paso la primera vez que se ve, en ms */
const MARCAS = [1100, 2300, 4500]
const ULTIMO = PASOS.length - 1
/** Los seis trozos de la hoja: columna, fila y de dónde viene cada uno */
const TROZOS = [[0, 0, -38, -16], [1, 0, 34, -22], [0, 1, -56, 4], [1, 1, 52, -4], [0, 2, -30, 18], [1, 2, 44, 14]]

/** Una puerta de verdad en cuatro momentos: el hueco, su medida, la hoja y ya colgada. */
export default function Pasos() {
  const escena = useRef<HTMLDivElement>(null)
  const tiempos = useRef<number[]>([])
  const [p, setP] = useState(quieto ? ULTIMO : 0)
  const [cual, setCual] = useState<Clave>('seguridad')
  const [ancho, setAncho] = useState(100)
  const [abierta, setAbierta] = useState(true)

  const parar = () => {
    tiempos.current.forEach(clearTimeout)
    tiempos.current = []
  }
  // La primera vez se cuenta sola, de principio a fin. Al tocar cualquier cosa, manda quien la toca
  useEffect(() => {
    if (quieto) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      tiempos.current = MARCAS.map((ms, k) => window.setTimeout(() => setP(k + 1), ms))
    }, { threshold: 0.6 })
    io.observe(escena.current!)
    const s = escena.current!.closest('section')!
    const manda = () => {
      io.disconnect()
      parar()
    }
    s.addEventListener('pointerdown', manda)
    s.addEventListener('keydown', manda)
    return () => {
      manda()
      s.removeEventListener('pointerdown', manda)
      s.removeEventListener('keydown', manda)
    }
  }, [])

  const ir = (k: number) => {
    setAbierta(true)
    setP(k)
  }
  const elegida = obra(cual)
  const nombre = (c: Clave) => obra(c).nombre.join(' ')
  const montada = p === ULTIMO
  const hoja = { '--hoja': `url(${elegida.hoja})` } as CSSProperties
  const espera = (c: Clave) => (
    <button key={c} type="button" className="espera" aria-pressed={c === cual} aria-label={nombre(c)} title={nombre(c)} onClick={() => setCual(c)}>
      <span className="espera-hueco"><img src={obra(c).hoja} alt="" loading="lazy" /></span>
      <span className="espera-n s-menor">{cuida(obra(c).corto)}</span>
    </button>
  )
  return (
    <section id="pasos" className="pasos" data-tono="sala" tabIndex={-1} aria-labelledby="pas-t">
      <div ref={escena} className="obra" data-paso={p} data-abierta={(montada && abierta) || undefined} style={{ '--an': ancho / 100 } as CSSProperties}>
        <i className="pared" aria-hidden="true" />
        <h2 id="pas-t" className="s-titulo">{cuida('Del hueco a tu puerta')}</h2>
        <div className="obra-fila" role="group" aria-label="Elige una puerta y síguela en los cuatro pasos">
          {PUERTAS.slice(0, 2).map(espera)}
          <div className="vano">
            <div className="vano-hueco">
              <div className="vano-dentro" aria-hidden="true">
                <i className="vano-luz" />
                <img key={cual} className="vano-idea" src={elegida.hoja} alt="" />
                <div key={`${cual}-${p === 2}`} className="vano-hoja" style={hoja}>
                  {TROZOS.map(([c, f, x, y], n) => <i key={n} className="trozo" style={{ '--c': c, '--f': f, '--x': `${x}%`, '--y': `${y}%`, '--n': n } as CSSProperties} />)}
                  <i className="barniz" />
                  <i className="canto" />
                </div>
              </div>
              <i className="vano-marco" aria-hidden="true" />
              <i className="cinta cinta-alto" aria-hidden="true" />
              <i className="cinta cinta-ancho" aria-hidden="true" />
              <button type="button" className="vano-abrir" disabled={!montada} aria-expanded={abierta} aria-label={abierta ? 'Cerrar la puerta' : 'Abrir la puerta'} title={abierta ? 'Cerrar la puerta' : 'Abrir la puerta'} onClick={() => setAbierta(!abierta)}><i aria-hidden="true" /></button>
            </div>
            <label className="tirar">
              <input type="range" min={85} max={120} value={ancho} disabled={p !== 1} aria-label="Ancho del hueco" aria-valuetext={`${ancho} %`} onChange={(e) => setAncho(+e.target.value)} />
              <span aria-hidden="true"><Icono n="ancho" /></span>
            </label>
          </div>
          {PUERTAS.slice(2).map(espera)}
        </div>
      </div>
      <div className="obra-pasos">
        <i className="obra-charco" aria-hidden="true" />
        <ol>
          {PASOS.map((x, k) => (
            <li key={x.n}>
              <h3 className="s-pieza">
                <button type="button" aria-current={k === p ? 'step' : undefined} data-hecho={k < p || undefined} onClick={() => ir(k)}>
                  <span className="s-paso-puerta" aria-hidden="true"><i /></span>{x.n}
                </button>
              </h3>
              <p className="s-texto">{x.t}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
