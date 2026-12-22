import * as THREE from 'three'

/**
 * Reparte las caras de cada pieza en una sola lámina, para guardar en ella la luz ya calculada.
 * Lo usan la web y el guion que hornea en Blender: como el reparto sale siempre igual, basta con enviar la imagen.
 */
export type Pieza = {
  g: THREE.BufferGeometry
  /** Puntos de luz por metro */
  d: number
  /** Todas las caras se proyectan de frente, como una pared con sus juntas */
  llana?: boolean
  /** Conserva su propio reparto (0..1), con este tamaño en puntos */
  propio?: [number, number]
  /** Caras que se ven, de seis: +x -x +y -y +z -z. Las demás ocupan casi nada */
  ve?: string
}
export const LAMINA = 1024
const EJES = ['x', 'y', 'z'] as const
// Cada navegador redondea los senos a su manera en la última cifra. Con estas holguras el reparto no cambia por eso
const HOLGURA = 0.013
const puntos = (m: number) => Math.max(2, Math.ceil(m - HOLGURA))
const HUECO = 2 // puntos de margen alrededor de cada cara

export function lamina(piezas: Pieza[]) {
  type Cara = { g: THREE.BufferGeometry; v: number[]; de: (i: number) => [number, number]; w: number; h: number; x: number; y: number }
  const caras: Cara[] = []
  for (const q of piezas) {
    const { position: p, normal: n } = q.g.attributes
    q.g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2))
    if (q.propio) {
      const uv = q.g.attributes.uv
      caras.push({ g: q.g, v: Array.from({ length: p.count }, (_, i) => i), de: (i) => [uv.getX(i), uv.getY(i)], w: q.propio[0], h: q.propio[1], x: 0, y: 0 })
      continue
    }
    const lados = new Map<string, number[]>()
    for (let i = 0; i < p.count; i += 3) {
      const s = [0, 1, 2].map((k) => n.getComponent(i, k) + n.getComponent(i + 1, k) + n.getComponent(i + 2, k))
      const e = q.llana ? 2 : [0, 1, 2].reduce((a, k) => (Math.abs(s[k]) > Math.abs(s[a]) + HOLGURA ? k : a), 0)
      const c = (q.llana || s[e] > 0 ? '+' : '-') + EJES[e]
      lados.set(c, [...(lados.get(c) ?? []), i, i + 1, i + 2])
    }
    for (const [c, v] of lados) {
      const e = EJES.indexOf(c[1] as 'x')
      const [a, b] = e === 0 ? [2, 1] : e === 1 ? [0, 2] : [0, 1]
      const m = [Infinity, Infinity, -Infinity, -Infinity]
      for (const i of v) {
        const [s, t] = [p.getComponent(i, a), p.getComponent(i, b)]
        m[0] = Math.min(m[0], s); m[1] = Math.min(m[1], t); m[2] = Math.max(m[2], s); m[3] = Math.max(m[3], t)
      }
      const d = q.ve && !q.ve.includes(c) ? 5 : q.d
      const [w, h] = [Math.max(1e-6, m[2] - m[0]), Math.max(1e-6, m[3] - m[1])]
      caras.push({ g: q.g, v, de: (i) => [(p.getComponent(i, a) - m[0]) / w, (p.getComponent(i, b) - m[1]) / h], w: puntos(w * d), h: puntos(h * d), x: 0, y: 0 })
    }
  }
  // En estantes, de la cara más alta a la más baja
  let x = 0, y = 0, alto = 0
  for (const c of [...caras].sort((a, b) => b.h - a.h || b.w - a.w)) {
    if (x + c.w + HUECO * 2 > LAMINA) {
      x = 0
      y += alto
      alto = 0
    }
    c.x = x + HUECO
    c.y = y + HUECO
    x += c.w + HUECO * 2
    alto = Math.max(alto, c.h + HUECO * 2)
  }
  const H = Math.ceil((y + alto) / 4) * 4
  for (const c of caras) {
    const uv = c.g.attributes.uv1
    // Medio punto hacia dentro: al ampliar no entra la cara de al lado
    for (const i of c.v) {
      const [s, t] = c.de(i)
      uv.setXY(i, (c.x + 0.5 + s * (c.w - 1)) / LAMINA, (c.y + 0.5 + t * (c.h - 1)) / H)
    }
  }
  return [LAMINA, H] as const
}
