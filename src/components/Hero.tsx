import { motion, useReducedMotion } from 'framer-motion'
import FadingVideo from './FadingVideo'
import HeroPlant from './HeroPlant'
import { HERO_VIDEO } from '../data'

const EASE = [0.22, 1, 0.36, 1] as const
const LINES: { text: string; em?: string[] }[] = [
  { text: 'Puertas hechas' },
  { text: 'a mano, para toda la vida', em: ['a', 'mano,'] },
]

export default function Hero() {
  const reduce = useReducedMotion()
  const up = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.8, ease: EASE, delay },
        }

  let w = 0
  return (
    <section id="inicio" className="on-dark relative isolate overflow-hidden bg-night text-white">
      {/* Fondo: paisaje con mariposas, oscurecido para que destaque la cúpula */}
      <FadingVideo src={HERO_VIDEO} className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/55" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_75%,transparent_0%,rgba(0,0,0,.35)_60%,rgba(0,0,0,.8)_100%)]"
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-1/2 bg-gradient-to-b from-black/70 to-transparent" />

      <div className="mx-auto flex min-h-[100svh] max-w-page flex-col px-5 pt-28 sm:px-8 md:min-h-[max(100svh,720px)] md:pt-32 lg:px-12">
        <div className="text-center">
          <h1
            aria-label="Puertas hechas a mano, para toda la vida"
            className="font-heading text-[2.7rem] leading-[1.02] tracking-[-0.02em] sm:text-6xl md:text-7xl lg:text-[5.2rem]"
          >
            {LINES.map((line) => (
              <span key={line.text} className="block" aria-hidden="true">
                {line.text.split(' ').map((word, j, arr) => {
                  const i = w++
                  return (
                    <motion.span
                      key={word + i}
                      className={`inline-block ${line.em?.includes(word) ? 'em' : ''}`}
                      {...(reduce
                        ? {}
                        : {
                            initial: { opacity: 0, y: '0.45em' },
                            animate: { opacity: 1, y: 0 },
                            transition: { duration: 0.75, ease: EASE, delay: 0.1 + i * 0.06 },
                          })}
                    >
                      {word}
                      {j < arr.length - 1 ? '\u00A0' : ''}
                    </motion.span>
                  )
                })}
              </span>
            ))}
          </h1>

          <motion.p
            {...up(0.55)}
            className="mx-auto mt-6 max-w-[38ch] text-[17px] leading-relaxed text-white/80 md:max-w-[50ch] md:text-xl"
          >
            Taller familiar en Toledo. Diseñamos, fabricamos y montamos puertas, armarios y vestidores a medida.
          </motion.p>

          <motion.div {...up(0.7)} className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#presupuesto"
              className="inline-flex h-12 items-center rounded-full bg-white px-6 text-[15px] font-medium text-ink transition-colors hover:bg-eco-light"
            >
              Pedir presupuesto
            </a>
            <a
              href="#trabajos"
              className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-medium text-white ring-1 ring-inset ring-white/35 transition-colors hover:bg-white/10"
            >
              Ver trabajos
            </a>
          </motion.div>
        </div>

        {/* El logo, a lo grande: cúpula de cristal con el brote */}
        <div className="pointer-events-none relative mt-8 flex flex-1 items-end justify-center md:absolute md:inset-x-0 md:bottom-16 md:-z-10 md:mt-0">
          <HeroPlant className="h-[44svh] max-h-[640px] min-h-[260px] w-auto md:h-[54svh]" />
        </div>

        {/* Datos discretos al pie */}
        <motion.div
          {...(reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 1, delay: 1 } })}
          className="relative mt-auto flex items-end justify-between gap-6 border-t border-white/15 py-5 text-[13px] tracking-wide text-white/65 md:text-sm"
        >
          <p>
            Desde 2007 <span className="px-1.5 text-white/35">·</span> más de 30 años de oficio
          </p>
          <p className="hidden sm:block">Chozas de Canales, Toledo</p>
        </motion.div>
      </div>
    </section>
  )
}
