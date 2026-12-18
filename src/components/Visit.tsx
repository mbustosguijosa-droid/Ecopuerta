import { motion } from 'framer-motion'
import { SectionTitle, reveal } from './ui'
import { ADDRESS, MAPS_QUERY } from '../data'

/** Dónde estamos: dirección, cómo llegar y vista aérea del polígono. */
export default function Visit() {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(MAPS_QUERY)}`
  return (
    <section aria-label="Dónde estamos" className="bg-paper text-ink">
      <div className="mx-auto grid max-w-page gap-12 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-12 lg:gap-10 lg:px-12">
        <div className="lg:col-span-4">
          <SectionTitle>
            Ven a ver <span className="em">el taller</span>
          </SectionTitle>
          <motion.address {...reveal} className="mt-8 not-italic text-[17px] leading-relaxed text-ink-soft md:text-lg">
            {ADDRESS.street}
            <br />
            {ADDRESS.area}
            <br />
            {ADDRESS.city}
          </motion.address>
          <motion.a
            {...reveal}
            href={directions}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-medium text-paper transition-colors hover:bg-eco-ink"
          >
            Cómo llegar
          </motion.a>
        </div>

        <motion.div
          {...reveal}
          className="relative min-h-[360px] overflow-hidden rounded-[4px] bg-paper-deep lg:col-span-8 lg:min-h-[480px]"
        >
          {/* Se ve si el mapa tarda o no carga */}
          <a
            href={directions}
            target="_blank"
            rel="noreferrer"
            className="absolute inset-0 flex items-center justify-center text-[15px] text-ink-soft underline underline-offset-4"
          >
            Abrir el mapa en Google Maps
          </a>
          <iframe
            title="Vista aérea del taller de Ecopuerta Factory en el Polígono El Laurel"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(MAPS_QUERY)}&t=k&z=17&ie=UTF8&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 h-full w-full border-0"
          />
        </motion.div>
      </div>
    </section>
  )
}
