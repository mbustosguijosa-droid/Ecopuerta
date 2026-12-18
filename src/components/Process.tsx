import { motion, useReducedMotion } from 'framer-motion'
import { SectionTitle, revealDelay } from './ui'

const STEPS = [
  {
    verb: 'Hablamos',
    text: 'Nos cuentas qué necesitas y te asesoramos en persona. Hablas con la familia de principio a fin.',
  },
  {
    verb: 'Medimos',
    text: 'Vamos a tu casa y tomamos las medidas con precisión profesional, para que todo encaje al milímetro.',
  },
  {
    verb: 'Fabricamos',
    text: 'Lo hacemos a mano en el taller, con productos y herrajes de primera calidad.',
  },
  {
    verb: 'Montamos',
    text: 'Lo instalamos nosotros, con un montaje limpio, seguro y con garantía.',
  },
]

/** Cómo trabajamos: cuatro pasos sobre fondo oscuro, unidos por una línea que se dibuja al llegar. */
export default function Process() {
  const reduce = useReducedMotion()
  return (
    <section aria-label="Cómo trabajamos" className="on-dark bg-night text-white">
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8 md:py-32 lg:px-12">
        <SectionTitle intro="Un solo equipo se encarga de todo. Así sabes siempre quién está detrás de tu puerta.">
          Así <span className="em">trabajamos</span>
        </SectionTitle>

        <div className="relative mt-16 md:mt-24">
          {/* Línea que une los pasos */}
          <motion.div
            aria-hidden="true"
            className="absolute left-0 right-0 top-[0.62rem] hidden h-px origin-left bg-eco-light/60 lg:block"
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          />
          <ol className="grid gap-12 md:grid-cols-2 md:gap-x-10 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((s, i) => (
              <motion.li key={s.verb} {...revealDelay(i + 1)} className="relative min-w-0 border-l border-white/15 pl-6 lg:border-l-0 lg:pl-0">
                <span
                  aria-hidden="true"
                  className="absolute -left-[5px] top-[0.4rem] block h-[9px] w-[9px] rounded-full bg-eco-light lg:static lg:mb-8 lg:h-[1.25rem] lg:w-[1.25rem] lg:border-[5px] lg:border-night lg:outline lg:outline-1 lg:outline-eco-light/60"
                />
                <h3 className="font-heading text-4xl tracking-[-0.02em] xl:text-[2.6rem]">{s.verb}</h3>
                <p className="mt-4 max-w-[30ch] text-[17px] leading-relaxed text-white/70">{s.text}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
