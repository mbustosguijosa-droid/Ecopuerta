import { motion } from 'framer-motion'
import { reveal } from './ui'
import { PHOTOS } from '../data'

/** Primera respuesta tras la portada: quiénes somos y qué hacemos, con dos piezas reales. */
export default function Intro() {
  return (
    <section aria-label="Quiénes somos" className="bg-paper text-ink">
      <div className="mx-auto grid max-w-page gap-14 px-5 py-24 sm:px-8 md:py-36 lg:grid-cols-12 lg:gap-10 lg:px-12">
        <motion.div {...reveal} className="lg:col-span-6 lg:pt-6">
          <p className="font-heading text-[2rem] leading-[1.15] tracking-[-0.015em] sm:text-[2.6rem] lg:text-[3rem]">
            Somos una carpintería <span className="em">familiar</span>. Hacemos puertas, armarios y vestidores a medida.
          </p>
          <p className="mt-8 max-w-[44ch] text-[17px] leading-relaxed text-ink-soft md:text-lg">
            Los fabricamos en nuestro taller de Chozas de Canales, en madera, PVC o aluminio, y los montamos nosotros
            mismos. Desde la primera medida hasta el último ajuste, hablas siempre con nosotros.
          </p>
          <a
            href="#servicios"
            className="mt-10 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-medium text-paper transition-colors hover:bg-eco-ink"
          >
            Ver lo que hacemos
          </a>
        </motion.div>

        <div className="relative lg:col-span-6">
          <motion.figure {...reveal} className="ml-auto w-[78%] sm:w-[70%] lg:w-[78%]">
            <img
              src={PHOTOS.entradaSapelli.src}
              alt={PHOTOS.entradaSapelli.alt}
              width={1200}
              height={1600}
              loading="lazy"
              className="aspect-[3/4] w-full rounded-[4px] object-cover shadow-[0_30px_60px_-30px_rgba(40,25,10,.45)]"
            />
            <figcaption className="mt-3 text-sm text-ink-soft">Puerta de entrada en sapelli, con cuarterones.</figcaption>
          </motion.figure>
          <motion.figure
            {...reveal}
            transition={{ ...reveal.transition, delay: 0.15 }}
            className="absolute bottom-16 left-0 w-[38%] sm:w-[34%] lg:w-[36%]"
          >
            <img
              src={PHOTOS.castellana.src}
              alt={PHOTOS.castellana.alt}
              width={736}
              height={1600}
              loading="lazy"
              className="aspect-[9/16] w-full rounded-[4px] object-cover ring-[6px] ring-paper shadow-[0_24px_50px_-24px_rgba(40,25,10,.5)]"
            />
          </motion.figure>
        </div>
      </div>
    </section>
  )
}
