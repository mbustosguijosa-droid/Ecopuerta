/** Lo que el mundo cuenta de sí mismo a quien quiera medirlo. Escribir aquí no cuesta nada si nadie mira. */
export type Datos = {
  /** Nivel de calidad: 0 el más ligero */
  nivel: number
  niveles: number
  /** Milisegundos de JavaScript del último fotograma */
  js: number
}
export const canal: { datos: Datos | null } = { datos: null }
