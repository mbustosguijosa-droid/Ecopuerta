import cast from './fotos/puerta-castellana.webp'
import entr from './fotos/puerta-entrada-sapelli.webp'
import segu from './fotos/puerta-seguridad.webp'
import laca from './fotos/puertas-lacadas.webp'
import arma from './fotos/armario-empotrado.webp'
import vest from './fotos/vestidor.webp'
import hCast from './fotos/hoja-castellana.webp'
import hEntr from './fotos/hoja-entrada.webp'
import hSegu from './fotos/hoja-seguridad.webp'
import hLaca from './fotos/hoja-lacada.webp'
import hArma from './fotos/hoja-armario.webp'
import hVest from './fotos/hoja-vestidor.webp'

// Todo lo que cuenta la web se edita aquí.
export const CORREO = 'ecopuerta@me.com'
export const FACEBOOK = 'https://www.facebook.com/ecopuertafactory/'
export const INSTAGRAM = 'https://www.instagram.com/ecopuerta_me/'
export const carta = (asunto: string) => `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}`

export type Clave = 'castellana' | 'entrada' | 'seguridad' | 'lacadas' | 'armario' | 'vestidor'
export type Obra = {
  clave: Clave
  corto: string
  nombre: [string, string]
  texto: string
  detalles: [string, string][]
  foto: string
  w: number
  h: number
  alt: string
  hoja: string
}

// Para añadir un trabajo: su foto y la hoja recortada en src/fotos, y una entrada aquí.
export const OBRAS: Obra[] = [
  {
    clave: 'castellana', corto: 'Castellana', nombre: ['Puerta', 'castellana'],
    texto: 'Pino claro con los cuarterones en sapelli. En la foto está recién salida del taller, con las protecciones de embalar todavía puestas.',
    detalles: [['Dónde va', 'Entrada de casa'], ['Madera', 'Pino y sapelli'], ['Dibujo', '20 cuarterones'], ['Herraje', 'Cerradura dorada']],
    foto: cast, w: 736, h: 1600, alt: 'Puerta castellana de pino con cuarterones de sapelli, en el taller', hoja: hCast,
  },
  {
    clave: 'entrada', corto: 'Entrada en sapelli', nombre: ['Entrada', 'en sapelli'],
    texto: 'Puerta de piso con cuarterones y moldura, a juego con la madera del rellano. El pomo va en el centro, como en las puertas de siempre.',
    detalles: [['Dónde va', 'Entrada de piso'], ['Madera', 'Sapelli'], ['Dibujo', 'Cuarterones con moldura'], ['Herraje', 'Pomo, mirilla y cerradura dorados']],
    foto: entr, w: 1200, h: 1600, alt: 'Puerta de entrada en sapelli con cuarterones, pomo central y cerradura dorada', hoja: hEntr,
  },
  {
    clave: 'seguridad', corto: 'Seguridad', nombre: ['Puerta de', 'seguridad'],
    texto: 'Lisa por fuera, para que se vea la veta. El tirador largo de acero hace de asa y la fila de bisagras recorre todo el canto.',
    detalles: [['Dónde va', 'Entrada de casa'], ['Acabado', 'Nogal'], ['Dibujo', 'Lisa'], ['Herraje', 'Tirador, mirilla y cerradura de acero']],
    foto: segu, w: 1196, h: 1600, alt: 'Puerta de seguridad abierta, con acabado nogal y tirador largo de acero', hoja: hSegu,
  },
  {
    clave: 'lacadas', corto: 'Lacadas', nombre: ['Puertas', 'lacadas'],
    texto: 'Puertas de interior lacadas, con líneas fresadas en la hoja. La manilla negra es lo único que destaca.',
    detalles: [['Dónde va', 'Interior de la casa'], ['Acabado', 'Lacado claro'], ['Dibujo', 'Fresado en líneas'], ['Herraje', 'Manilla negra']],
    foto: laca, w: 1336, h: 1600, alt: 'Dos puertas de interior lacadas en claro con líneas fresadas y manilla negra', hoja: hLaca,
  },
  {
    clave: 'armario', corto: 'Armario', nombre: ['Armario', 'empotrado'],
    texto: 'Siete puertas que cubren la pared entera, de lado a lado. Con molduras clásicas y lacado claro, parece parte del salón.',
    detalles: [['Dónde va', 'De pared a pared'], ['Acabado', 'Lacado claro'], ['Dibujo', 'Molduras clásicas'], ['Puertas', 'Siete']],
    foto: arma, w: 1600, h: 1200, alt: 'Armario empotrado de siete puertas lacadas con molduras, en un salón', hoja: hArma,
  },
  {
    clave: 'vestidor', corto: 'Vestidor', nombre: ['Vestidor', 'con luz'],
    texto: 'En forma de U, con la cajonera en el centro, barras a los lados y la luz metida en los propios estantes.',
    detalles: [['Dónde va', 'Una habitación entera'], ['Forma', 'En U'], ['Dentro', 'Cajonera, barras y baldas'], ['Luz', 'Integrada']],
    foto: vest, w: 1200, h: 1600, alt: 'Vestidor en U con cajonera central, barras de colgar y luz integrada', hoja: hVest,
  },
]
// Orden de la galería: empieza por lo que más preguntan
const ORDEN: Clave[] = ['entrada', 'lacadas', 'seguridad', 'armario', 'vestidor', 'castellana']
OBRAS.sort((a, b) => ORDEN.indexOf(a.clave) - ORDEN.indexOf(b.clave))
export const obra = (c: Clave) => OBRAS.find((o) => o.clave === c)!

/** Lo que se puede preguntar. `palabras` va sin tildes y en minúscula. */
export const HACEMOS: { nombre: string; palabras: string; texto: string; ver?: Clave }[] = [
  { nombre: 'puertas de entrada', palabras: 'puerta madera entrada calle casa piso principal exterior portal sapelli pino pomo cuarterones', texto: 'A tu medida, con la madera, el dibujo y los herrajes que elijas.', ver: 'entrada' },
  { nombre: 'puertas castellanas', palabras: 'puerta madera castellana rustica cuarteron cuarterones pino sapelli clasica', texto: 'Con sus cuarterones, en una madera o combinando dos.', ver: 'castellana' },
  { nombre: 'puertas de seguridad', palabras: 'puerta seguridad blindada acorazada cerradura robo nogal', texto: 'Con el acabado de madera que pida tu entrada.', ver: 'seguridad' },
  { nombre: 'puertas de interior', palabras: 'puerta madera interior habitacion pasillo cuarto lacada lacadas blanca blancas fresada bano dormitorio salon cocina', texto: 'Lacadas o en madera, montadas con su manilla.', ver: 'lacadas' },
  { nombre: 'armarios empotrados', palabras: 'armario empotrado ropero pared almacenaje', texto: 'Medimos el hueco y lo aprovechamos entero.', ver: 'armario' },
  { nombre: 'vestidores', palabras: 'vestidor walk in closet zapatero cajonera ropa barras', texto: 'Con sus cajones, barras, baldas y luz.', ver: 'vestidor' },
  { nombre: 'carpintería de PVC', palabras: 'pvc carpinteria plastico', texto: 'También trabajamos el PVC. Escríbenos con el hueco y te decimos.' },
  { nombre: 'carpintería de aluminio', palabras: 'aluminio carpinteria metal', texto: 'También trabajamos el aluminio. Escríbenos con el hueco y te decimos.' },
  { nombre: 'herrajes', palabras: 'herraje herrajes pomo manilla tirador bisagra bisagras cerradura mirilla', texto: 'Pomos, manillas, tiradores, bisagras y cerraduras para tu puerta.' },
  { nombre: 'barnizado', palabras: 'puerta madera armario barniz barnizar barnizado lacar lacado acabado proteger', texto: 'Damos el barniz o el lacado en nuestro taller.' },
  { nombre: 'montaje', palabras: 'puerta armario montaje montar instalacion instalar colocar colocacion poner', texto: 'La colocamos nosotros mismos.' },
]
