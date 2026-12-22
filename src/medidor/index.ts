// El medidor de fluidez no se carga hasta que alguien lo pide:
//  - con ?fps en la dirección
//  - pulsando la tecla F tres veces seguidas (fuera de un campo de texto)
//  - dejando el dedo o el ratón dos segundos sobre el logotipo
let quitar: (() => void) | null = null
let abriendo = false
async function alterna() {
  if (abriendo) return
  if (quitar) {
    quitar()
    quitar = null
    return
  }
  abriendo = true
  const { abrir } = await import('./panel')
  abriendo = false
  quitar = abrir(() => { quitar = null })
}

export function vigila() {
  if (new URLSearchParams(location.search).has('fps')) alterna()
  let veces: number[] = []
  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]')) return
    if (e.key.toLowerCase() !== 'f' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) {
      veces = []
      return
    }
    // Margen amplio: en un aparato atascado las pulsaciones llegan tarde
    veces = [...veces.filter((t) => e.timeStamp - t < 5000), e.timeStamp]
    if (veces.length < 3) return
    veces = []
    alterna()
  })
  let t = 0
  addEventListener('pointerdown', (e) => {
    clearTimeout(t)
    // Por la posición y no por el destino: en la portada el logotipo deja pasar el puntero
    const en = [...document.querySelectorAll('.portada-marca,.s-marca')].some((q) => {
      const r = q.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
    if (en) t = window.setTimeout(alterna, 2000)
  }, { passive: true })
  for (const q of ['pointerup', 'pointercancel', 'scroll'] as const) addEventListener(q, () => clearTimeout(t), { passive: true })
}
