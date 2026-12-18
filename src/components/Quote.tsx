import { motion } from 'framer-motion'
import { useEffect, useState, type FormEvent } from 'react'
import { SectionTitle, reveal } from './ui'
import { FacebookIcon, InstagramIcon } from './Icons'
import { CONTACT_EMAIL, FACEBOOK_URL, INSTAGRAM_URL, QUOTE_TYPES } from '../data'

/**
 * Formulario de presupuesto: prepara un correo con los datos rellenos.
 * (Más adelante se puede guardar en Supabase o enviar directamente.)
 */
export default function Quote() {
  const [types, setTypes] = useState<string[]>([])
  const [sent, setSent] = useState(false)
  const [copied, setCopied] = useState(false)

  // "Pedir presupuesto" desde un servicio deja marcada su opción
  useEffect(() => {
    const onTipo = (e: Event) => {
      const t = (e as CustomEvent<string>).detail
      setTypes((cur) => (cur.includes(t) ? cur : [...cur, t]))
    }
    window.addEventListener('ecopuerta:tipo', onTipo)
    return () => window.removeEventListener('ecopuerta:tipo', onTipo)
  }, [])

  const toggle = (t: string) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const body = [
      `Nombre: ${f.get('nombre')}`,
      f.get('telefono') ? `Teléfono: ${f.get('telefono')}` : null,
      f.get('zona') ? `Localidad: ${f.get('zona')}` : null,
      types.length ? `Me interesa: ${types.join(', ')}` : null,
      '',
      String(f.get('mensaje') || ''),
    ]
      .filter((l) => l !== null)
      .join('\n')
    const subject = `Presupuesto · ${types[0] ?? 'Consulta'} · ${f.get('nombre')}`
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setSent(true)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin portapapeles: no pasa nada */
    }
  }

  const field =
    'w-full rounded-[6px] border border-white/15 bg-white/[0.04] px-4 py-3.5 text-base text-white placeholder:text-white/40 outline-none transition-colors focus:border-eco-light focus:bg-white/[0.07]'
  const label = 'text-[15px] text-white/75'

  return (
    <section id="presupuesto" aria-label="Pedir presupuesto" className="on-dark scroll-mt-20 bg-night text-white">
      <div className="mx-auto grid max-w-page items-start gap-14 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-12 lg:gap-10 lg:px-12">
        <div className="lg:col-span-5">
          <SectionTitle intro="Cuéntanos qué necesitas y te preparamos un presupuesto sin compromiso. Te responde la familia, personalmente.">
            Hablemos de tu <span className="em">proyecto</span>
          </SectionTitle>

          <motion.div {...reveal} className="mt-10 space-y-6">
            <div>
              <p className="text-[15px] text-white/60">Escríbenos a</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-heading text-3xl tracking-[-0.01em] underline decoration-white/25 underline-offset-[8px] transition-colors hover:decoration-eco-light md:text-4xl"
                >
                  {CONTACT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={copy}
                  className="h-10 rounded-full px-4 text-sm text-white/80 ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/10"
                >
                  <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
            <div className="flex gap-3">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram de Ecopuerta Factory"
                className="flex h-12 w-12 items-center justify-center rounded-full ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/10"
              >
                <InstagramIcon className="h-5 w-5" />
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook de Ecopuerta Factory"
                className="flex h-12 w-12 items-center justify-center rounded-full ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/10"
              >
                <FacebookIcon className="h-5 w-5" />
              </a>
            </div>
          </motion.div>
        </div>

        <motion.form
          {...reveal}
          onSubmit={onSubmit}
          className="flex flex-col gap-6 rounded-[10px] bg-white/[0.035] p-6 ring-1 ring-inset ring-white/10 md:p-10 lg:col-span-7"
        >
          <fieldset>
            <legend className={`${label} mb-3`}>¿Qué necesitas?</legend>
            <div className="flex flex-wrap gap-2">
              {QUOTE_TYPES.map((t) => {
                const on = types.includes(t)
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(t)}
                    className={`min-h-[44px] rounded-full px-4 text-[15px] transition-colors ${
                      on ? 'bg-eco-light text-ink' : 'text-white/85 ring-1 ring-inset ring-white/20 hover:ring-white/45'
                    }`}
                  >
                    {t}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className={label}>Nombre</span>
              <input name="nombre" required autoComplete="name" className={field} />
            </label>
            <label className="flex flex-col gap-2">
              <span className={label}>Teléfono (opcional)</span>
              <input name="telefono" type="tel" autoComplete="tel" className={field} />
            </label>
          </div>
          <label className="flex flex-col gap-2">
            <span className={label}>¿Dónde es la obra? (opcional)</span>
            <input name="zona" autoComplete="address-level2" className={field} placeholder="Localidad" />
          </label>
          <label className="flex flex-col gap-2">
            <span className={label}>Cuéntanos un poco</span>
            <textarea
              name="mensaje"
              required
              rows={5}
              className={`${field} resize-y`}
              placeholder="Medidas aproximadas, acabado que te gusta, plazos…"
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-[15px] font-medium text-ink transition-colors hover:bg-eco-light"
            >
              Preparar correo
            </button>
            <p className="text-sm text-white/55">Se abre tu correo con el mensaje listo para enviar.</p>
          </div>
          {sent && (
            <p className="text-[15px] text-white/80" role="status">
              Si no se ha abierto tu correo, escríbenos directamente a{' '}
              <span className="text-eco-light">{CONTACT_EMAIL}</span>.
            </p>
          )}
        </motion.form>
      </div>
    </section>
  )
}
