/** Un acabado: dos colores que se mezclan según la veta (pino, sapelli o nogal) y lo que brilla. */
export type Acabado = { a: string; b: string; v: [number, number, number]; r: number }
const PINO: [number, number, number] = [1, 0, 0]
const SAPE: [number, number, number] = [0, 1, 0]
const NOGA: [number, number, number] = [0, 0, 1]

export const ACABADOS = {
  pino: { a: '#f2c987', b: '#b9742f', v: PINO, r: 0.36 },
  sapelli: { a: '#8f4c30', b: '#42190f', v: SAPE, r: 0.32 },
  sapelliclaro: { a: '#a9663a', b: '#632f17', v: SAPE, r: 0.32 },
  nogal: { a: '#8e6443', b: '#3e2417', v: NOGA, r: 0.4 },
  roble: { a: '#d3a062', b: '#8f5c2a', v: PINO, r: 0.42 },
  nogaloscuro: { a: '#5b4334', b: '#251914', v: NOGA, r: 0.5 },
  crudo: { a: '#ead3ac', b: '#c9a26c', v: PINO, r: 0.86 },
  crudorojo: { a: '#c99a78', b: '#9a6648', v: SAPE, r: 0.88 },
  gris: { a: '#cfcaca', b: '#c8c2c3', v: SAPE, r: 0.42 },
  hueso: { a: '#ece7da', b: '#e6e0d1', v: SAPE, r: 0.4 },
  blanco: { a: '#f4f4f1', b: '#efefeb', v: SAPE, r: 0.34 },
  verde: { a: '#1d6b4a', b: '#17593d', v: SAPE, r: 0.34 },
  azul: { a: '#27507f', b: '#1f426b', v: SAPE, r: 0.34 },
} satisfies Record<string, Acabado>
export type NombreAcabado = keyof typeof ACABADOS

/** Los que puede probar quien visita la web */
export const MUESTRAS: { id: NombreAcabado; n: string }[] = [
  { id: 'pino', n: 'Pino' },
  { id: 'sapelli', n: 'Sapelli' },
  { id: 'nogal', n: 'Nogal' },
  { id: 'blanco', n: 'Lacado blanco' },
  { id: 'verde', n: 'Lacado verde' },
  { id: 'azul', n: 'Lacado azul' },
]
