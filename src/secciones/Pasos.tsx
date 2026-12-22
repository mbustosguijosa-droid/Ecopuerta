import { cuida } from '../sistema'

// La misma puerta en cuatro momentos: el hueco, su medida, la hoja y ya colgada
const PASOS = [
  { n: 'Hablamos', t: 'Nos cuentas qué necesitas y te aconsejamos.', d: null },
  { n: 'Medimos', t: 'Vamos a tu casa y tomamos las medidas.', d: <path d="M20 112h60M20 107v10M80 107v10M8 8v92M3 8h10M3 100h10" fill="none" stroke="#316f82" strokeWidth="2.5" /> },
  { n: 'Fabricamos', t: 'Cortamos, montamos y barnizamos en el taller.', d: <g transform="translate(0 0)"><rect x="24" y="12" width="52" height="88" rx="1.5" fill="#1b5668" /><path d="M31 20h38v30H31zM31 58h38v34H31z" fill="#316f82" /></g> },
  { n: 'Montamos', t: 'La llevamos y la colocamos nosotros.', d: <><rect x="24" y="12" width="52" height="88" fill="#ffc19a" /><path d="M24 12l33-8v104l-33-8z" fill="#1b5668" /><path d="M29 20l22-5v34l-22 1zM29 58l22-1v41l-22-5z" fill="#316f82" /><path d="M24 100h52l20 16H32z" fill="#ffc19a" opacity=".6" /></> },
]

export default function Pasos() {
  return (
    <section id="pasos" className="pasos" data-tono="claro" aria-labelledby="pas-t">
      <h2 id="pas-t" className="s-titulo">{cuida('Del hueco a tu puerta')}</h2>
      <ol>
        {PASOS.map((p) => (
          <li key={p.n}>
            <svg viewBox="0 0 100 120" aria-hidden="true">
              <path d="M20 100V8h60v92" fill="#d9e7ec" stroke="#0f3c4b" strokeWidth="4" />
              {p.d}
            </svg>
            <h3 className="s-pieza">{p.n}</h3>
            <p className="s-texto">{p.t}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
