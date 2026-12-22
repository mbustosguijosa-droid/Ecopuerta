/** El ritmo de toda la web, en CSS y en la escena 3D. Una hoja arranca despacio por su peso, corre y se posa. */
export const GESTO = 180
export const HOJA = 520
export const PASO = 1100

/** Curva de Bézier como la de CSS, para usarla en three.js */
function curva(x1: number, y1: number, x2: number, y2: number) {
  const b = (t: number, p: number, q: number) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2
      if (b(m, x1, x2) < x) lo = m
      else hi = m
    }
    return b((lo + hi) / 2, y1, y2)
  }
}
export const abrir = curva(0.3, 0.04, 0.1, 1)
export const cerrar = curva(0.55, 0, 0.25, 1)
/** Se pasa un poco y vuelve: manilla y cerrojo */
export const encaje = curva(0.3, 1.4, 0.5, 1)

export const ABRIR = 'cubic-bezier(.3,.04,.1,1)'
export const CERRAR = 'cubic-bezier(.55,0,.25,1)'
