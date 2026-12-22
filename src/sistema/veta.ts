import { ACABADOS, type NombreAcabado } from '../puerta/acabados'
import pino from '../puerta/tex/pino.webp'
import sapelli from '../puerta/tex/sapelli.webp'
import nogal from '../puerta/tex/nogal.webp'

const VETA: Partial<Record<NombreAcabado, string>> = { pino, sapelli, nogal }
/** El fondo de una muestra, por si hace falta fuera del selector */
export const fondoAcabado = (n: NombreAcabado) =>
  VETA[n] ? `url(${VETA[n]}) 50% 32%/210% auto` : `linear-gradient(100deg,${ACABADOS[n].a} 40%,${ACABADOS[n].b})`
