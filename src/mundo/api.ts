import type { Diseno } from '../pedido/tipos'

/** En qué parte del mundo está la cámara. */
export type Lugar = 'fuera' | 'cruzando' | 'sala' | 'taller'
export type Vista = 'entera' | 'detalle' | 'abierta' | 'perfil'

/** Un único mundo en 3D: la portada, la galería y el configurador son la misma escena. */
export type Mundo = {
  /** Abre la puerta de la portada y la cruza. Se resuelve al llegar a la galería. */
  entrar: (deGolpe?: boolean) => Promise<void>
  /** Galería: puerta que queda delante (admite decimales) */
  ir: (i: number) => void
  arrastrar: (dx: number) => void
  soltar: (vx: number) => void
  /** Saca de la fila la puerta `i` y la trae al centro; con null vuelve a su sitio */
  configurar: (i: number | null) => Promise<void>
  /** Aplica el diseño a la puerta que se está configurando. Se puede llamar en cada paso de un deslizador. */
  disenar: (d: Diseno) => void
  mirar: (v: Vista) => void
  girar: (dx: number) => void
  /** Encuadre: qué parte del lienzo ocupa la puerta mientras hay un panel encima (0..1) */
  encuadre: (izq: number, arriba: number, der: number, abajo: number) => void
  puntero: (x: number, y: number) => void
  /** El cursor o el foco están sobre la puerta de la portada */
  encima: (si: boolean) => void
  /** -1 si no hay ninguna puerta en ese punto */
  tocar: (x: number, y: number) => number
  /** Imagen de la puerta configurada, de frente y con luz neutra */
  foto: (ancho?: number, alto?: number) => Promise<Blob>
  ver: (si: boolean) => void
  parar: () => void
}
