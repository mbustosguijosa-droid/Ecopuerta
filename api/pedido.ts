import { correoResend } from './_correo.ts'
import { atender } from './_nucleo.ts'
import { almacenSupabase } from './_supabase.ts'
import { fallo } from '../src/pedido/envio.ts'

declare const process: { env: Record<string, string | undefined> }

/** POST /api/pedido. Las claves viven solo en las variables de entorno del servidor (ver docs/pedidos.md). */
export async function POST(r: Request): Promise<Response> {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, PEDIDOS_SECRETO, CORREO_CLAVE, CORREO_DESDE, CORREO_TALLER } = process.env
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !PEDIDOS_SECRETO || !CORREO_CLAVE || !CORREO_DESDE || !CORREO_TALLER) {
    console.error('pedido: faltan variables de entorno')
    return new Response(JSON.stringify(fallo('servicio')), { status: 503, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
  }
  return atender(r, {
    almacen: almacenSupabase(SUPABASE_URL, SUPABASE_ANON_KEY, PEDIDOS_SECRETO),
    correo: correoResend(CORREO_CLAVE, CORREO_DESDE),
    taller: CORREO_TALLER, secreto: PEDIDOS_SECRETO,
    // Vercel escribe esta cabecera y no deja que la ponga quien llama
    ip: r.headers.get('x-real-ip') ?? 'sin-ip',
  })
}
