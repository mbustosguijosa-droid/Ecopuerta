// Datos de la empresa — editar aquí para actualizar toda la web.
export type Photo = { src: string; alt: string; title: string }

export const CONTACT_EMAIL = 'ecopuerta@me.com'
export const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  'Solicitud de presupuesto · Ecopuerta Factory',
)}`
export const FACEBOOK_URL = 'https://www.facebook.com/ecopuertafactory/'
export const INSTAGRAM_URL = 'https://www.instagram.com/ecopuerta_me/'

// ---------- Fotos ----------
// Para añadir fotos: copiarlas en /public/img y añadirlas a la lista que toque.
export const PHOTOS = {
  puertasLacadas: { src: '/img/puertas-lacadas.webp', title: 'Puertas lacadas con fresado', alt: 'Dos puertas de interior lacadas en blanco con fresados horizontales' },
  vestidor: { src: '/img/vestidor.webp', title: 'Vestidor en U con luz integrada', alt: 'Vestidor en U con iluminación LED, cajonera central y barras de colgar' },
  armario: { src: '/img/armario-empotrado.webp', title: 'Armario empotrado clásico', alt: 'Armario empotrado de siete puertas lacadas en blanco con molduras clásicas' },
  seguridad: { src: '/img/puerta-seguridad.webp', title: 'Puerta de seguridad acabado nogal', alt: 'Puerta de seguridad con acabado madera, tirador largo de acero y bisagras reforzadas' },
  castellana: { src: '/img/puerta-castellana.webp', title: 'Puerta castellana de pino y sapelli', alt: 'Puerta castellana de pino con cuarterones de sapelli, recién salida del taller' },
  entradaSapelli: { src: '/img/puerta-entrada-sapelli.webp', title: 'Puerta de entrada en sapelli', alt: 'Puerta de entrada en sapelli con cuarterones, pomo central y cerradura de seguridad dorada' },
} satisfies Record<string, Photo>

// ---------- Fondo de la portada (paisaje con mariposas) ----------
export const HERO_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260619_191346_9d19d66e-86a4-47f7-8dc6-712c1788c3b2.mp4'

// ---------- Taller ----------
export const ADDRESS = {
  street: 'Calle Jorge Manrique',
  area: 'Polígono El Laurel',
  city: '45960 Chozas de Canales (Toledo)',
}
export const MAPS_QUERY = 'Calle Jorge Manrique, Polígono El Laurel, 45960 Chozas de Canales, Toledo'

// ---------- Servicios, con sus trabajos ----------
// Para añadir un trabajo: foto en /public/img, entrada en PHOTOS y nombre en `photos`.
export const SERVICES = [
  {
    key: 'puertas',
    title: 'Puertas personalizadas',
    body: 'La puerta de tu casa, diseñada contigo. Tú eliges el dibujo, la madera, el barniz y los herrajes, y nosotros la hacemos a mano.',
    photos: [PHOTOS.entradaSapelli, PHOTOS.castellana],
    quoteType: 'Puerta de entrada / seguridad',
  },
  {
    key: 'armarios',
    title: 'Armarios y vestidores',
    body: 'Medimos el hueco y lo aprovechamos entero, sea un armario empotrado o un vestidor con cajones y luz integrada.',
    photos: [PHOTOS.vestidor, PHOTOS.armario],
    quoteType: 'Armario o vestidor',
  },
  {
    key: 'hogar',
    title: 'Puertas para el hogar',
    body: 'Puertas de interior lacadas o en madera, y puertas de seguridad para la entrada. Con sus herrajes y montadas por nosotros.',
    photos: [PHOTOS.puertasLacadas, PHOTOS.seguridad],
    quoteType: 'Puertas de interior',
  },
] as const satisfies readonly { key: string; title: string; body: string; photos: readonly Photo[]; quoteType: string }[]

// ---------- Formulario de presupuesto ----------
export const QUOTE_TYPES = [
  'Puertas de interior',
  'Puerta de entrada / seguridad',
  'Armario o vestidor',
  'Cerramientos PVC / aluminio',
  'Otro',
]

export type Peticion = { tipo: string; mensaje?: string }

/** Marca una opción en el formulario y, si hace falta, escribe el mensaje. */
export function pedirPresupuesto(p: Peticion) {
  window.dispatchEvent(new CustomEvent<Peticion>('ecopuerta:peticion', { detail: p }))
}
