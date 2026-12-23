/**
 * Decide a qué nitidez se dibuja. Primero se mide la gráfica con la escena real antes de enseñarla;
 * después se vigilan los fotogramas de verdad y, si hace falta, se corrige una vez, con todo quieto y sin vaivenes.
 */
const META = 9 // ms de gráfica por fotograma: deja sitio al resto de la página a 60 por segundo
const JUSTO = 1000 / 60

/** Una escala de menos a más, y en qué escalón está */
function escala(pasos: number[], limite: (q: number) => number) {
  let n = pasos.length - 1
  let techo = n
  const ms: number[] = []
  let era = 0
  let prueba = 0 // lo que se tardaba antes de bajar, para ver si ha servido
  let sobrado = 0 // tandas seguidas sin perder un fotograma
  let subida = false
  return {
    get dpr() { return pasos[n] },
    get tope() { return pasos[pasos.length - 1] },
    get nivel() { return n },
    get niveles() { return pasos.length },
    /** El escalón más alto que cabe, según lo que se ha medido que cuesta cada uno, en ms */
    elige(cuesta: (q: number) => number) {
      let k = pasos.length - 1
      while (k > 0 && cuesta(pasos[k]) > limite(pasos[k])) k--
      n = k
    },
    olvida() { ms.length = 0 },
    /** Un fotograma seguido de otro. Dice si conviene cambiar de nitidez en cuanto se pueda. */
    cuenta(q: number): boolean {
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
          return true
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
        return true
      }
      sobrado = 0
      if (m < JUSTO * 1.35 || !n) return false
      if (subida) {
        // Era demasiado: vuelta al de antes, y ahí se queda el techo
        subida = false
        techo = --n
        return true
      }
      prueba = m
      era = n
      // De un solo salto hasta donde debería caber, en vez de escalón a escalón
      const cabe = pasos[n] * Math.sqrt((JUSTO * 1.05) / m)
      let k = n - 1
      while (k > 0 && pasos[k] > cabe) k--
      n = k
      return true
    },
  }
}

export function calidad(movil: boolean, blanda: boolean) {
  // Para medir en igualdad de condiciones: ?nitidez=1 la deja fija
  const pide = Number(new URLSearchParams(location.search).get('nitidez'))
  const fija = pide > 0 ? Math.min(3, pide) : 0
  // De menos a más. Por debajo de 1 solo si no hay tarjeta gráfica y dibuja el procesador
  const niveles = (tope: number) => {
    const t = Math.min(devicePixelRatio, tope)
    return fija ? [fija] : [...(blanda ? [0.5, 0.65, 0.8] : []), 1, 1.25, 1.5, 1.75, 2].filter((q) => q < t).concat(t)
  }
  return {
    blanda,
    fija: fija > 0,
    /** Puntos de verdad de la pantalla, para el fotograma definitivo: hasta 3, mientras quepan en la memoria */
    densidad(area: number) {
      if (fija) return fija
      const memoria = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
      const cabe = (movil ? 5e6 : 9.5e6) * (memoria < 4 ? 0.6 : 1)
      return Math.max(Math.min(1, devicePixelRatio), Math.min(devicePixelRatio, 3, Math.sqrt(cabe / area)))
    },
    /**
     * La portada y el cruce, el momento más cargado. Una medida aislada no basta para bajar de 1: haría borrosa la
     * portada por un tropiezo
     */
    cruce: escala(niveles(movil ? 1.75 : 2), (q) => (q > 1 ? META : META * 2.2)),
    /**
     * La galería y el configurador, que cuestan menos. Aquí la puerta es lo que se viene a ver: se apura más el tiempo
     * antes de quitarle nitidez. Por una medida no baja de vez y cuarto: solo si luego, de verdad, no llega
     */
    sala: escala(niveles(movil ? 2.5 : 2), (q) => (q > 1.5 ? META * 1.4 : q > 1.25 || blanda ? META * 1.65 : Infinity)),
  }
}
