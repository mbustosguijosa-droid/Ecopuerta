import { obra, type Clave } from '../datos'
import type { Modelo } from '../pedido/tipos'
import { FILA } from './Escena'
import { Boton, Dialogo, Resumen } from '../sistema'
import { carta } from '../datos'

/** La foto real de un trabajo. */
export default function Foto({ clave, abierto, cerrar, configurar }: { clave: Clave; abierto: boolean; cerrar: () => void; configurar: (m: Modelo) => void }) {
  const o = obra(clave)
  const n = o.nombre.join(' ')
  return (
    <Dialogo
      abierto={abierto} cerrar={cerrar} titulo={n} clase="foto"
      acciones={FILA.includes(clave as Modelo)
        ? <Boton onClick={() => configurar(clave as Modelo)}>Hazla a tu medida</Boton>
        : <Boton icono="correo" href={carta(`Me interesa: ${n.toLowerCase()}`)}>Preguntar por algo así</Boton>}
    >
      <img className="foto-img" src={o.foto} alt={o.alt} width={o.w} height={o.h} />
      <div><p className="s-texto">{o.texto}</p>
      <Resumen filas={o.detalles.map(([a, v]) => ({ n: a, v }))} /></div>
    </Dialogo>
  )
}
