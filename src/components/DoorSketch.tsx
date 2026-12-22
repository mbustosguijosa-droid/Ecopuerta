export const MODELOS = ['Castellana', 'Clásica', 'Fresada', 'Lisa'] as const
export const ACABADOS = ['Pino y sapelli', 'Sapelli', 'Nogal', 'Lacado blanco'] as const
export const TIRADORES = ['Pomo dorado', 'Manilla negra', 'Tirador de acero'] as const
export const BISAGRAS = ['A la izquierda', 'A la derecha'] as const

export type Diseno = {
  modelo: (typeof MODELOS)[number]
  acabado: (typeof ACABADOS)[number]
  tirador: (typeof TIRADORES)[number]
  bisagras: (typeof BISAGRAS)[number]
}

// Vetas recortadas de fotos de puertas hechas en el taller.
const VETA = {
  pino: '/img/veta-pino.webp',
  sapelli: '/img/veta-sapelli.webp',
  nogal: '/img/veta-nogal.webp',
}
const MATERIAL: Record<Diseno['acabado'], { hoja: keyof typeof VETA | null; panel: keyof typeof VETA | null }> = {
  'Pino y sapelli': { hoja: 'pino', panel: 'sapelli' },
  Sapelli: { hoja: 'sapelli', panel: 'sapelli' },
  Nogal: { hoja: 'nogal', panel: 'nogal' },
  'Lacado blanco': { hoja: null, panel: null },
}

const W = 300
const H = 700
type Caja = [x: number, y: number, w: number, h: number]

function cuarterones(modelo: Diseno['modelo']): Caja[] {
  if (modelo === 'Castellana') {
    const out: Caja[] = []
    for (let f = 0; f < 8; f++) {
      const y = 38 + f * 80
      if (f % 2 === 0) [0, 1, 2].forEach((c) => out.push([48 + c * 73, y, 58, 62]))
      else [0, 1].forEach((c) => out.push([48 + c * 110, y, 94, 62]))
    }
    return out
  }
  if (modelo === 'Clásica') {
    const out: Caja[] = [[66, 62, 168, 56]]
    for (let f = 0; f < 4; f++) [0, 1].forEach((c) => out.push([66 + c * 88, 132 + f * 82, 80, 68]))
    out.push([66, 460, 168, 56], [46, 570, 208, 92])
    return out
  }
  return []
}

/** Boceto de la puerta que se va eligiendo. */
export default function DoorSketch({ d, className = '' }: { d: Diseno; className?: string }) {
  const mat = MATERIAL[d.acabado]
  const blanco = !mat.hoja
  const izq = d.bisagras === 'A la derecha' // el tirador va al lado contrario
  const px = izq ? 24 : W - 24
  const dir = izq ? 1 : -1
  const paneles = cuarterones(d.modelo)

  return (
    <svg
      viewBox="-26 -26 352 726"
      role="img"
      aria-label={`Boceto: puerta ${d.modelo.toLowerCase()}, ${d.acabado.toLowerCase()}, ${d.tirador.toLowerCase()}, bisagras ${d.bisagras.toLowerCase()}`}
      className={className}
    >
      <defs>
        {(Object.keys(VETA) as (keyof typeof VETA)[]).map((k) => (
          <pattern key={k} id={`v-${k}`} patternUnits="userSpaceOnUse" width={W} height={H}>
            <image href={VETA[k]} width={W} height={H} preserveAspectRatio="none" />
          </pattern>
        ))}
        <linearGradient id="v-luz" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="v-laton" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f6e0a0" />
          <stop offset=".5" stopColor="#c0953f" />
          <stop offset="1" stopColor="#7a5a20" />
        </linearGradient>
        <linearGradient id="v-acero" x1="0" x2="1">
          <stop offset="0" stopColor="#8d9697" />
          <stop offset=".4" stopColor="#f3f6f6" />
          <stop offset="1" stopColor="#7c8586" />
        </linearGradient>
      </defs>

      {/* marco */}
      <path
        d={`M-24 ${H}V-24H${W + 24}V${H}H${W + 3}V-3H-3V${H}Z`}
        fill={blanco ? '#fbfcfa' : mat.panel ? `url(#v-${mat.panel})` : '#fff'}
        stroke="#16241b"
        strokeOpacity=".28"
      />
      <rect x="-3" y="-3" width={W + 6} height={H + 3} fill="#1a0f0a" />
      <rect width={W} height={H} fill={blanco ? '#f4f5f1' : `url(#v-${mat.hoja})`} />

      {paneles.map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} fill={blanco ? '#e2e5de' : `url(#v-${mat.panel})`} />
          <rect x={x} y={y} width={w} height={h} fill="#000" opacity={blanco ? 0.05 : 0.42} />
          <rect x={x + 7} y={y + 7} width={w - 14} height={h - 14} fill={blanco ? '#f4f5f1' : `url(#v-${mat.panel})`} />
          <rect x={x + 7} y={y + 7} width={w - 14} height={h - 14} fill="url(#v-luz)" />
          <path d={`M${x} ${y + h}H${x + w}V${y}`} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.5" />
          <path d={`M${x} ${y + h}V${y}H${x + w}`} fill="none" stroke="#000" strokeOpacity=".4" strokeWidth="1.5" />
        </g>
      ))}
      {d.modelo === 'Clásica' && (
        <rect x="46" y="42" width="208" height="494" fill="none" stroke={blanco ? '#c9cec5' : '#c98a4f'} strokeWidth="5" />
      )}
      {d.modelo === 'Fresada' && (
        <g stroke="#000" strokeOpacity={blanco ? 0.34 : 0.6} strokeWidth="2.5">
          {[48, W - 48].map((x) => (
            <line key={x} x1={x} x2={x} y1="0" y2={H} />
          ))}
          {[1, 2, 3, 4].map((n) => (
            <line key={n} x1="48" x2={W - 48} y1={n * 140} y2={n * 140} />
          ))}
        </g>
      )}

      {/* herraje */}
      {d.tirador === 'Pomo dorado' && (
        <g>
          <circle cx={px} cy="368" r="15" fill="url(#v-laton)" stroke="#5b4216" />
          <circle cx={px - 4} cy="363" r="4" fill="#fff6d8" opacity=".8" />
          <rect x={px - 9} y="402" width="18" height="34" rx="9" fill="url(#v-laton)" stroke="#5b4216" />
          <circle cx={px} cy="414" r="3.5" fill="#2a1d08" />
        </g>
      )}
      {d.tirador === 'Manilla negra' && (
        <g fill="#17191a">
          <rect x={px - 10} y="358" width="20" height="20" />
          <rect x={dir > 0 ? px : px - 48} y="364" width="48" height="8" rx="2" />
        </g>
      )}
      {d.tirador === 'Tirador de acero' && (
        <g>
          <rect x={px - 5} y="210" width="10" height="280" rx="5" fill="url(#v-acero)" stroke="#5b6364" strokeWidth=".8" />
          <rect x={px - 9} y="512" width="18" height="34" rx="9" fill="url(#v-acero)" stroke="#5b6364" strokeWidth=".8" />
          <circle cx={px} cy="524" r="3.5" fill="#222" />
        </g>
      )}
      {/* bisagras */}
      {[90, 350, 610].map((y) => (
        <rect key={y} x={izq ? W - 1 : -5} y={y} width="6" height="30" fill={d.tirador === 'Pomo dorado' ? '#b58c3c' : '#6d7475'} />
      ))}
    </svg>
  )
}
