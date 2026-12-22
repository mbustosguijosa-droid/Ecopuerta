import type { NombreAcabado } from '../puerta/acabados'

/** Los modelos que se pueden configurar. */
export type Modelo = 'entrada' | 'seguridad' | 'lacadas' | 'blanca' | 'castellana'
export type Herraje = 'laton' | 'acero' | 'negro'
export type Tirador = 'manilla' | 'pomo' | 'barra'

/** Una puerta sin ambigüedades. Las medidas son de la hoja, en milímetros enteros. */
export type Diseno = {
  modelo: Modelo
  ancho: number
  alto: number
  /** Bastidor (montantes y travesaños) */
  marco: NombreAcabado
  /** Cuarterones o paños; igual que `marco` si el modelo es de una sola pieza */
  panel: NombreAcabado
  /** Filas de cuarterones o de fresado; solo cuenta en los modelos que las tienen */
  filas: number
  /** Dónde están las bisagras, vista desde el lado hacia el que se abre */
  mano: 'izquierda' | 'derecha'
  tirador: Tirador
  herraje: Herraje
  mirilla: boolean
}
