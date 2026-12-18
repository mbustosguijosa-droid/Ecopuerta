import { motion } from 'framer-motion'
import { useState } from 'react'
import { SectionTitle, reveal } from './ui'

// Cada material lleva una "muestra" hecha con CSS (sin fotos), como un muestrario de taller.
// Cuando haya fotos reales de cada material se pueden poner aquí.
const MATERIALS = [
  { name: 'Madera', text: 'Maciza, chapada o lacada. Roble, nogal, haya… con barnices que protegen y realzan la veta.', swatch: 'swatch-wood' },
  { name: 'PVC', text: 'Resistente a la humedad y sin mantenimiento. Ideal para cerramientos, baños y exteriores.', swatch: 'swatch-pvc' },
  { name: 'Aluminio', text: 'Ligero, duradero y de líneas finas. Perfiles para cerramientos, correderas y frentes modernos.', swatch: 'swatch-alu' },
  { name: 'Vidrio', text: 'Transparente, mateado o grabado. Luz natural sin perder intimidad en puertas y divisiones.', swatch: 'swatch-glass' },
  { name: 'Herrajes', text: 'Bisagras, cerraduras de seguridad, tiradores y guías. Lo que no se ve también se elige bien.', swatch: 'swatch-metal' },
]

/** Muestrario: tiras de material; la elegida se abre y cuenta para qué sirve. */
export default function Materials() {
  const [active, setActive] = useState(0)
  return (
    <section id="materiales" aria-label="Materiales" className="scroll-mt-20 bg-paper text-ink">
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8 md:py-32 lg:px-12">
        <SectionTitle intro="Trabajamos con los materiales de siempre y con buenos proveedores. Te ayudamos a elegir el adecuado para cada espacio.">
          El material <span className="em">justo</span> para cada puerta
        </SectionTitle>

        {/* Escritorio: tiras que se abren */}
        <motion.div {...reveal} className="mt-16 hidden h-[460px] gap-3 md:flex">
          {MATERIALS.map((m, i) => {
            const on = i === active
            return (
              <button
                key={m.name}
                type="button"
                aria-pressed={on}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                style={{ flexGrow: on ? 4 : 1 }}
                className="group relative basis-0 overflow-hidden rounded-[4px] text-left transition-[flex-grow] duration-700 ease-[cubic-bezier(.22,1,.36,1)]"
              >
                <span className={`${m.swatch} absolute inset-0`} />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 block p-6 text-white">
                  {on ? (
                    <>
                      <span className="block font-heading text-3xl tracking-[-0.01em] lg:text-4xl">{m.name}</span>
                      <span className="mt-3 block max-w-[34ch] text-[15px] leading-relaxed text-white/85">{m.text}</span>
                    </>
                  ) : (
                    <>
                      <span
                        aria-hidden="true"
                        className="block rotate-180 font-heading text-[1.7rem] tracking-[-0.01em] [writing-mode:vertical-rl]"
                      >
                        {m.name}
                      </span>
                      <span className="sr-only">
                        {m.name}. {m.text}
                      </span>
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </motion.div>

        {/* Móvil: lista con muestra */}
        <ul className="mt-12 flex flex-col gap-6 md:hidden">
          {MATERIALS.map((m) => (
            <motion.li key={m.name} {...reveal} className="flex gap-5">
              <span className={`${m.swatch} h-24 w-20 shrink-0 rounded-[4px]`} aria-hidden="true" />
              <span>
                <span className="block font-heading text-3xl tracking-[-0.01em]">{m.name}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-ink-soft">{m.text}</span>
              </span>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
