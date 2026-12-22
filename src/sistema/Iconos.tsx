import { useState, type ReactNode } from 'react'

/* Trazo de 1,75 sobre 24, puntas redondas. Donde hay una puerta, siempre es la misma: 11 de ancho y 18 de alto. */
const T: Record<string, ReactNode> = {
  // Órdenes
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  mas: <path d="M12 5.5v13M5.5 12h13" />,
  menos: <path d="M5.5 12h13" />,
  ir: <path d="M4.5 12h14.5M13.5 6.5 19 12l-5.5 5.5" />,
  volver: <path d="M19.5 12H5M10.5 6.5 5 12l5.5 5.5" />,
  // Con largo 1, para poder dibujarlo de un trazo
  visto: <path className="s-trazo" pathLength={1} d="m5 12.8 4.6 4.7L19.2 7" />,
  editar: <path d="m5 19 .9-4L16.2 4.7a1.8 1.8 0 0 1 2.6 0l.5.5a1.8 1.8 0 0 1 0 2.6L9 18.1 5 19ZM14.3 6.7l3 3" />,
  pausa: <path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth="3" />,
  poner: <path d="M8 5.6v12.8L18.6 12z" />,
  copiar: <><path d="M9 8.5h9.5v11H9z" /><path d="M15 5.5v-1H5.5v11h1" /></>,
  descargar: <path d="M12 4.5v10.5M7.5 10.8 12 15.2l4.5-4.4M5 19.5h14" />,
  girar: <><path d="M19.5 12c0 2.2-3.4 4-7.5 4s-7.5-1.8-7.5-4S7.9 8 12 8c2 0 3.8.4 5.1 1.1" /><path d="M17.9 5.6v3.9H14" /></>,
  correo: <><path d="M3.5 6h17v12.5h-17z" /><path d="m4 6.8 8 6.4 8-6.4" /></>,
  foto: <><path d="M3.5 7.5h4L9.2 5h5.6l1.7 2.5h4V19h-17z" /><circle cx="12" cy="13" r="3.3" /></>,
  aviso: <><path d="M12 7.5v6M12 16.6v.1" /><circle cx="12" cy="12" r="8.7" /></>,
  // Piezas de la puerta
  puerta: <><path d="M6.5 21V3h11v18M3.5 21h17" /><path d="M14.5 12v.1" /></>,
  abierta: <><path d="M6.5 21V3h11v18M3.5 21h17" /><path d="m6.5 3 6.8 3v17l-6.8-2M10.8 13.5v.1" /></>,
  ancho: <><path d="M4 8v8M20 8v8M5 12h14M8 9l-3 3 3 3M16 9l3 3-3 3" /></>,
  alto: <><path d="M8 4h8M8 20h8M12 5v14M9 8l3-3 3 3M9 16l3 3 3-3" /></>,
  izquierda: <><path d="M6.5 21V3h11v18M3.5 21h17" /><path d="M6.5 6.5h2.2M6.5 17.5h2.2" strokeWidth="3.2" strokeLinecap="butt" /><path d="M14.3 12v.1" /></>,
  derecha: <><path d="M6.5 21V3h11v18M3.5 21h17" /><path d="M17.5 6.5h-2.2M17.5 17.5h-2.2" strokeWidth="3.2" strokeLinecap="butt" /><path d="M9.7 12v.1" /></>,
  manilla: <><path d="M6 3.5h5v17H6z" /><path d="M8.5 9.2H19a1.4 1.4 0 0 1 0 2.8H8.5" /><path d="M8.5 16.2v.9" /></>,
  pomo: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.3" /></>,
  barra: <><path d="M14 2.5v19" strokeWidth="3" /><path d="M14 6.5H9M14 17.5H9" /></>,
  mirilla: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.8" /><path d="M9 6.2A6 6 0 0 1 12 5.4" /></>,
  // Redes
  instagram: <><rect x="4" y="4" width="16" height="16" rx="4.6" /><circle cx="12" cy="12" r="3.7" /><path d="M16.6 7.4v.1" /></>,
  facebook: <><rect x="4" y="4" width="16" height="16" rx="4.6" /><path d="M12.7 20v-8.2c0-1.9.9-2.9 2.9-2.8M10.3 13h5" /></>,
}
export type NombreIcono =
  | 'cerrar' | 'mas' | 'menos' | 'ir' | 'volver' | 'visto' | 'editar' | 'pausa' | 'poner' | 'copiar' | 'descargar' | 'girar' | 'correo' | 'foto' | 'aviso'
  | 'puerta' | 'abierta' | 'ancho' | 'alto' | 'izquierda' | 'derecha' | 'manilla' | 'pomo' | 'barra' | 'mirilla' | 'instagram' | 'facebook'

export function Icono({ n, t = 24 }: { n: NombreIcono; t?: number }) {
  return (
    <svg className="s-icono" width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {T[n]}
    </svg>
  )
}

/** Un icono que puede cambiar: el que se va y el que llega se funden en el mismo sitio, aunque se cambie a medias. El visto, además, se dibuja. */
export function IconoVivo({ n, t = 24 }: { n: NombreIcono; t?: number }) {
  // Los que ya han salido se quedan, apagados: así un cambio a mitad de otro sigue desde donde estaba
  const [vistos, setVistos] = useState([n])
  if (!vistos.includes(n)) setVistos([...vistos, n])
  return (
    <span className="s-vivo" data-cambia={vistos.length > 1 ? n : undefined}>
      {vistos.map((x) => <span key={x} data-ahora={x === n || undefined}><Icono n={x} t={t} /></span>)}
    </span>
  )
}

/** Un rótulo que puede cambiar, dentro de un botón: guarda el sitio del más largo y el botón no baila */
export const Rotulo = ({ textos, n }: { textos: string[]; n: number }) => (
  <span className="s-rotulo">{textos.map((x, k) => <span key={x} aria-hidden={k !== n || undefined} data-ahora={k === n || undefined}>{x}</span>)}</span>
)
