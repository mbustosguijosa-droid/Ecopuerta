/**
 * Decide a qué nitidez se dibuja. Primero se mide la gráfica con la escena real antes de enseñarla;
 * después se vigilan los fotogramas de verdad y, si hace falta, se corrige una vez, sin vaivenes.
 */
const META = 9 // ms de gráfica por fotograma: deja sitio al resto de la página a 60 por segundo
const JUSTO = 1000 / 60

export function calidad(movil: boolean, blanda: boolean) {
  const tope = Math.min(devicePixelRatio, movil ? 1.75 : 2)
  // De menos a más. Por debajo de 1 solo si no hay tarjeta gráfica y dibuja el procesador
  const niveles = [...(blanda ? [0.5, 0.65, 0.8] : []), 1, 1.25, 1.5, 1.75, 2].filter((q) => q < tope).concat(tope)
  let n = niveles.length - 1
  let techo = n
  // Para medir en igualdad de condiciones: ?nitidez=1 la deja fija
  const fija = Number(new URLSearchParams(location.search).get('nitidez'))
  if (fija > 0) {
    niveles.splice(0, niveles.length, Math.min(3, fija))
    n = techo = 0
  }
  const ms: number[] = []
  let era = 0
  let prueba = 0 // lo que se tardaba antes de bajar, para ver si ha servido
  let sobrado = 0 // tandas seguidas sin perder un fotograma
  let subida = false
  return {
    blanda,
    fija: fija > 0,
    /** Puntos de verdad de la pantalla, para el fotograma definitivo: hasta 3, mientras quepan en la memoria */
    densidad(area: number) {
      if (fija > 0) return niveles[n]
      const memoria = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
      const cabe = (movil ? 5e6 : 9.5e6) * (memoria < 4 ? 0.6 : 1)
      return Math.max(Math.min(1, devicePixelRatio), Math.min(devicePixelRatio, 3, Math.sqrt(cabe / area)))
    },
    get dpr() { return niveles[n] },
    get nivel() { return n },
    get niveles() { return niveles.length },
    /** Coste medido: `fijo` por fotograma y `punto` por cada millón de píxeles, para `area` píxeles de página. */
    elige(fijo: number, punto: number, area: number) {
      const cuesta = (k: number) => fijo + (punto * area * niveles[k] ** 2) / 1e6
      let k = niveles.length - 1
      // Una medida aislada no basta para bajar de 1: haría borrosa la portada por un tropiezo
      while (k > 0 && cuesta(k) > (niveles[k] > 1 ? META : META * 2.2)) k--
      n = k
    },
    olvida() { ms.length = 0 },
    /** Un fotograma seguido de otro. Dice si conviene cambiar de nitidez en cuanto se pueda. */
    cuenta(q: number): 'sube' | 'baja' | false {
      if (q > 250 || ms.push(q) < 24) return false
      const m = [...ms].sort((a, b) => a - b)[12]
      ms.length = 0
      if (prueba) {
        // Bajar no ha ayudado: el freno no está en los píxeles (ahorro de energía, otra pestaña). Se deja como estaba
        const sirvio = m < prueba * 0.9
        prueba = 0
        if (!sirvio) {
          n = era
          techo = -1
          return 'sube'
        }
        techo = era - 1
      }
      if (techo < 0) return false
      if (m < JUSTO * 1.12) {
        // Va sobrado: se prueba un escalón más, porque una gráfica en reposo mide peor de lo que es
        subida = false
        if (++sobrado < 2 || n >= techo) return false
        sobrado = 0
        subida = true
        n++
        return 'sube'
      }
      sobrado = 0
      if (m < JUSTO * 1.35 || !n) return false
      if (subida) {
        // Era demasiado: vuelta al de antes, y ahí se queda el techo
        subida = false
        techo = --n
        return 'baja'
      }
      prueba = m
      era = n
      // De un solo salto hasta donde debería caber, en vez de escalón a escalón
      const cabe = niveles[n] * Math.sqrt((JUSTO * 1.05) / m)
      let k = n - 1
      while (k > 0 && niveles[k] > cabe) k--
      n = k
      return 'baja'
    },
  }
}
