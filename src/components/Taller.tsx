import { Container, HuecoFoto } from './ui'
import { ADDRESS, MAPS_QUERY, PHOTOS } from '../data'

const PASOS = [
  { verbo: 'Hablamos', texto: 'Nos cuentas qué necesitas y te aconsejamos en persona.' },
  { verbo: 'Medimos', texto: 'Vamos a tu casa y tomamos las medidas con precisión.' },
  { verbo: 'Fabricamos', texto: 'La hacemos a mano en el taller, con productos de calidad.' },
  { verbo: 'Montamos', texto: 'La instalamos nosotros, con un montaje seguro.' },
]

// Muestras hechas con CSS hasta tener fotos reales de cada material.
const MATERIALES = [
  { nombre: 'Madera', texto: 'Con barniz que la protege, o lacada en color.', muestra: 'swatch-wood' },
  { nombre: 'PVC', texto: 'Aguanta bien la humedad y pide poco cuidado.', muestra: 'swatch-pvc' },
  { nombre: 'Aluminio', texto: 'Ligero, resistente y de líneas finas.', muestra: 'swatch-alu' },
  { nombre: 'Vidrio', texto: 'Para que la luz pase de una habitación a otra.', muestra: 'swatch-glass' },
  { nombre: 'Herrajes', texto: 'Bisagras, cerraduras, tiradores y guías.', muestra: 'swatch-metal' },
]

export function Proceso() {
  return (
    <section aria-labelledby="proceso" className="bg-cal py-20 md:py-32">
      <Container>
        <h2 id="proceso" className="titulo max-w-[16ch] text-[clamp(2.8rem,6.4vw,5.6rem)]">
          De la primera medida al último tornillo
        </h2>
      </Container>
      <div aria-hidden="true" className="metro mt-14 md:mt-20" />
      <Container>
        <ol className="grid gap-x-10 gap-y-10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {PASOS.map((p, i) => (
            <li key={p.verbo}>
              <h3 className="titulo text-[2.5rem]">
                {i + 1}. {p.verbo}
              </h3>
              <p className="mt-3 max-w-[30ch] text-tinta-suave">{p.texto}</p>
            </li>
          ))}
        </ol>
        <HuecoFoto className="mt-12 min-h-[260px]">Unas manos trabajando la madera en el taller, en horizontal.</HuecoFoto>
      </Container>
    </section>
  )
}

export function Materiales() {
  return (
    <section id="materiales" aria-labelledby="mat" className="bg-cal pb-20 md:pb-32">
      <Container className="grid gap-10 lg:grid-cols-12">
        <h2 id="mat" className="titulo text-[clamp(2.8rem,5.4vw,4.8rem)] lg:col-span-4">
          Con qué trabajamos
        </h2>
        <ul className="lg:col-span-7 lg:col-start-6">
          {MATERIALES.map((m) => (
            <li key={m.nombre} className="grid grid-cols-[72px_1fr] items-center gap-5 py-3 md:grid-cols-[120px_9rem_1fr] md:gap-8">
              <span aria-hidden="true" className={`${m.muestra} block h-16 ring-1 ring-tinta/10 md:h-20`} />
              <div className="md:contents">
                <h3 className="titulo text-[2rem]">{m.nombre}</h3>
                <p className="leading-snug text-tinta-suave">{m.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

export function Familia() {
  return (
    <section id="taller" className="oscuro bg-sapelli py-20 text-white md:py-32">
      <Container className="grid gap-12 md:grid-cols-12 md:items-center">
        <figure className="md:col-span-4">
          <img
            src={PHOTOS.castellana.src}
            alt={PHOTOS.castellana.alt}
            width={736}
            height={1600}
            loading="lazy"
            decoding="async"
            className="mx-auto h-auto max-h-[70vh] w-auto md:max-h-[86vh]"
          />
          <figcaption className="mx-auto mt-4 max-w-[34ch] text-[17px] text-white/85">
            La puerta de la portada es esta. Aquí está en el taller, con el cartón de embalar todavía puesto.
          </figcaption>
        </figure>
        <div className="md:col-span-7 md:col-start-6">
          <h2 className="titulo text-[clamp(3rem,7.4vw,6.6rem)]">Una familia, un oficio</h2>
          <div className="mt-8 max-w-[52ch] space-y-5 text-[19px] text-white/90 md:text-[21px]">
            <p>
              Llevamos más de 30 años trabajando la carpintería. En 2007 abrimos Ecopuerta Factory, nuestro taller en
              Chozas de Canales.
            </p>
            <p>
              Seguimos siendo una empresa pequeña y familiar. Medimos, fabricamos y montamos nosotros, y el trato es de
              persona a persona.
            </p>
          </div>
          <HuecoFoto className="mt-10 min-h-[300px]">La familia en el taller, con luz de ventana. Es la foto más importante de la web.</HuecoFoto>
        </div>
      </Container>
    </section>
  )
}

export function Visita() {
  const ruta = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(MAPS_QUERY)}`
  return (
    <section id="donde" className="bg-cal">
      <div className="grid md:grid-cols-12">
        <div className="px-5 py-20 sm:px-8 md:col-span-5 md:py-28 md:pl-12 xl:pl-[max(3rem,calc((100vw_-_1320px)/2_+_3rem))]">
          <h2 className="titulo text-[clamp(2.8rem,5.4vw,4.8rem)]">Ven a ver el taller</h2>
          <address className="mt-7 text-[20px] not-italic leading-relaxed">
            {ADDRESS.street}
            <br />
            {ADDRESS.area}
            <br />
            {ADDRESS.city}
          </address>
          <a href={ruta} target="_blank" rel="noreferrer" className="btn mt-8 bg-hoja text-white hover:bg-pared">
            Cómo llegar
          </a>
        </div>
        <div className="relative min-h-[380px] bg-salvia md:col-span-7 md:min-h-[560px]">
          <iframe
            title="Vista aérea del taller en el Polígono El Laurel"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(MAPS_QUERY)}&t=k&z=17&ie=UTF8&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      </div>
    </section>
  )
}
