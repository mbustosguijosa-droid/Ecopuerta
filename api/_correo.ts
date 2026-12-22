import type { Correo } from './_nucleo.ts'

const base64 = (s: string) => {
  let b = ''
  for (const v of new TextEncoder().encode(s)) b += String.fromCharCode(v)
  return btoa(b)
}

/** Resend. Para usar otro proveedor basta con otra función que devuelva un `Correo`. */
export const correoResend = (clave: string, desde: string, pide = fetch): Correo => ({
  async enviar(c) {
    const r = await pide('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}`, 'idempotency-key': c.clave },
      body: JSON.stringify({
        from: desde, to: [c.para], reply_to: c.responderA, subject: c.asunto, html: c.html,
        attachments: [{ filename: c.adjunto.nombre, content: base64(c.adjunto.html), content_type: 'text/html' }],
      }),
    })
    if (!r.ok) throw new Error(`correo ${r.status}`)
  },
})
