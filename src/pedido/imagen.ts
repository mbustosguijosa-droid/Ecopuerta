/** Foto de la puerta que viaja con el pedido. Es opcional: el alzado se dibuja siempre. */
export const TOPE_IMAGEN = 400_000 // bytes
const FORMA = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/

/** Devuelve la misma imagen si de verdad es JPEG, PNG o WebP y no pesa de más; si no, null. */
export function leerImagen(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > TOPE_IMAGEN * 1.4) return null
  const m = FORMA.exec(x)
  if (!m || m[2].length % 4 || m[2].length * 0.75 > TOPE_IMAGEN) return null
  let b: string
  try { b = atob(m[2].slice(0, 64)) } catch { return null }
  const bien = m[1] === 'jpeg' ? b.startsWith('\xff\xd8\xff') : m[1] === 'png' ? b.startsWith('\x89PNG\r\n\x1a\n') : b.startsWith('RIFF') && b.slice(8, 12) === 'WEBP'
  return bien ? x : null
}
