import { useEffect, useRef } from 'react'
import { Aviso, Cerrojo, Enlace, Medida, MuestrasAcabado, Opciones } from '../sistema'
import { carta } from '../datos'
import { cambiar, filasPosibles, impide } from './diseno.ts'
import { miniatura, planta } from './dibujo.ts'
import { ACABADOS_WEB, HERRAJES, MODELOS, NOMBRE_HERRAJE, NOMBRE_MANO, NOMBRE_TIRADOR, REGLAS, TIRADORES, nombreAcabado } from './reglas.ts'
import type { Diseno } from './tipos'
import type { Vista } from '../mundo/api'

type Props = { d: Diseno; cambia: (p: Partial<Diseno>) => void; mirar: (v: Vista) => void; ir: (paso: number) => void }
const imagen = (d: Diseno) => `data:image/svg+xml,${encodeURIComponent(miniatura(d))}`
const cm = (mm: number) => `${(mm / 10).toLocaleString('es-ES')} cm`
const Porque = ({ textos }: { textos: (string | null | undefined | false)[] }) => {
  const t = [...new Set(textos.filter(Boolean))]
  return t.length ? <p className="s-menor s-suave p-porque">{t.join(' ')}</p> : null
}

export function PasoMedidas({ d, cambia }: Props) {
  const r = REGLAS.modelos[d.modelo]
  return (
    <>
      <p className="s-texto s-suave">La hoja es la parte que se abre. No es lo que mide el hueco.</p>
      <Medida nombre="Ancho" valor={d.ancho} min={r.ancho.min} max={r.ancho.max} alCambiar={(ancho) => cambia({ ancho })} ayuda={`Son ${cm(d.ancho)}. Puede ir de ${r.ancho.min / 10} a ${r.ancho.max / 10} cm.`} />
      <Medida nombre="Alto" valor={d.alto} min={r.alto.min} max={r.alto.max} alCambiar={(alto) => cambia({ alto })} ayuda={`Son ${cm(d.alto)}. Puede ir de ${r.alto.min / 10} a ${r.alto.max / 10} cm.`} />
      <p className="s-menor s-suave">Si solo sabes el hueco, pon algo aproximado y dínoslo al final. El taller confirma las medidas antes de fabricar.</p>
      <p className="s-menor s-suave">¿Tu puerta es más grande o más pequeña? <Enlace href={carta('Una puerta de otra medida')}>Escríbenos</Enlace></p>
    </>
  )
}

export function PasoDiseno({ d, cambia }: Props) {
  const f = filasPosibles(d)
  const r = REGLAS.modelos[d.modelo]
  const tope = r.filas
  // En el móvil los diseños van en fila: que se vea el elegido
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const l = caja.current!.querySelector(':checked')?.closest('label')
    // Solo se corre la fila: el panel se queda arriba, con su título
    if (l?.parentElement) l.parentElement.scrollLeft = l.offsetLeft - (l.parentElement.clientWidth - l.clientWidth) / 2
  }, [])
  return (
    <>
      <div ref={caja}><Opciones nombre="Elige un diseño" valor={d.modelo} alCambiar={(modelo) => cambia({ modelo })}
        lista={MODELOS.map((m) => ({ id: m, n: REGLAS.modelos[m].nombre, imagen: imagen(cambiar(d, { modelo: m }).d) }))} /></div>
      {f && tope ? (
        <div>
          <Opciones nombre={f.de[0].toUpperCase() + f.de.slice(1)} valor={String(d.filas)} alCambiar={(v) => cambia({ filas: +v })}
            lista={Array.from({ length: tope.max - tope.min + 1 }, (_, i) => tope.min + i).map((n) => ({ id: String(n), n: String(n), desactivada: n > f.max }))} />
          <Porque textos={[f.max < tope.max && `Con ${d.alto} mm de alto caben hasta ${f.max}. Para poner más, haz la hoja más alta.`]} />
        </div>
      ) : <Porque textos={[`${r.fijo}. Este dibujo es fijo. En la entrada, la castellana y la lacada con líneas eliges cuántas filas lleva.`]} />}
    </>
  )
}

export function PasoColor({ d, cambia, ir }: Props) {
  const r = REGLAS.modelos[d.modelo]
  const lista = (a: typeof r.marco) => a.map((id) => ({ id, n: nombreAcabado(id) }))
  const falta = ACABADOS_WEB.length > r.marco.length && r.porque.acabado
  return (
    <>
      {r.partes.map(([p, n]) => <MuestrasAcabado key={p} nombre={n} lista={lista(r[p] ?? r.marco)} valor={d[p]} alCambiar={(a) => cambia({ [p]: a })} />)}
      {falta && <p className="s-menor s-suave">{falta} <Enlace onClick={() => ir(1)}>Ver los diseños</Enlace></p>}
      <p className="s-menor s-suave">En pantalla el tono es aproximado. El acabado se decide con la muestra delante.</p>
    </>
  )
}

export function PasoHerrajes({ d, cambia, mirar }: Props) {
  const r = REGLAS.modelos[d.modelo]
  return (
    <>
      <div className="p-mano">
        <Opciones nombre="¿Dónde van las bisagras?" valor={d.mano} alCambiar={(mano) => { cambia({ mano }); mirar('abierta') }}
          lista={(['izquierda', 'derecha'] as const).map((m) => ({ id: m, n: NOMBRE_MANO[m], icono: m }))} />
        <div className="p-planta" dangerouslySetInnerHTML={{ __html: planta(d, 'currentColor', false) }} />
        <p className="s-menor s-suave">Ponte en el lado hacia el que se abre la puerta. En el dibujo, visto desde arriba, tú estás abajo.</p>
      </div>
      <div>
        <Opciones nombre="Para abrir" valor={d.tirador} alCambiar={(tirador) => { cambia({ tirador }); mirar('detalle') }}
          lista={TIRADORES.map((t) => ({ id: t, n: NOMBRE_TIRADOR[t], icono: t, desactivada: !!impide(d, 'tirador', t) }))} />
        <Porque textos={TIRADORES.map((t) => impide(d, 'tirador', t))} />
      </div>
      <Opciones nombre="Color del herraje" valor={d.herraje} alCambiar={(herraje) => { cambia({ herraje }); mirar('detalle') }}
        lista={HERRAJES.map((h) => ({ id: h, n: NOMBRE_HERRAJE[h], desactivada: !r.herrajes.includes(h) }))} />
      {r.mirilla
        ? <Cerrojo nombre="Mirilla" ayuda="En el centro, a la altura de los ojos" valor={d.mirilla} alCambiar={(mirilla) => { cambia({ mirilla }); mirar('entera') }} />
        : <Aviso titulo="Sin mirilla">{r.porque.mirilla ?? 'Este diseño va sin mirilla.'}</Aviso>}
    </>
  )
}
