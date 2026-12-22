import type { Diseno, Modelo } from '../pedido/tipos'

/** Cómo sale cada modelo en la galería: medidas corrientes y los colores de su foto. */
const base = { ancho: 825, alto: 2030, filas: 5, mano: 'izquierda', mirilla: false } as const
export const COMO_LA_FOTO: Record<Modelo, Diseno> = {
  entrada: { ...base, modelo: 'entrada', marco: 'sapelli', panel: 'sapelliclaro', filas: 4, tirador: 'pomo', herraje: 'laton', mirilla: true },
  seguridad: { ...base, modelo: 'seguridad', marco: 'nogaloscuro', panel: 'nogal', filas: 1, tirador: 'barra', herraje: 'acero', mirilla: true },
  lacadas: { ...base, modelo: 'lacadas', marco: 'gris', panel: 'gris', mano: 'derecha', tirador: 'manilla', herraje: 'negro' },
  blanca: { ...base, modelo: 'blanca', marco: 'blanco', panel: 'blanco', filas: 4, mano: 'derecha', tirador: 'manilla', herraje: 'acero' },
  castellana: { ...base, modelo: 'castellana', marco: 'pino', panel: 'sapelli', filas: 8, mano: 'derecha', tirador: 'manilla', herraje: 'laton', mirilla: true },
}

/** La puerta de la portada: la de seguridad en nogal, con las bisagras al otro lado para que la rendija mire al texto */
export const PORTADA: Diseno = { ...COMO_LA_FOTO.seguridad, ancho: 1040, alto: 2260, mano: 'derecha' }
