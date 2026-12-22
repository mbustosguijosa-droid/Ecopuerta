import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Boton } from '../sistema'
import type { Mundo } from '../mundo/api'
import Configurador from './Configurador.tsx'
import { leerEnlace } from './diseno.ts'
import { MODELOS } from './reglas.ts'
import type { Modelo } from './tipos'

// Página de desarrollo: configurador.html?modelo=castellana ; con &real usa la escena 3D
const q = new URLSearchParams(location.search)
const pedido = q.get('modelo') as Modelo
const inicial = leerEnlace(location.hash)?.d.modelo ?? (MODELOS.includes(pedido) ? pedido : 'entrada')

export function Pagina({ mundo }: { mundo: Mundo }) {
  const [abierto, setAbierto] = useState(true)
  return abierto ? <Configurador mundo={mundo} inicial={inicial} cerrar={() => setAbierto(false)} /> : (
    <div data-tono="escena" style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center' }}><Boton onClick={() => setAbierto(true)}>Haz tu puerta</Boton></div>
  )
}

async function empieza() {
  const caja = document.getElementById('mundo')!
  let mundo: Mundo
  if (q.has('real')) {
    const c = document.createElement('canvas')
    c.style.cssText = 'width:100%;height:100%;display:block'
    caja.append(c)
    const { crearMundo } = await import('../mundo/mundo')
    mundo = await crearMundo(c, () => {}, matchMedia('(prefers-reduced-motion: reduce)').matches)
    await mundo.entrar(true)
    void mundo.configurar(MODELOS.indexOf(inicial))
  } else { mundo = (await import('./mundoPlano.ts')).crearMundoPlano(caja); void mundo.configurar(MODELOS.indexOf(inicial)) }
  mundo.ver(true)
  createRoot(document.getElementById('root')!).render(<Pagina mundo={mundo} />)
}
void empieza()
