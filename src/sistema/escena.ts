import type { Clave } from '../datos'

/*
 * Colores de la escena 3D.
 *
 * Intención: el verde es el color de la casa, un cardenillo luminoso de contraventana recién pintada. Fuera está
 * anocheciendo y la luz cálida sale de la puerta y de las celosías; dentro, esa luz cae sobre la madera. El verde
 * es el vecino justo para que pino, sapelli y nogal brillen: ellos ponen lo cálido y la pared, el fresco.
 * Ni verde botella ni negro en ninguna zona grande, y nada de crema: lo claro es luz, no pintura.
 *
 * El texto va en blanco sobre la pared: en la zona del texto la pared iluminada no debe pasar de #357f68.
 */

/** Fachada al anochecer */
export const PARED_FUERA = '#1f5146'
export const SUELO_FUERA = '#1f4f42'
/** Lo que se ve por la rendija y el color de la luz principal de dentro */
export const LUZ_DENTRO = '#ffcb95'

/** Principal: cálida y blanda, desde arriba a la izquierda. Relleno: cielo verde agua, muy bajo. */
export const LUZ_PRINCIPAL = '#fff0df'
export const LUZ_RELLENO = '#a3dcc4'
/** Color de la sombra en paredes y suelo: verde noche, nunca negro */
export const SOMBRA = '#06281f'

/** Pared y suelo con cada puerta delante. Verdes vecinos: cardenillo, jade, salvia y musgo claro. Se nota el cambio, no el salto. */
export const SALAS: Record<Clave | 'tuya', [pared: string, suelo: string]> = {
  entrada: ['#2f7763', '#1d4f41'],
  seguridad: ['#2a7867', '#1a4e42'],
  lacadas: ['#437f70', '#275347'],
  blanca: ['#478263', '#2a543f'],
  armario: ['#307765', '#1d4e42'],
  vestidor: ['#3a7c6a', '#225145'],
  castellana: ['#276e59', '#174839'],
  tuya: ['#2e7561', '#1c4d40'],
}
