import { motion } from 'framer-motion'
import { reveal, revealDelay } from './ui'

const VALUES = ['Trato cercano', 'Medición profesional', 'Productos de calidad', 'Montaje seguro', 'Hecho a mano']

/** La familia y el oficio: el año de fundación como gran gesto tipográfico. */
export default function Family() {
  return (
    <section id="taller" aria-label="El taller" className="scroll-mt-20 overflow-hidden bg-paper-deep text-ink">
      <div className="mx-auto grid max-w-page gap-12 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-12">
        <motion.div {...reveal} className="lg:col-span-7">
          <p
            aria-hidden="true"
            className="font-heading text-[30vw] font-[200] leading-[0.8] tracking-[-0.05em] text-wood/85 lg:text-[17rem]"
          >
            2007
          </p>
          <p className="mt-6 text-[15px] text-ink-soft">Año en que nace Ecopuerta Factory. El oficio viene de antes.</p>
        </motion.div>

        <div className="lg:col-span-5 lg:pt-8">
          <motion.h2
            {...reveal}
            className="font-heading text-[2.6rem] leading-[1.02] tracking-[-0.022em] sm:text-6xl lg:text-[4.2rem]"
          >
            Una familia, <span className="em">un oficio</span>
          </motion.h2>
          <motion.div {...revealDelay(1)} className="mt-8 space-y-5 text-[17px] leading-relaxed text-ink-soft md:text-lg">
            <p>
              Llevamos más de 30 años haciendo y montando puertas, armarios y vestidores. En 2007 lo convertimos en
              Ecopuerta Factory, con taller propio en Chozas de Canales.
            </p>
            <p>
              Somos una empresa familiar y nos gusta el trato cercano. Tomamos las medidas en tu casa con precisión,
              trabajamos con productos de primera calidad y montamos cada pieza con seguridad y garantía.
            </p>
          </motion.div>
          <motion.ul {...revealDelay(2)} className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-[15px] font-medium text-ink">
            {VALUES.map((v) => (
              <li key={v} className="flex items-center gap-2.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-eco" />
                {v}
              </li>
            ))}
          </motion.ul>
        </div>
      </div>
    </section>
  )
}
