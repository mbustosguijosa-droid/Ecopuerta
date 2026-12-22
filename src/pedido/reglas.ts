import { COMO_LA_FOTO } from '../mundo/fila.ts'
import type { NombreAcabado } from '../puerta/acabados'
import type { Diseno, Herraje, Modelo, Tirador } from './tipos'

/*
 * PROVISIONAL. NADA DE ESTE ARCHIVO LO HA CONFIRMADO EL TALLER.
 * Los límites, los acabados y las combinaciones son valores de trabajo para poder construir el configurador.
 * Cuando el taller los revise: se corrigen aquí, se pone `confirmado: true`, se cambia `version` y se copian
 * al servidor con `node scripts/pedidos-prueba.mjs --reglas` (ver docs/pedidos.md).
 * Mientras `confirmado` sea false, todo envío es de prueba y la ficha sale con PRUEBA, NO FABRICAR.
 */

export type Medida = { min: number; max: number; paso: number }
export type ReglaModelo = {
  nombre: string
  ancho: Medida
  alto: Medida
  /** null: el dibujo es fijo y las filas son siempre las de `partida` */
  filas: { min: number; max: number; de: 'filas de cuarterones' | 'parejas de cuarterones' | 'tramos entre líneas'; altoPorFila: number } | null
  /** Cómo se dice el dibujo cuando es fijo */
  fijo?: string
  marco: NombreAcabado[]
  /** null: de una sola pieza, el panel va como el marco */
  panel: NombreAcabado[] | null
  /** Qué parte de la puerta es cada una, de la que más se ve a la que menos */
  partes: ['marco' | 'panel', string][]
  tiradores: Tirador[]
  herrajes: Herraje[]
  mirilla: boolean
  /** Por qué no se puede elegir lo que falta en las listas de arriba */
  porque: { acabado?: string; tirador?: string; mirilla?: string }
  /** Cómo empieza: igual que en la galería, para que no salte al abrir */
  partida: Diseno
}
/** Combinación que no se puede hacer. Se cumple si se dan todas las condiciones. */
export type Imposible = {
  modelos?: Modelo[]
  tirador?: Tirador
  altoMenorQue?: number
  anchoMenorQue?: number
  /** Dónde se enseña el aviso */
  campo: 'tirador'
  texto: string
}
export type Reglas = { version: string; confirmado: boolean; modelos: Record<Modelo, ReglaModelo>; imposibles: Imposible[] }

export const MADERAS: NombreAcabado[] = ['pino', 'roble', 'sapelliclaro', 'sapelli', 'nogal', 'nogaloscuro']
const LACADOS: NombreAcabado[] = ['blanco', 'hueso', 'gris', 'verde', 'azul']
const TODOS = [...MADERAS, ...LACADOS]
const METALES: Herraje[] = ['laton', 'acero', 'negro']
const m = (min: number, max: number): Medida => ({ min, max, paso: 1 })

export const REGLAS: Reglas = {
  version: 'provisional-1',
  confirmado: false,
  modelos: {
    entrada: {
      nombre: 'Entrada', ancho: m(700, 1000), alto: m(1900, 2400), filas: { min: 2, max: 4, de: 'parejas de cuarterones', altoPorFila: 475 },
      marco: TODOS, panel: TODOS, partes: [['marco', 'La puerta'], ['panel', 'El zócalo y el listón']], tiradores: ['pomo', 'manilla', 'barra'], herrajes: METALES, mirilla: true, porque: {},
      partida: COMO_LA_FOTO.entrada,
    },
    seguridad: {
      nombre: 'Seguridad', ancho: m(750, 1000), alto: m(1950, 2300), filas: null, fijo: 'Lisa, sin filas',
      marco: TODOS, panel: TODOS, partes: [['panel', 'La cara'], ['marco', 'El canto']], tiradores: ['barra', 'pomo', 'manilla'], herrajes: METALES, mirilla: true, porque: {},
      partida: COMO_LA_FOTO.seguridad,
    },
    lacadas: {
      nombre: 'Lacada con líneas', ancho: m(525, 925), alto: m(1800, 2400), filas: { min: 3, max: 7, de: 'tramos entre líneas', altoPorFila: 300 },
      marco: LACADOS, panel: null, partes: [['marco', 'Toda la puerta']], tiradores: ['manilla', 'pomo'], herrajes: METALES, mirilla: false,
      porque: { acabado: 'Esta puerta va lacada. Para ver la veta, elige otro diseño.', tirador: 'La barra es para puertas de entrada.', mirilla: 'La mirilla es para puertas de entrada.' },
      partida: COMO_LA_FOTO.lacadas,
    },
    blanca: {
      nombre: 'Con molduras', ancho: m(600, 925), alto: m(1900, 2400), filas: null, fijo: 'Cuatro paños con moldura',
      marco: LACADOS, panel: null, partes: [['marco', 'Toda la puerta']], tiradores: ['manilla', 'pomo'], herrajes: METALES, mirilla: false,
      porque: { acabado: 'Esta puerta va lacada. Para ver la veta, elige otro diseño.', tirador: 'La barra es para puertas de entrada.', mirilla: 'La mirilla es para puertas de entrada.' },
      partida: COMO_LA_FOTO.blanca,
    },
    castellana: {
      nombre: 'Castellana', ancho: m(700, 1000), alto: m(1900, 2400), filas: { min: 5, max: 9, de: 'filas de cuarterones', altoPorFila: 240 },
      marco: MADERAS, panel: MADERAS, partes: [['marco', 'El marco'], ['panel', 'Los cuarterones']], tiradores: ['pomo', 'manilla'], herrajes: METALES, mirilla: true,
      porque: { acabado: 'La castellana va en madera vista. Para lacarla, elige otro diseño.', tirador: 'La barra taparía los cuarterones.' },
      partida: COMO_LA_FOTO.castellana,
    },
  },
  imposibles: [
    { tirador: 'barra', altoMenorQue: 2000, campo: 'tirador', texto: 'La barra necesita una hoja de 2000 mm de alto o más.' },
    { tirador: 'barra', anchoMenorQue: 750, campo: 'tirador', texto: 'La barra necesita una hoja de 750 mm de ancho o más.' },
  ],
}

export const MODELOS = Object.keys(REGLAS.modelos) as Modelo[]
/** Todo lo que se enseña, se pueda elegir o no en cada modelo. Sirve además para comprobar lo que llega de fuera. */
export const ACABADOS_WEB = TODOS
export const TIRADORES: Tirador[] = ['manilla', 'pomo', 'barra']
export const HERRAJES = METALES

export const NOMBRE_ACABADO: Partial<Record<NombreAcabado, string>> = {
  pino: 'Pino', roble: 'Roble', sapelliclaro: 'Sapelli claro', sapelli: 'Sapelli', nogal: 'Nogal', nogaloscuro: 'Nogal oscuro',
  blanco: 'Lacado blanco', hueso: 'Lacado hueso', gris: 'Lacado gris', verde: 'Lacado verde', azul: 'Lacado azul',
}
export const nombreAcabado = (n: NombreAcabado) => NOMBRE_ACABADO[n] ?? n
export const NOMBRE_TIRADOR: Record<Tirador, string> = { manilla: 'Manilla', pomo: 'Pomo', barra: 'Barra larga' }
export const NOMBRE_HERRAJE: Record<Herraje, string> = { laton: 'Latón', acero: 'Acero', negro: 'Negro' }
export const NOMBRE_MANO = { izquierda: 'A la izquierda', derecha: 'A la derecha' } as const
