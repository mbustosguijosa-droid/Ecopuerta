import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import PhotoCycler from './PhotoCycler'
import { SectionTitle, reveal } from './ui'
import { SERVICES, pedirPresupuesto } from '../data'

/**
 * Servicios como índice: a la izquierda la lista, a la derecha una sola foto grande
 * que cambia con el servicio que miras (al pasar el cursor, al enfocarlo o al bajar).
 */
export default function Services() {
  const [active, setActive] = useState(0)
  const rows = useRef<(HTMLLIElement | null)[]>([])

  // Al hacer scroll, el servicio que cruza el centro de la pantalla pasa a ser el activo.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i))
        }),
      { rootMargin: '-45% 0px -45% 0px' },
    )
    rows.current.forEach((r) => r && io.observe(r))
    return () => io.disconnect()
  }, [])

  const current = SERVICES[active]

  return (
    <section id="servicios" aria-label="Servicios" className="scroll-mt-20 bg-paper-deep text-ink">
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8 md:py-32 lg:px-12">
        <SectionTitle intro="Todo lo hacemos a medida: diseño, fabricación en el taller y montaje en tu casa.">
          Lo que <span className="em">hacemos</span>
        </SectionTitle>

        <div className="mt-16 grid gap-10 lg:mt-20 lg:grid-cols-12 lg:gap-12">
          <ol className="lg:col-span-6">
            {SERVICES.map((s, i) => {
              const on = i === active
              return (
                <li
                  key={s.key}
                  data-i={i}
                  ref={(el) => (rows.current[i] = el)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                  onFocus={() => setActive(i)}
                  className="border-t border-ink/15 py-10 last:border-b lg:py-14"
                >
                  <motion.div {...reveal}>
                    <h3
                      className={`font-heading text-[2.2rem] leading-[1.05] tracking-[-0.02em] transition-colors duration-500 sm:text-5xl lg:text-[3.4rem] ${
                        on ? 'text-ink' : 'text-ink lg:text-ink/35'
                      }`}
                    >
                      {s.title}
                    </h3>

                    {/* En móvil, la foto va con su servicio */}
                    <div className="relative mt-6 aspect-[4/3] overflow-hidden rounded-[4px] bg-ink/10 lg:hidden">
                      <PhotoCycler photos={[...s.photos]} overlay={false} />
                    </div>

                    <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-ink-soft">{s.body}</p>
                    <p className="mt-4 text-[15px] text-ink/70">{s.tags.join(' · ')}</p>
                    <a
                      href="#presupuesto"
                      onClick={() => pedirPresupuesto(s.quoteType)}
                      className="mt-6 inline-flex items-center gap-2 text-[15px] font-medium text-eco-ink underline decoration-eco-ink/30 underline-offset-[6px] transition-colors hover:decoration-eco-ink"
                    >
                      Pedir presupuesto
                    </a>
                  </motion.div>
                </li>
              )
            })}
          </ol>

          {/* Foto grande, fija mientras recorres la lista (solo escritorio) */}
          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-24">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-ink/10 shadow-[0_40px_80px_-40px_rgba(40,25,10,.5)]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={current.key}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <PhotoCycler photos={[...current.photos]} overlay={false} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <p className="mt-3 text-sm text-ink-soft">
                {current.title}. Pasa el cursor por la foto para ver otra.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
