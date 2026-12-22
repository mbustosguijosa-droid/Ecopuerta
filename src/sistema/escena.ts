import type { Clave } from '../datos'

/*
 * Colores de la escena 3D.
 *
 * Intención: fuera está anocheciendo y la única luz cálida es la que sale por la puerta. Al cruzar,
 * esa luz pasa a estar delante, arriba a la izquierda, y cae sobre la madera. Las paredes son siempre
 * petróleo, el color opuesto a la madera, para que pino, sapelli, nogal y lacado brillen sin saturarlos.
 * El fondo nunca compite: sin molduras marcadas, sin riel dorado, sin tablas; solo caída de luz.
 *
 * El texto va en blanco sobre la pared: en la zona del texto la pared iluminada no debe pasar de #37788c.
 */

/** Fachada al anochecer */
export const PARED_FUERA = '#0f3c4b'
export const SUELO_FUERA = '#0a303d'
/** Lo que se ve por la rendija y el color de la luz principal de dentro */
export const LUZ_DENTRO = '#ffc19a'

/** Principal: cálida y blanda, desde arriba a la izquierda. Relleno: cielo petróleo, muy bajo. */
export const LUZ_PRINCIPAL = '#ffe6d2'
export const LUZ_RELLENO = '#9cc6d6'
/** Color de la sombra en paredes y suelo: petróleo hondo, nunca negro */
export const SOMBRA = '#052029'

/** Pared y suelo con cada puerta delante. Todos entre 218 y 232 grados de tono: se nota el cambio, no el salto. */
export const SALAS: Record<Clave | 'tuya', [pared: string, suelo: string]> = {
  entrada: ['#205d6c', '#0d4755'],
  seguridad: ['#2a6375', '#194d5e'],
  lacadas: ['#1c5468', '#093f51'],
  blanca: ['#255b72', '#13465a'],
  armario: ['#21556d', '#0f4055'],
  vestidor: ['#245a6f', '#124557'],
  castellana: ['#145163', '#003c4c'],
  tuya: ['#1b5668', '#0c4252'],
}
