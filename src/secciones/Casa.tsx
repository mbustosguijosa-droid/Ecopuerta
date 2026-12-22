import { useEffect, useRef, useState, type ReactNode } from 'react'
import { carta, obra, type Clave } from '../datos'
import { quieto } from '../util'
import type { Salida } from './Ficha'

const H = Object.fromEntries((['castellana', 'seguridad', 'lacadas', 'armario'] as Clave[]).map((c) => [c, obra(c).hoja]))

/** Un hueco en la pared con su hoja y la luz que deja caer al suelo. Medidas en centésimas del alto. */
function Hueco({ x, mx = x, w = 25.5, h = 60, hoja, abre = -58, luz = true, retraso = 0, children }: { x: number; mx?: number; w?: number; h?: number; hoja: string; abre?: number; luz?: boolean; retraso?: number; children?: ReactNode }) {
  return (
    <div className="hueco-puerta" style={{ ['--x' as string]: x, ['--mx' as string]: mx, ['--w' as string]: w, ['--h' as string]: h, ['--abre' as string]: `${abre}deg`, ['--ret' as string]: `${retraso}ms` }}>
      <div className="vano">{children}</div>
      <img src={hoja} alt="" loading="lazy" />
      {luz && <span className="haz" />}
    </div>
  )
}

type Sala = { id: string; ancho: number; titulo: [string, string]; texto: string; ver?: Clave; tx: number; dibujo: ReactNode }
const SALAS: Sala[] = [
  {
    id: 'calle', ancho: 122, tx: 72, titulo: ['Puertas', 'de entrada'], ver: 'castellana',
    texto: 'Eliges el dibujo, la madera, el barniz y los herrajes. Las hacemos a mano, una a una.',
    dibujo: <Hueco x={30} mx={14} w={28} h={66} hoja={H.castellana} />,
  },
  {
    id: 'recibidor', ancho: 104, tx: 8, titulo: ['Puertas', 'de seguridad'], ver: 'seguridad',
    texto: 'Por fuera, la madera que pida tu entrada. Por dentro, cerradura y bisagras para dormir tranquilo.',
    dibujo: <Hueco x={64} mx={16} w={27} h={64} hoja={H.seguridad} abre={-46} />,
  },
  {
    id: 'pasillo', ancho: 150, tx: 104, titulo: ['Puertas', 'de interior'], ver: 'lacadas',
    texto: 'Lacadas o en madera, para que todas las habitaciones hablen el mismo idioma.',
    dibujo: <><Hueco x={8} mx={4} hoja={H.lacadas} abre={-12} luz={false} /><Hueco x={40} mx={33} hoja={H.lacadas} abre={-68} retraso={120} /><Hueco x={72} mx={62} hoja={H.lacadas} abre={-30} retraso={240} /></>,
  },
  {
    id: 'dormitorio', ancho: 146, tx: 8, titulo: ['Armarios', 'empotrados'], ver: 'armario',
    texto: 'Medimos el hueco y lo aprovechamos entero, del suelo al techo y de pared a pared.',
    dibujo: (
      <div className="armario">
        <Hueco x={54} mx={-11} w={28} h={74} hoja={H.armario} abre={0} luz={false} />
        <Hueco x={82} mx={17} w={28} h={74} hoja={H.armario} abre={-74} luz={false}><Percha /></Hueco>
        <Hueco x={110} mx={45} w={28} h={74} hoja={H.armario} abre={0} luz={false} />
      </div>
    ),
  },
  {
    id: 'vestidor', ancho: 128, tx: 82, titulo: ['Vestidores', 'enteros'], ver: 'vestidor',
    texto: 'Cajones, barras y baldas a tu medida, con la luz integrada en los estantes.',
    dibujo: <figure className="foto-vestidor"><img src={obra('vestidor').foto} alt="" loading="lazy" /></figure>,
  },
  {
    id: 'salon', ancho: 142, tx: 8, titulo: ['PVC y', 'aluminio'],
    texto: 'No todo es madera. Dinos qué hueco tienes y te contamos qué material le va mejor.',
    dibujo: <Balconera />,
  },
  {
    id: 'banco', ancho: 128, tx: 74, titulo: ['Herrajes', 'y barniz'],
    texto: 'Pomos, manillas, tiradores y bisagras. El barniz lo damos nosotros, y el montaje también es cosa nuestra.',
    dibujo: <Herrajes />,
  },
]

export default function Casa({ abrir }: { abrir: (c: Clave, de?: Salida) => void }) {
  const sec = useRef<HTMLElement>(null)
  const marco = useRef<HTMLDivElement>(null)
  const tira = useRef<HTMLDivElement>(null)
  const [fija] = useState(() => !quieto && matchMedia('(min-width: 900px) and (pointer: fine)').matches)
  const [sala, setSala] = useState(0)

  useEffect(() => {
    const s = sec.current!
    const m = marco.current!
    const t = tira.current!
    let id = 0
    let x = 0
    const largo = () => t.scrollWidth - m.clientWidth
    const medir = () => {
      if (fija) s.style.height = `${largo() + innerHeight}px`
      mover()
    }
    const paso = () => {
      id = 0
      const meta = Math.min(largo(), Math.max(0, scrollY - s.offsetTop))
      x += (meta - x) * 0.16
      if (Math.abs(meta - x) < 0.4) x = meta
      t.style.transform = `translate3d(${-x}px,0,0)`
      if (x !== meta) mover()
    }
    const mover = () => {
      if (fija && !id) id = requestAnimationFrame(paso)
    }
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        const el = e.target as HTMLElement
        el.classList.toggle('abierta', e.isIntersecting)
        if (e.isIntersecting && el.dataset.n) setSala(+el.dataset.n)
      }),
      { rootMargin: '0px -34% 0px -34%' },
    )
    t.querySelectorAll('.cuarto').forEach((e) => io.observe(e))
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(m)
    addEventListener('scroll', mover, { passive: true })
    return () => {
      cancelAnimationFrame(id)
      io.disconnect()
      ro.disconnect()
      removeEventListener('scroll', mover)
    }
  }, [fija])

  const ir = (n: number) => {
    const c = tira.current!.querySelector<HTMLElement>(`[data-n="${n}"]`)!
    const x = Math.max(0, c.offsetLeft - Math.max(0, (marco.current!.clientWidth - c.offsetWidth) / 2))
    const behavior = quieto ? 'auto' : 'smooth'
    if (fija) scrollTo({ top: sec.current!.offsetTop + x, behavior })
    else marco.current!.scrollTo({ left: x, behavior })
  }

  return (
    <section ref={sec} id="casa" className={`casa ${fija ? 'fija' : ''}`} data-tono="casa" tabIndex={-1} aria-labelledby="casa-t">
      <div className="casa-pega">
        <div
          ref={marco}
          className="casa-marco"
          tabIndex={fija ? undefined : 0}
          role={fija ? undefined : 'region'}
          aria-label={fija ? undefined : 'Recorrido por la casa, desliza a los lados'}
          onScroll={(e) => { if (fija) e.currentTarget.scrollLeft = 0 }}
          onFocus={(e) => {
            const c = (e.target as HTMLElement).closest<HTMLElement>('.cuarto')
            if (fija && c?.dataset.n && e.target.matches(':focus-visible')) ir(+c.dataset.n)
          }}
        >
          <div ref={tira} className="tira">
            <div className="cuarto portal">
              <h2 id="casa-t">Todo lo que hacemos <i>cabe en una casa</i></h2>
              <p>{fija ? 'Baja y la recorres' : 'Desliza y la recorres'} de la calle al balcón.</p>
            </div>
            {SALAS.map((s, n) => (
              <article key={s.id} data-n={n} className={`cuarto ${s.id}`} style={{ ['--ancho' as string]: s.ancho }}>
                {s.dibujo}
                <div className="cuarto-texto" style={{ ['--tx' as string]: s.tx }}>
                  <h3>{s.titulo[0]} <i>{s.titulo[1]}</i></h3>
                  <p>{s.texto}</p>
                  {s.ver ? (
                    <button className="enlace" onClick={() => abrir(s.ver!)}>Ver uno hecho</button>
                  ) : (
                    <a className="enlace" href={carta(s.titulo.join(' '))}>Preguntar por correo</a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
        <ul className="planta" aria-label="Partes de la casa">
          {SALAS.map((s, n) => (
            <li key={s.id} style={{ flexGrow: s.ancho }}>
              <button aria-current={n === sala || undefined} onClick={() => ir(n)}><span>{s.titulo.join(' ')}</span></button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Percha() {
  return (
    <svg viewBox="0 0 100 264" aria-hidden="true">
      <path d="M0 26h100" stroke="#c79a45" strokeWidth="3" />
      {[14, 30, 46, 62, 80].map((x, i) => (
        <path key={x} d={`M${x} 26v8l-11 11v${72 + (i % 3) * 16}h22v-${72 + (i % 3) * 16}z`} fill={['#0a5a3b', '#f7e3bd', '#8f2f1d', '#c98d4b', '#2a120d'][i]} />
      ))}
      <path d="M0 176h100M0 220h100" stroke="#b9a488" strokeWidth="4" />
      <path d="M12 174v-20h30v20zM52 174v-12h34v12zM16 218v-26h24v26z" fill="#c98d4b" />
    </svg>
  )
}

function Balconera() {
  return (
    <svg className="balconera" viewBox="0 0 720 740" aria-hidden="true">
      <rect width="720" height="740" fill="#bfe0ea" />
      <circle cx="520" cy="210" r="74" fill="#fff3cf" />
      <path d="M0 560c120-90 240-60 340-20s250 20 380-60v260H0z" fill="#3f8f63" />
      <path d="M0 640c160-70 320-40 420-10s200 10 300-30v140H0z" fill="#0a5a3b" />
      <g className="corredera">
        <rect x="16" y="16" width="344" height="708" fill="#ffffff2e" stroke="#fdfdfb" strokeWidth="26" />
        <path d="M60 520 250 90M110 560 290 160" stroke="#fff" strokeOpacity=".4" strokeWidth="10" />
        <rect x="336" y="340" width="12" height="90" rx="6" fill="#59605f" />
      </g>
      <rect x="360" y="16" width="344" height="708" fill="none" stroke="#e9ecea" strokeWidth="26" />
      <rect x="3" y="3" width="714" height="734" fill="none" stroke="#fff" strokeWidth="12" />
    </svg>
  )
}

function Herrajes() {
  return (
    <svg className="herrajes" viewBox="0 0 620 740" aria-hidden="true">
      <defs>
        <linearGradient id="lat" x1="0" x2="1" y2="1"><stop stopColor="#fff0bd" /><stop offset=".35" stopColor="#d6a548" /><stop offset="1" stopColor="#7c5116" /></linearGradient>
        <linearGradient id="ace" x2="1"><stop stopColor="#8d9593" /><stop offset=".4" stopColor="#f6f8f7" /><stop offset="1" stopColor="#7c8583" /></linearGradient>
      </defs>
      <g className="pieza bisagra">
        <path d="M40 60h110v300H40z" fill="url(#lat)" /><g className="ala"><path d="M176 60h110v300H176z" fill="url(#lat)" />{[110, 210, 310].map((y) => <circle key={y} cx="238" cy={y} r="12" fill="#5d3a0d" />)}</g>
        {[110, 210, 310].map((y) => <circle key={y} cx="88" cy={y} r="12" fill="#5d3a0d" />)}
        {[0, 1, 2, 3, 4].map((k) => <rect key={k} x="147" y={50 + k * 64} width="32" height="62" rx="5" fill="url(#lat)" />)}
      </g>
      <g className="pieza"><circle cx="455" cy="190" r="118" fill="#9a6c22" /><circle cx="455" cy="190" r="100" fill="url(#lat)" /><ellipse cx="420" cy="148" rx="34" ry="20" fill="#fff" opacity=".6" transform="rotate(-35 420 148)" /></g>
      <g className="pieza manilla"><rect x="60" y="470" width="96" height="96" rx="6" fill="#191a1b" /><rect className="giro" x="98" y="500" width="230" height="34" rx="8" fill="#2c2e2f" /></g>
      <g className="pieza"><rect x="430" y="390" width="38" height="330" rx="19" fill="url(#ace)" /><rect x="468" y="440" width="52" height="20" fill="#8d9593" /><rect x="468" y="650" width="52" height="20" fill="#8d9593" /></g>
    </svg>
  )
}
