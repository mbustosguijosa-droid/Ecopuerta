import { useEffect, useState, type FormEvent } from 'react'
import { Container } from './ui'
import { FacebookIcon, InstagramIcon } from './Icons'
import { CONTACT_EMAIL, FACEBOOK_URL, INSTAGRAM_URL, QUOTE_TYPES, type Peticion } from '../data'

/** Presupuesto: prepara un correo con los datos ya escritos. */
export default function Quote() {
  const [tipos, setTipos] = useState<string[]>([])
  const [mensaje, setMensaje] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [copiado, setCopiado] = useState(false)

  // Lo que se elige más arriba (un servicio o el boceto) llega ya puesto
  useEffect(() => {
    const on = (e: Event) => {
      const p = (e as CustomEvent<Peticion>).detail
      setTipos((c) => (c.includes(p.tipo) ? c : [...c, p.tipo]))
      const boceto = p.mensaje
      if (boceto) setMensaje((c) => boceto + c.replace(/^He dibujado esta puerta en la web:\n(- .*\n)+\n?/, ''))
    }
    window.addEventListener('ecopuerta:peticion', on)
    return () => window.removeEventListener('ecopuerta:peticion', on)
  }, [])

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const cuerpo = [
      `Nombre: ${f.get('nombre')}`,
      f.get('telefono') && `Teléfono: ${f.get('telefono')}`,
      f.get('zona') && `Localidad: ${f.get('zona')}`,
      tipos.length > 0 && `Necesito: ${tipos.join(', ')}`,
      `\n${mensaje}`,
    ]
      .filter(Boolean)
      .join('\n')
    const asunto = `Presupuesto: ${tipos[0] ?? 'consulta'} (${f.get('nombre')})`
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`
    setEnviado(true)
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      /* sin portapapeles, el correo sigue a la vista */
    }
  }

  const campo =
    'mt-2 block w-full rounded-[4px] border border-tinta/45 bg-white px-4 py-3 text-[18px] text-tinta placeholder:text-tinta-suave focus:border-hoja'

  return (
    <section id="presupuesto" className="oscuro bg-pared py-20 text-white md:py-32">
      <Container className="grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="titulo text-[clamp(3.2rem,7vw,6.2rem)]">Cuéntanos qué necesitas</h2>
          <p className="mt-6 max-w-[36ch] text-[19px] text-white/90 md:text-[21px]">
            Escríbenos y te preparamos un presupuesto. Te contesta la familia.
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-10 block w-fit text-[clamp(1.6rem,2.6vw,2.1rem)] font-semibold underline decoration-2 underline-offset-8 hover:text-brote"
          >
            {CONTACT_EMAIL}
          </a>
          <button type="button" onClick={copiar} className="btn mt-5 ring-2 ring-inset ring-white/45 hover:bg-white/10">
            <span aria-live="polite">{copiado ? 'Dirección copiada' : 'Copiar dirección'}</span>
          </button>
          <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-2">
            {[
              { href: INSTAGRAM_URL, texto: 'Instagram', Icono: InstagramIcon },
              { href: FACEBOOK_URL, texto: 'Facebook', Icono: FacebookIcon },
            ].map(({ href, texto, Icono }) => (
              <li key={texto}>
                <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2.5 hover:text-brote">
                  <Icono className="h-6 w-6" />
                  {texto}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={enviar} className="flex flex-col gap-6 rounded-[4px] bg-cal p-5 text-tinta sm:p-8 md:p-10 lg:col-span-7">
          <fieldset>
            <legend className="mb-3 font-semibold">¿Qué necesitas?</legend>
            <div className="flex flex-wrap gap-2">
              {QUOTE_TYPES.map((t) => (
                <label
                  key={t}
                  className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-[4px] bg-white px-4 leading-tight ring-1 ring-inset ring-tinta/35 has-[:checked]:bg-salvia has-[:checked]:ring-2 has-[:checked]:ring-hoja"
                >
                  <input
                    type="checkbox"
                    checked={tipos.includes(t)}
                    onChange={() => setTipos((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))}
                    className="h-5 w-5 accent-[#2b7343]"
                  />
                  {t}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6 sm:grid-cols-2">
            <label className="font-semibold">
              Nombre
              <input name="nombre" required autoComplete="name" className={`${campo} font-normal`} />
            </label>
            <label className="font-semibold">
              Teléfono <span className="font-normal text-tinta-suave">(si quieres)</span>
              <input name="telefono" type="tel" autoComplete="tel" className={`${campo} font-normal`} />
            </label>
          </div>
          <label className="font-semibold">
            Localidad <span className="font-normal text-tinta-suave">(si quieres)</span>
            <input name="zona" autoComplete="address-level2" className={`${campo} font-normal`} />
          </label>
          <label className="font-semibold">
            Tu idea
            <textarea
              name="mensaje"
              required
              rows={7}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Medidas aproximadas, acabado que te gusta…"
              className={`${campo} resize-y font-normal`}
            />
          </label>
          <div>
            <button type="submit" className="btn w-full bg-hoja text-white hover:bg-pared sm:w-auto">
              Preparar correo
            </button>
            <p className="mt-3 text-[17px] text-tinta-suave" role="status">
              {enviado
                ? `¿No se ha abierto tu correo? Escríbenos a ${CONTACT_EMAIL}.`
                : 'Se abre tu correo con todo escrito. Solo tienes que enviarlo.'}
            </p>
          </div>
        </form>
      </Container>
    </section>
  )
}
