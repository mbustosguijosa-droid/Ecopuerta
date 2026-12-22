import { useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import Lightbox from './Lightbox'
import { Container } from './ui'
import { INSTAGRAM_URL, SERVICES, pedirPresupuesto, type Photo } from '../data'

type Service = (typeof SERVICES)[number]

/** Foto grande del servicio. Con el cursor encima pasa a otra al azar; las miniaturas eligen una. */
function Fotos({ photos, ratio, onOpen }: { photos: readonly Photo[]; ratio: string; onOpen: (p: Photo) => void }) {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [encima, setEncima] = useState(false)

  useEffect(() => {
    if (!encima || reduce || photos.length < 2) return
    const t = window.setInterval(
      () => setI((c) => (c + 1 + Math.floor(Math.random() * (photos.length - 1))) % photos.length),
      1900,
    )
    return () => window.clearInterval(t)
  }, [encima, reduce, photos.length])

  return (
    <div>
      <button
        type="button"
        onClick={() => onOpen(photos[i])}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setEncima(true)}
        onPointerLeave={() => setEncima(false)}
        aria-label={`Ampliar foto: ${photos[i].title}`}
        className={`relative block w-full cursor-zoom-in overflow-hidden bg-salvia ${ratio}`}
      >
        {photos.map((p, n) => (
          <img
            key={p.src}
            src={p.src}
            alt=""
            loading="lazy"
            decoding="async"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${n === i ? 'opacity-100' : 'opacity-0'}`}
          />
        ))}
      </button>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        {photos.map((p, n) => (
          <li key={p.src}>
            <button
              type="button"
              aria-pressed={n === i}
              onClick={() => setI(n)}
              className={`min-h-[44px] border-b-[3px] text-left text-[17px] leading-tight transition-colors ${
                n === i ? 'border-hoja text-tinta' : 'border-transparent text-tinta-suave hover:border-hoja/40'
              }`}
            >
              {p.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Texto({ s }: { s: Service }) {
  return (
    <div>
      <h3 className="titulo text-[clamp(2.4rem,4.6vw,4.2rem)]">{s.title}</h3>
      <p className="mt-5 max-w-[40ch] text-[19px] text-tinta-suave">{s.body}</p>
      <a
        href="#presupuesto"
        onClick={() => pedirPresupuesto({ tipo: s.quoteType })}
        className="btn mt-7 bg-hoja text-white hover:bg-pared"
      >
        Pedir presupuesto
      </a>
    </div>
  )
}

/** Lo que hacen, contado con sus trabajos reales. Cada servicio tiene su propia composición. */
export default function Services() {
  const [abierta, setAbierta] = useState<Photo | null>(null)
  const [puertas, armarios, hogar] = SERVICES
  return (
    <section id="trabajos" className="bg-cal py-20 md:py-32">
      <Container>
        <h2 className="titulo max-w-[13ch] text-[clamp(3rem,8vw,7rem)]">Esto sale de nuestro taller</h2>

        <div className="mt-14 grid gap-10 md:mt-24 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7 max-md:order-2">
            <Fotos photos={puertas.photos} ratio="aspect-[4/5]" onOpen={setAbierta} />
          </div>
          <div className="md:col-span-5 md:pb-16 md:pl-6">
            <Texto s={puertas} />
          </div>
        </div>
      </Container>

      {/* El vestidor y el armario van a lo ancho: son los que ocupan una pared */}
      <div className="mt-24 bg-salvia md:mt-36">
        <div className="mx-auto grid max-w-[1600px] md:grid-cols-12 md:items-center">
          <div className="px-5 py-14 sm:px-8 md:col-span-5 md:pl-12 md:pr-10 xl:pl-[max(3rem,calc((100vw_-_1320px)/2_+_3rem))]">
            <Texto s={armarios} />
          </div>
          <div className="px-5 pb-10 md:col-span-7 md:px-0 md:pb-6">
            <Fotos photos={armarios.photos} ratio="aspect-[1/1] md:aspect-[8/7]" onOpen={setAbierta} />
          </div>
        </div>
      </div>

      <Container className="mt-24 md:mt-36">
        <div className="grid gap-10 md:grid-cols-12 md:items-start">
          <div className="order-2 md:col-span-6 md:col-start-7">
            <Fotos photos={hogar.photos} ratio="aspect-[5/6]" onOpen={setAbierta} />
          </div>
          <div className="order-1 md:col-span-5 md:row-start-1 md:pt-10">
            <Texto s={hogar} />
            <p className="mt-14 max-w-[36ch] text-tinta-suave">
              Vamos subiendo más trabajos a{' '}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-hoja underline underline-offset-4 hover:text-pared"
              >
                nuestro Instagram
              </a>
              .
            </p>
          </div>
        </div>
      </Container>
      <Lightbox photo={abierta} onClose={() => setAbierta(null)} />
    </section>
  )
}
