import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import FadingVideo from './FadingVideo'
import HeroPlant from './HeroPlant'
import { HERO_VIDEO } from '../data'

const ENTREABIERTA = 30
const tramo = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)))

function Interior() {
  return (
    <>
      {/* Claro de bosque dibujado: se ve mientras carga el vídeo o si no llega */}
      <div className="absolute -inset-[40%] bg-[radial-gradient(38%_34%_at_50%_54%,#3f7d4b,#1a4128_48%,#081a10_100%)]" />
      <div className="absolute inset-0 [mask-image:linear-gradient(#000_82%,transparent)]">
        <FadingVideo src={HERO_VIDEO} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(4,16,10,.72),rgba(4,16,10,.55)_42%,rgba(4,16,10,.2)_70%)]" />
      </div>
      <div className="absolute -inset-[20%] bg-[radial-gradient(34%_36%_at_50%_62%,rgba(150,214,140,.5),rgba(70,140,84,.2)_55%,transparent)] mix-blend-screen" />
      <div className="absolute inset-x-0 bottom-[7svh] flex justify-center">
        <HeroPlant className="h-[48svh] w-auto" />
      </div>
    </>
  )
}

function TextoInterior() {
  return (
    <div className="mx-auto max-w-page px-5 text-center text-white">
      <h2 className="titulo mx-auto max-w-[15ch] text-[clamp(2.7rem,6.4vw,5.6rem)]">Detrás de cada puerta hay una familia</h2>
      <p className="mx-auto mt-5 max-w-[42ch] text-[19px] leading-normal text-white/90 md:text-[22px]">
        Somos carpinteros en Chozas de Canales, Toledo. Más de 30 años de oficio y taller propio desde 2007.
      </p>
    </div>
  )
}

/**
 * Portada. Una puerta real del taller se entreabre sola; al bajar (o al tocarla) se abre del todo
 * y se cruza. Detrás está el paisaje con la cúpula y el brote.
 */
export default function Hero() {
  const reduce = useReducedMotion() ?? false
  const section = useRef<HTMLElement>(null)
  const escena = useRef<HTMLDivElement>(null)
  const puerta = useRef<HTMLDivElement>(null)
  const [m, setM] = useState({ cx: 0, cy: 0, w: 1, h: 1, vw: 1, vh: 1 })
  const [dentro, setDentro] = useState(false)

  useLayoutEffect(() => {
    const medir = () => {
      const e = escena.current
      const d = puerta.current
      if (!e || !d) return
      setM({
        cx: d.offsetLeft + d.offsetWidth / 2,
        cy: d.offsetTop + d.offsetHeight / 2,
        w: d.offsetWidth,
        h: d.offsetHeight,
        vw: e.clientWidth,
        vh: e.clientHeight,
      })
    }
    medir()
    const ro = new ResizeObserver(medir)
    if (escena.current) ro.observe(escena.current)
    if (puerta.current) ro.observe(puerta.current)
    return () => ro.disconnect()
  }, [])

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  const cero = useMotionValue(0)
  const p = reduce ? cero : scrollYProgress

  // Al cargar, la puerta se entreabre sola. Con el cursor encima cede un poco más.
  const ajar = useMotionValue(reduce ? ENTREABIERTA : 0)
  const empuje = useSpring(0, { stiffness: 120, damping: 16 })
  useEffect(() => {
    if (reduce) {
      ajar.set(ENTREABIERTA)
      return
    }
    const c = animate(ajar, ENTREABIERTA, { delay: 0.7, duration: 2, ease: [0.3, 0, 0.15, 1] })
    return () => c.stop()
  }, [ajar, reduce])

  const giro = useTransform(() => {
    const base = ajar.get() + empuje.get()
    return base + (87 - base) * tramo(p.get(), 0, 0.36)
  })
  const sombra = useTransform(giro, [0, 87], [0, 0.62])
  const luzSuelo = useTransform(() => tramo(giro.get(), 2, 34) * (1 - tramo(p.get(), 0.1, 0.4)))

  const zoom = useTransform(() => {
    const t = tramo(p.get(), 0.12, 0.72)
    return t * t * (3 - 2 * t)
  })
  const final = Math.max(m.vw / m.w, m.vh / m.h) * 1.15
  const escala = useTransform(() => Math.pow(final, zoom.get()))
  const x = useTransform(() => (m.vw / 2 - m.cx) * zoom.get())
  const y = useTransform(() => (m.vh / 2 - m.cy) * zoom.get())
  // El paisaje empieza centrado tras la puerta y acaba ocupando la pantalla.
  const inX = useTransform(() => (m.cx - m.vw / 2) * (1 - zoom.get()))
  const inY = useTransform(() => (m.cy + m.h * 0.1 - m.vh * 0.69) * (1 - zoom.get()))
  const inEscala = useTransform(() => 0.78 + 0.22 * zoom.get())
  const resplandor = useTransform(zoom, [0, 0.55], [0.62, 0])
  const textoFuera = useTransform(p, [0, 0.16], [1, 0])
  const textoDentro = useTransform(p, [0.7, 0.84], [0, 1])
  const textoDentroY = useTransform(p, [0.7, 0.84], [24, 0])

  useMotionValueEvent(p, 'change', (v) => setDentro(v > 0.74))

  const entrar = () => {
    const s = section.current
    if (!s) return
    const fin = s.offsetTop + s.offsetHeight - window.innerHeight
    if (reduce) {
      document.getElementById('dentro')?.scrollIntoView()
      return
    }
    // Recorre el umbral a paso de persona, sin depender del scroll suave del navegador.
    const html = document.documentElement
    html.style.scrollBehavior = 'auto'
    const parar = () => c.stop()
    const c = animate(window.scrollY, fin, {
      duration: 2.8,
      ease: [0.45, 0, 0.2, 1],
      onUpdate: (v) => window.scrollTo(0, v),
      onComplete: () => limpiar(),
      onStop: () => limpiar(),
    })
    const limpiar = () => {
      html.style.scrollBehavior = ''
      window.removeEventListener('wheel', parar)
      window.removeEventListener('touchstart', parar)
      window.removeEventListener('keydown', parar)
    }
    window.addEventListener('wheel', parar, { passive: true })
    window.addEventListener('touchstart', parar, { passive: true })
    window.addEventListener('keydown', parar)
  }

  return (
    <>
      <section ref={section} id="inicio" className={`oscuro relative bg-black ${reduce ? '' : 'h-[300svh]'}`}>
        {/* Enlace directo a la escena de dentro: ecopuerta.vercel.app/#dentro */}
        {!reduce && <div id="dentro" className="absolute bottom-0 h-[100svh]" />}
        <div ref={escena} className="sticky top-0 h-[100svh] min-h-[600px] overflow-hidden">
          <motion.div
            aria-hidden="true"
            style={{ x: inX, y: inY, scale: inEscala, transformOrigin: '50% 69%' }}
            className="absolute inset-0 bg-black"
          >
            <Interior />
            {/* Resplandor que sale por la rendija; se apaga al entrar para que se lea el texto */}
            <motion.div
              style={{ opacity: resplandor }}
              className="absolute -inset-[20%] bg-[radial-gradient(30%_46%_at_50%_54%,rgba(226,246,196,.85),rgba(150,206,132,.45)_50%,transparent)]"
            />
          </motion.div>

          {!reduce && (
            <motion.div style={{ opacity: textoDentro, y: textoDentroY }} className="absolute inset-x-0 top-[14svh]">
              <TextoInterior />
            </motion.div>
          )}

          {/* Pared, marco y hoja: se acercan juntos hasta que el hueco llena la pantalla */}
          <motion.div
            style={{ x, y, scale: escala, transformOrigin: `${m.cx}px ${m.cy}px`, visibility: dentro ? 'hidden' : 'visible' }}
            className="absolute inset-0 will-change-transform"
          >
            <div
              ref={puerta}
              className="absolute inset-x-0 bottom-[5svh] mx-auto aspect-[660/1560] h-[clamp(200px,calc(95svh_-_345px),50svh)] md:bottom-[11svh] md:left-auto md:right-[8%] md:mx-0 md:h-[72svh] lg:right-[13%]"
            >
              {/* pared alrededor del hueco */}
              <div className="absolute bottom-0 right-full h-[300vh] w-[200vw] bg-pared" />
              <div className="absolute bottom-0 left-full h-[300vh] w-[200vw] bg-pared" />
              <div className="absolute bottom-full left-[-2px] right-[-2px] h-[200vh] bg-pared" />
              {/* suelo */}
              <div className="absolute left-[-200vw] top-full h-[200vh] w-[500vw] bg-sapelli" />
              <motion.div
                style={{ opacity: luzSuelo }}
                className="absolute left-[-70%] top-full h-[11svh] w-[190%] bg-gradient-to-b from-[#bfe6b4]/70 to-[#bfe6b4]/0 [clip-path:polygon(37%_0,72%_0,58%_100%,0_100%)]"
              />
              {/* rodapié y marco */}
              <div className="absolute bottom-0 right-full h-[2.2svh] w-[200vw] bg-[#103522]" />
              <div className="absolute bottom-0 left-full h-[2.2svh] w-[200vw] bg-[#103522]" />
              <div className="absolute -left-[8.5%] -right-[8.5%] -top-[3.6%] bottom-0 marco shadow-[0_0_50px_rgba(0,0,0,.4)]">
                <div className="absolute inset-x-0 top-0 h-[3.4%] bg-[url(/img/veta-sapelli.webp)] bg-[length:60px_400%] shadow-[inset_0_-3px_0_#1f0d07]" />
              </div>

              <div className="absolute inset-0 [perspective-origin:20%_45%] [perspective:900px]">
                <motion.div style={{ rotateY: giro, transformOrigin: '100% 50%' }} className="relative h-full w-full">
                  <img
                    src="/img/hoja-castellana.webp"
                    width={660}
                    height={1560}
                    alt="Puerta castellana de pino con cuarterones de sapelli, hecha en el taller"
                    className="h-full w-full"
                    {...{ fetchpriority: 'high' }}
                  />
                  <motion.div style={{ opacity: sombra }} className="absolute inset-0 bg-gradient-to-r from-black/50 to-black" />
                </motion.div>
              </div>
              <button
                type="button"
                onClick={entrar}
                tabIndex={-1}
                aria-hidden="true"
                onPointerEnter={(e) => e.pointerType === 'mouse' && empuje.set(14)}
                onPointerLeave={() => empuje.set(0)}
                className="absolute inset-0 cursor-pointer"
              />
            </div>
          </motion.div>

          <motion.div
            style={{ opacity: textoFuera, visibility: dentro ? 'hidden' : 'visible' }}
            className="pointer-events-none absolute inset-0"
          >
            <div className="mx-auto flex h-full max-w-page flex-col px-5 pt-[78px] text-white sm:px-8 md:justify-center md:pb-[11svh] md:pt-16 lg:px-12">
              <h1 className="titulo text-[clamp(2.6rem,14.2vw,5rem)] md:text-[clamp(4.5rem,min(9.6vw,18svh),10rem)]">
                Puertas <br className="hidden md:block" />
                hechas <br className="hidden md:block" />
                <span className="text-brote">a mano</span>
              </h1>
              <p className="mt-3 text-[17px] leading-snug text-white/90 md:mt-7 md:max-w-[24ch] md:text-[21px] lg:max-w-[34ch]">
                Y armarios y vestidores a medida. Los hacemos y los montamos nosotros, en Toledo.
              </p>
              <div className="pointer-events-auto mt-4 flex gap-2.5 md:mt-9 md:max-w-[340px] md:flex-wrap md:gap-3 lg:max-w-none">
                <a href="#presupuesto" className="btn bg-white text-tinta hover:bg-pino max-md:px-3.5 max-md:text-[16px]">
                  Pedir presupuesto
                </a>
                <button type="button" onClick={entrar} className="btn text-white ring-2 ring-inset ring-white/45 hover:bg-white/10 max-md:px-3.5 max-md:text-[16px] max-[359px]:hidden">
                  Abrir la puerta
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {reduce && (
        <section id="dentro" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-black">
          <Interior />
          <div className="absolute inset-x-0 top-[12svh]">
            <TextoInterior />
          </div>
        </section>
      )}
    </>
  )
}
