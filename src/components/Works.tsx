import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Photo } from './PhotoCycler'
import { SectionTitle, revealDelay } from './ui'
import { INSTAGRAM_URL, WORKS } from '../data'

// Composición de "sala": dos columnas a distinta altura, piezas de distinto tamaño.
// Columna izquierda: posiciones 1 y 3 de WORKS. Derecha: 2 y 4.
const FRAME = ['aspect-[4/5]', 'aspect-[4/3]', 'aspect-[3/4] md:w-[62%] md:ml-auto', 'aspect-[5/6] md:w-[80%]']

export default function Works() {
  const [open, setOpen] = useState<{ photo: Photo; title: string } | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const lastTrigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) {
      lastTrigger.current?.focus()
      return
    }
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <section id="trabajos" aria-label="Trabajos" className="scroll-mt-20 bg-paper text-ink">
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8 md:py-32 lg:px-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionTitle intro="Una muestra de lo que sale del taller. Cada proyecto lo diseña, lo fabrica y lo monta nuestro equipo.">
            Hecho aquí, <span className="em">pieza a pieza</span>
          </SectionTitle>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-[15px] font-medium text-eco-ink underline decoration-eco-ink/30 underline-offset-[6px] transition-colors hover:decoration-eco-ink"
          >
            Más trabajos en Instagram
          </a>
        </div>

        <div className="mt-16 flex flex-col gap-12 md:mt-20 md:grid md:grid-cols-12 md:gap-x-8">
          {[0, 1].map((col) => (
            <div
              key={col}
              className={`flex flex-col gap-12 md:gap-20 ${col === 0 ? 'md:col-span-7' : 'md:col-span-5 md:pt-40'}`}
            >
              {WORKS.map((w, i) => ({ w, i }))
                .filter(({ i }) => i % 2 === col)
                .map(({ w, i }) => {
                  const [ratio, ...size] = FRAME[i % FRAME.length].split(' ')
                  return (
                    <motion.figure key={w.title} {...revealDelay(col)} className={size.join(' ')}>
                      <button
                        type="button"
                        onClick={(e) => {
                          lastTrigger.current = e.currentTarget
                          setOpen({ photo: w.photos[0], title: w.title })
                        }}
                        className={`group relative block w-full overflow-hidden rounded-[4px] bg-ink/10 ${ratio}`}
                        aria-label={`Ampliar foto: ${w.title}`}
                      >
                        <img
                          src={w.photos[0].src}
                          alt={w.photos[0].alt}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.03]"
                        />
                      </button>
                      <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="font-heading text-2xl leading-tight tracking-[-0.01em] md:text-[1.7rem]">
                          {w.title}
                        </span>
                        <span className="shrink-0 text-sm text-ink-soft">{w.place}</span>
                      </figcaption>
                    </motion.figure>
                  )
                })}
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-night/90 p-4 backdrop-blur-sm md:p-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setOpen(null)}
            role="dialog"
            aria-modal="true"
            aria-label={open.title}
          >
            <motion.figure
              className="flex max-h-full flex-col items-center"
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <img src={open.photo.src} alt={open.photo.alt} className="max-h-[82vh] max-w-full rounded-[4px] object-contain" />
              <figcaption className="mt-4 text-center text-[15px] text-white/80">{open.title}</figcaption>
            </motion.figure>
            <button
              ref={closeRef}
              type="button"
              className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              aria-label="Cerrar"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
