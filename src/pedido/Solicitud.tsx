import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Aviso, Boton, Campo, Enlace, Icono, Resumen } from '../sistema'
import { CORREO, carta } from '../datos'
import { TOPE, limpiar, validarContacto, type CampoContacto, type Contacto } from './contacto.ts'
import { enlace } from './diseno.ts'
import type { Fallo, Hecho } from './envio.ts'
import { memoria } from './estado.ts'
import { ficha, renglones } from './ficha.ts'
import { REGLAS } from './reglas.ts'
import type { Diseno } from './tipos'

/** Casilla de aceptar: el sistema tiene cerrojos para encender y apagar, pero no para firmar */
function Casilla({ valor, alCambiar, error, children }: { valor: boolean; alCambiar: (v: boolean) => void; error?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="p-casilla">
      <label>
        <input type="checkbox" checked={valor} aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} onChange={(e) => alCambiar(e.target.checked)} />
        <span className="p-casilla-caja" aria-hidden="true"><Icono n="visto" t={20} /></span>
        <span>{children}</span>
      </label>
      <p className="s-error" id={id} role="alert">{error && <><Icono n="aviso" t={18} />{error}</>}</p>
    </div>
  )
}

/** La ficha en una pestaña nueva, hecha en el propio navegador */
function VerFicha({ d, imagen, contacto = null, hecho = null }: { d: Diseno; imagen: string | null; contacto?: Contacto | null; hecho?: Hecho | null }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const h = ficha({ diseno: d, contacto: contacto && limpiar(contacto), referencia: hecho?.referencia ?? null, fecha: hecho ? new Date(hecho.fecha) : new Date(), imagen })
    const u = URL.createObjectURL(new Blob([h], { type: 'text/html;charset=utf-8' }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [d, imagen, contacto, hecho])
  return <Boton segundo corto icono="descargar" href={url || undefined} target="_blank" rel="noopener">Ver la ficha<span className="s-oculto"> (se abre en otra pestaña)</span></Boton>
}

function Compartir({ d }: { d: Diseno }) {
  const [hecho, setHecho] = useState<'si' | 'no' | null>(null)
  const url = enlace(d, location.href)
  useEffect(() => setHecho(null), [d])
  return (
    <>
      <Boton segundo corto icono={hecho === 'si' ? 'visto' : 'copiar'} onClick={() => (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => setHecho('si'), () => setHecho('no'))}>
        {hecho === 'si' ? 'Enlace copiado' : 'Copiar el enlace'}
      </Boton>
      <span className="s-oculto" role="status">{hecho === 'si' && 'Enlace copiado. Quien lo abra verá esta puerta.'}</span>
      {hecho === 'no' && <div className="p-todo"><Campo nombre="Copia este enlace" readOnly value={url} onFocus={(e) => e.currentTarget.select()} /></div>}
    </>
  )
}

const PASO: Record<string, number> = { Diseño: 1, 'Ancho de la hoja': 0, 'Alto de la hoja': 0, Dibujo: 1, Bisagras: 3, 'Para abrir': 3, 'Color del herraje': 3, Mirilla: 3 }
const filasDe = (d: Diseno) => renglones(d).map(([n, v]) => ({ n, v, paso: n.startsWith('Acabado') ? 2 : PASO[n] }))
export type Fase = 'resumen' | 'datos' | 'revision' | 'enviado'
type Props = { d: Diseno; imagen: string | null; fase: Fase; pasa: (f: Fase) => void; ir: (paso: number) => void; cerrar: () => void; /** Donde va el botón principal */ pie: HTMLElement | null; /** Avisa de que se está mandando */ ocupa: (si: boolean) => void }

export default function Solicitud({ d, imagen, fase, pasa, ir, cerrar, pie, ocupa }: Props) {
  const [c, setC] = useState(memoria.contacto)
  const [si, setSi] = useState(memoria.consentimiento)
  const [errores, setErrores] = useState<Partial<Record<CampoContacto, string>>>({})
  const [enviando, setEnviando] = useState(false)
  const [mal, setMal] = useState<Fallo | null>(null)
  const [hecho, setHecho] = useState<Hecho | null>(null)
  const [web, setWeb] = useState('')
  const forma = useRef<HTMLFormElement>(null)
  useEffect(() => { memoria.contacto = c; memoria.consentimiento = si }, [c, si])
  // Al fallar, el foco va al primer dato que hay que arreglar
  const alFallo = useRef(false)
  useEffect(() => {
    if (!alFallo.current) return
    alFallo.current = false
    forma.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [errores])

  const correo = useMemo(() => carta('Una puerta de la web', `Hola:\n\nHe hecho esta puerta en vuestra web:\n${renglones(d).map(([a, b]) => `${a}: ${b}`).join('\n')}\n\n${enlace(d, location.href)}\n`), [d])
  const campo = (k: keyof Contacto) => ({
    value: c[k], maxLength: TOPE[k], error: errores[k],
    onChange: (e: { target: { value: string } }) => { setC({ ...c, [k]: e.target.value }); if (errores[k]) setErrores({ ...errores, [k]: undefined }) },
  })
  const revisa = () => {
    const e = validarContacto(c, si)
    alFallo.current = e.length > 0
    setErrores(Object.fromEntries(e.map((x) => [x.campo, x.texto])))
    return !e.length
  }
  const enviar = async () => {
    if (enviando) return
    setEnviando(true)
    ocupa(true)
    setMal(null)
    const r = await memoria.enviar({ version: REGLAS.version, diseno: d, contacto: limpiar(c), consentimiento: si, imagen, web })
    setEnviando(false)
    ocupa(false)
    if (r.ok) { setHecho(r); pasa('enviado'); return }
    setMal(r)
    const suyos = r.errores?.filter((e) => e.campo in c || e.campo === 'consentimiento')
    if (suyos?.length) { alFallo.current = true; setErrores(Object.fromEntries(suyos.map((x) => [x.campo, x.texto]))); pasa('datos') }
  }
  const prueba = !REGLAS.confirmado
  const principal = (b: ReactNode) => pie && createPortal(b, pie)

  if (fase === 'resumen')
    return (
      <>
        <Resumen filas={filasDe(d)} cambiar={ir} />
        <div className="s-botones p-extras"><VerFicha d={d} imagen={imagen} /><Compartir d={d} /></div>
        <p className="s-menor s-suave">Pedirla no te obliga a nada. El taller confirma las medidas contigo antes de fabricar.</p>
        {principal(<Boton key="pedir" ancho onClick={() => pasa('datos')}>Pedir esta puerta</Boton>)}
      </>
    )

  if (fase === 'datos')
    return (
      <form ref={forma} id="p-forma" className="p-forma" noValidate onSubmit={(e) => { e.preventDefault(); if (revisa()) pasa('revision') }}>
        <Campo nombre="Tu nombre" autoComplete="name" {...campo('nombre')} />
        <Campo nombre="Tu correo" type="email" autoComplete="email" inputMode="email" spellCheck={false} autoCapitalize="none" {...campo('correo')} />
        <Campo nombre="Tu teléfono" type="tel" autoComplete="tel" {...campo('telefono')} />
        <Campo nombre="Población donde va la puerta" autoComplete="address-level2" {...campo('poblacion')} />
        <Campo nombre="Cuéntanos algo más" opcional largo ayuda="Por ejemplo, lo que mide el hueco o qué puerta hay ahora." {...campo('observaciones')} />
        <div className="p-web" aria-hidden="true"><label>Web<input tabIndex={-1} autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} /></label></div>
        <Casilla valor={si} alCambiar={(v) => { setSi(v); if (errores.consentimiento) setErrores({ ...errores, consentimiento: undefined }) }} error={errores.consentimiento}>
          Acepto que Ecopuerta use estos datos para responder a esta solicitud.
        </Casilla>
        <details className="p-privado">
          <summary>Qué hacemos con tus datos</summary>
          <p>Los usamos solo para responderte y preparar la ficha de tu puerta. Para verlos, corregirlos o borrarlos, escribe a {CORREO}.</p>
        </details>
        {principal(<Boton key="revisar" ancho type="submit" form="p-forma">Revisar la solicitud</Boton>)}
      </form>
    )

  if (fase === 'revision')
    return (
      <>
        {mal && (
          <Aviso clase="error" titulo="No se ha enviado">
            {mal.texto} {mal.codigo !== 'datos' && <Enlace href={correo}>Mandarla por correo</Enlace>}
          </Aviso>
        )}
        {!mal && <Aviso titulo="El taller confirma las medidas antes de fabricar">
          {prueba ? 'Además, la web está en pruebas: este envío sirve para probar y no se fabricará nada con él.' : 'Te escribiremos para quedar en lo que falte.'}
        </Aviso>}
        <Resumen filas={filasDe(d)} cambiar={ir} />
        <h3 className="s-texto p-tus">Tus datos <Boton segundo corto icono="editar" aria-disabled={enviando || undefined} onClick={() => !enviando && pasa('datos')}>Cambiar</Boton></h3>
        <Resumen filas={[{ n: 'Nombre', v: c.nombre }, { n: 'Correo', v: c.correo }, { n: 'Teléfono', v: c.telefono }, { n: 'Población', v: c.poblacion }, { n: 'Observaciones', v: <span className="p-largo">{c.observaciones.trim() || 'Ninguna'}</span> }]} />
        {principal(<Boton key="enviar" ancho aria-disabled={enviando || undefined} aria-busy={enviando || undefined} onClick={enviar}>
          {enviando ? 'Enviando' : mal ? 'Volver a intentarlo' : prueba ? 'Enviar la prueba' : 'Enviar mi puerta'}
        </Boton>)}
      </>
    )

  return hecho && (
    <>
      <div className="p-hecha"><span className="p-sello" aria-hidden="true"><Icono n="visto" t={34} /></span><p className="p-ref"><span className="s-menor s-suave">Tu referencia</span><strong className="s-pieza">{hecho.referencia}</strong></p></div>
      <p className="s-texto">{hecho.prueba ? 'La web está en pruebas: el taller no fabricará nada con este envío.' : 'El taller te escribirá para confirmar las medidas antes de fabricar.'}</p>
      {hecho.correo === 'enviado'
        ? <Aviso clase="bien" titulo="Te mandamos una copia">Va a {c.correo}. Si no la ves, mira en el correo no deseado.</Aviso>
        : (
          <>
            <Aviso titulo="La copia no ha salido todavía">Tu solicitud está guardada con su referencia. Solo falta el correo.</Aviso>
            <Boton segundo icono="correo" aria-disabled={enviando || undefined} onClick={enviar}>{enviando ? 'Enviando' : 'Volver a mandar el correo'}</Boton>
          </>
        )}
      <div className="s-botones"><VerFicha d={d} imagen={imagen} contacto={c} hecho={hecho} /><Boton segundo corto onClick={() => ir(0)}>Hacer otra puerta</Boton></div>
      {principal(<Boton key="volver" ancho onClick={cerrar}>Volver a las puertas</Boton>)}
    </>
  )
}
