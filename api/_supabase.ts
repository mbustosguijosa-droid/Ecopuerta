import { Rechazo, type Almacen, type Guardado } from './_nucleo.ts'

/** Guarda en Supabase con la clave anónima: solo puede llamar a dos funciones y no puede leer pedidos. */
export function almacenSupabase(url: string, clave: string, secreto: string, pide = fetch): Almacen {
  const rpc = async (fn: string, cuerpo: object) => {
    const r = await pide(`${url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(cuerpo),
      headers: { 'content-type': 'application/json', apikey: clave, authorization: `Bearer ${clave}` },
    })
    const x = await r.json().catch(() => null)
    if (r.ok) return x
    const m = (x as { message?: unknown } | null)?.message
    throw new Rechazo(m === 'limite' || m === 'repetido' || m === 'version' || m === 'datos' ? m : 'servicio')
  }
  return {
    crear: (p) => rpc('crear_pedido', { p_secreto: secreto, p_clave: p.clave, p_version: p.version, p_diseno: p.diseno, p_contacto: p.contacto, p_huella: p.huella }) as Promise<Guardado>,
    avisado: async (c) => { await rpc('pedido_avisado', { p_secreto: secreto, p_clave: c }) },
  }
}
