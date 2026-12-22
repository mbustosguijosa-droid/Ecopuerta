import { useState } from 'react'
import DoorSketch, { ACABADOS, BISAGRAS, MODELOS, TIRADORES, type Diseno } from './DoorSketch'
import { Container } from './ui'
import { pedirPresupuesto } from '../data'

const MUESTRA: Record<Diseno['acabado'], string> = {
  'Pino y sapelli': 'linear-gradient(90deg,transparent 50%,transparent 50%),url(/img/veta-pino.webp)',
  Sapelli: 'url(/img/veta-sapelli.webp)',
  Nogal: 'url(/img/veta-nogal.webp)',
  'Lacado blanco': 'linear-gradient(#fff,#f1f3ee)',
}

function Grupo<K extends keyof Diseno>({
  campo,
  titulo,
  opciones,
  d,
  set,
}: {
  campo: K
  titulo: string
  opciones: readonly Diseno[K][]
  d: Diseno
  set: (d: Diseno) => void
}) {
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">{titulo}</legend>
      <div className={`grid grid-cols-2 gap-2 ${opciones.length === 3 ? 'lg:grid-cols-3' : ''}`}>
        {opciones.map((o) => (
          <label
            key={o}
            className="flex min-h-[56px] cursor-pointer items-center gap-3 bg-white/70 px-3 leading-tight ring-1 ring-inset ring-tinta/20 transition-colors hover:bg-white has-[:checked]:bg-white has-[:checked]:ring-[3px] has-[:checked]:ring-hoja has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tinta"
          >
            <input
              type="radio"
              name={campo}
              value={o}
              checked={d[campo] === o}
              onChange={() => set({ ...d, [campo]: o })}
              className="sr-only"
            />
            {campo === 'acabado' && (
              <span
                aria-hidden="true"
                style={{ backgroundImage: MUESTRA[o as Diseno['acabado']], backgroundSize: 'cover' }}
                className="flex h-9 w-9 shrink-0 overflow-hidden ring-1 ring-tinta/25"
              >
                {o === 'Pino y sapelli' && (
                  <span className="ml-auto h-full w-1/2 bg-[url(/img/veta-sapelli.webp)] bg-cover" />
                )}
              </span>
            )}
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Dibuja tu puerta: cada elección cambia el boceto y el resultado viaja al formulario. */
export default function Designer() {
  const [d, setD] = useState<Diseno>({
    modelo: 'Castellana',
    acabado: 'Pino y sapelli',
    tirador: 'Pomo dorado',
    bisagras: 'A la derecha',
  })

  const pedir = () =>
    pedirPresupuesto({
      tipo: d.modelo === 'Fresada' ? 'Puertas de interior' : 'Puerta de entrada / seguridad',
      mensaje: `He dibujado esta puerta en la web:\n- Modelo: ${d.modelo}\n- Acabado: ${d.acabado}\n- Herraje: ${d.tirador}\n- Bisagras: ${d.bisagras.toLowerCase()}\n\n`,
    })

  return (
    <section id="tu-puerta" className="relative bg-salvia pt-20 md:pt-28">
      <Container className="relative z-10 grid gap-10 md:grid-cols-12 md:gap-12">
        <div className="md:col-span-7 md:row-start-1 lg:col-span-6">
          <h2 className="titulo text-[clamp(3rem,7vw,6.2rem)]">Dibuja tu puerta</h2>
          <p className="mt-5 max-w-[42ch] text-[19px] text-tinta-suave">
            Elige y mira cómo queda. Las maderas del dibujo salen de fotos de puertas que hemos hecho.
          </p>
        </div>

        {/* En el móvil el boceto se queda a la vista mientras se elige */}
        <div className="sticky top-[64px] z-10 -mx-5 flex items-end justify-center overflow-hidden bg-salvia px-5 sm:-mx-8 md:static md:col-span-5 md:col-start-8 md:row-span-2 md:row-start-1 md:mx-0 md:block md:overflow-visible md:px-0">
          <DoorSketch d={d} className="relative z-10 h-[36svh] w-auto md:sticky md:top-[96px] md:mx-auto md:h-[min(calc(100svh-150px),760px)] md:max-w-full" />
          <div className="absolute inset-x-0 bottom-0 h-2 bg-sapelli md:hidden" />
        </div>

        <div className="flex flex-col gap-7 pb-16 md:col-span-7 md:row-start-2 md:pb-24 lg:col-span-6">
          <Grupo campo="modelo" titulo="Modelo" opciones={MODELOS} d={d} set={setD} />
          <Grupo campo="acabado" titulo="Acabado" opciones={ACABADOS} d={d} set={setD} />
          <Grupo campo="tirador" titulo="Tirador" opciones={TIRADORES} d={d} set={setD} />
          <Grupo campo="bisagras" titulo="Bisagras" opciones={BISAGRAS} d={d} set={setD} />
          <div>
            <a href="#presupuesto" onClick={pedir} className="btn w-full bg-hoja text-white hover:bg-pared max-sm:whitespace-normal max-sm:px-4 max-sm:text-center sm:w-auto">
              Pedir presupuesto de esta puerta
            </a>
            <p className="mt-3 max-w-[46ch] text-[17px] text-tinta-suave">
              Es un boceto para empezar a hablar. Los detalles y las medidas los vemos contigo.
            </p>
          </div>
        </div>
      </Container>
      <div className="hidden h-10 bg-sapelli md:block" />
    </section>
  )
}
