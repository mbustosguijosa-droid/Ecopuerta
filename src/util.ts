import { useEffect, useState } from 'react'

export const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
export const tramo = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const irA = (id: string) => {
  const e = document.getElementById(id)
  e?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' })
  e?.focus({ preventScroll: true })
}
/** `inert` para React 18, que aún no lo conoce */
export const inerte = (si: boolean) => (si ? { inert: '' } : {}) as object
/** Si la pantalla cumple una condición de CSS, al momento */
export const useMedia = (q: string) => {
  const [si, setSi] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const mira = () => setSi(m.matches)
    mira()
    m.addEventListener('change', mira)
    return () => m.removeEventListener('change', mira)
  }, [q])
  return si
}
