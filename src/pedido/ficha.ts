import type { Contacto } from './contacto.ts'
import { alzado, planta } from './dibujo.ts'
import { leerImagen } from './imagen.ts'
import { NOMBRE_HERRAJE, NOMBRE_TIRADOR, REGLAS, nombreAcabado } from './reglas.ts'
import type { Diseno } from './tipos'

/** Todo lo que escribe el cliente pasa por aquí antes de entrar en la ficha */
export const escapar = (s: string) => s.replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`)

export type DatosFicha = {
  diseno: Diseno
  contacto: Contacto | null
  /** null: borrador que aún no se ha enviado */
  referencia: string | null
  fecha: Date
  /** data:image/... ; se descarta si no es una imagen de verdad */
  imagen?: string | null
}

/** Lo que se dice de la puerta en el resumen, la ficha y el correo: siempre con las mismas palabras. */
export function renglones(d: Diseno): [string, string][] {
  const r = REGLAS.modelos[d.modelo]
  return [
    ['Diseño', r.nombre],
    ['Ancho de la hoja', `${d.ancho} mm`],
    ['Alto de la hoja', `${d.alto} mm`],
    ...r.partes.map(([p, n]): [string, string] => [`Acabado: ${n.toLowerCase()}`, nombreAcabado(d[p])]),
    ['Dibujo', r.filas ? `${d.filas} ${r.filas.de}` : r.fijo ?? ''],
    ['Bisagras', `A la ${d.mano}, vista desde el lado hacia el que se abre`],
    ['Para abrir', NOMBRE_TIRADOR[d.tirador]],
    ['Color del herraje', NOMBRE_HERRAJE[d.herraje]],
    ['Mirilla', d.mirilla ? 'Sí' : 'No'],
  ]
}

const dia = (f: Date) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' }).format(f)
const tabla = (f: [string, string][]) => `<table>${f.map(([a, b]) => `<tr><th scope="row">${escapar(a)}</th><td>${escapar(b)}</td></tr>`).join('')}</table>`

const ESTILO = `
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0}
html{background:#dfe4e5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:10.5pt/1.45 "Helvetica Neue",Arial,sans-serif;color:#1b2a30}
.hoja{position:relative;width:210mm;height:297mm;margin:8mm auto;padding:14mm 15mm 12mm;background:#fff;overflow:hidden;display:flex;flex-direction:column}
@media print{html{background:#fff}.hoja{margin:0;break-after:page}.hoja:last-child{break-after:auto}}
header{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:4mm;border-bottom:.6mm solid #1b2a30}
h1{font-size:19pt;line-height:1.1;letter-spacing:-.01em}
header p{text-align:right}header b{display:block;font-size:14pt;font-variant-numeric:tabular-nums}
.prueba{margin-top:4mm;padding:3mm 4mm;background:#a3271f;color:#fff;font-size:13pt;font-weight:700;text-align:center}
.prueba small{display:block;font-size:9.5pt;font-weight:400}
.ojo{margin-top:4mm;font-size:12pt}

/* La segunda crece si el cliente escribe mucho: nunca se corta nada */
.hoja:last-child{height:auto;min-height:297mm;overflow:visible}
.cuerpo{display:grid;grid-template-columns:auto 1fr;gap:9mm;margin-top:5mm;flex:1;min-height:0}
.cuerpo svg{display:block;max-width:none}
figcaption{margin-top:2mm;font-size:8.5pt;color:#4d5d64;max-width:76mm}
h2{font-size:12.5pt;margin-bottom:1.5mm}
table{width:100%;border-collapse:collapse}
th,td{padding:1.7mm 0;border-bottom:.2mm solid #c5cfd2;text-align:left;vertical-align:top}
th{width:46%;padding-right:3mm;font-weight:400;color:#4d5d64}td{font-weight:700;overflow-wrap:anywhere}
.foto{display:block;margin:0 auto 4mm;max-width:100%;max-height:74mm;object-fit:contain}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:8mm}
.planta svg{display:block;width:100%;height:auto}
.obs{margin-top:8mm}.obs p{white-space:pre-wrap;overflow-wrap:anywhere;padding:3mm;border:.2mm solid #8b999e;min-height:26mm;font-size:9.5pt;line-height:1.35}
.avisos{margin-top:8mm;padding-left:5mm}.avisos li{margin-bottom:1.2mm}
footer{margin-top:auto;padding-top:3mm;border-top:.2mm solid #8b999e;font-size:8.5pt;color:#4d5d64;display:flex;justify-content:space-between}`

/** Documento HTML completo de dos A4: sin guiones, sin peticiones de red y con la letra del sistema. */
export function ficha({ diseno: d, contacto: c, referencia, fecha, imagen }: DatosFicha): string {
  const ref = escapar(referencia ?? 'Borrador sin enviar')
  const prueba = !REGLAS.confirmado
  const foto = leerImagen(imagen)
  const marca = prueba ? '<p class="prueba">PRUEBA, NO FABRICAR<small>El taller todavía no ha confirmado las medidas y opciones de la web.</small></p>' : ''
  const cabeza = `<header><h1>Ecopuerta<br>Ficha de puerta</h1><p><b>${ref}</b>${escapar(dia(fecha))}</p></header>${marca}`
  const pie = (n: number) => `<footer><span>${ref}${prueba ? ' · PRUEBA, NO FABRICAR' : ''} · Reglas ${escapar(REGLAS.version)}</span><span>Página ${n} de 2</span></footer>`
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<meta name="robots" content="noindex"><title>Ficha ${ref}</title><style>${ESTILO}</style></head><body>
<section class="hoja">${cabeza}
<p class="ojo"><b>Hoja de ${d.ancho} × ${d.alto} mm.</b> Son las medidas de la hoja, no las del hueco de la pared.</p>
<div class="cuerpo"><figure>${alzado(d)}<figcaption>Alzado a escala 1:20 si se imprime al 100 %. Vista desde el lado hacia el que se abre la puerta. Solo mandan las dos cotas; el resto del dibujo es orientativo.</figcaption></figure>
<div>${foto ? `<img class="foto" src="${foto}" alt="Imagen de la puerta elegida">` : ''}<h2>La puerta</h2>${tabla(renglones(d))}</div></div>
${pie(1)}</section>
<section class="hoja">${cabeza}
<div class="dos"><figure class="planta"><h2>Cómo se abre</h2>${planta(d)}<figcaption>Vista desde arriba, a escala propia. Bisagras a la ${d.mano} para quien está en el lado hacia el que se abre.</figcaption></figure>
<div><h2>Contacto</h2>${c ? tabla([['Nombre', c.nombre], ['Correo', c.correo], ['Teléfono', c.telefono], ['Población de montaje', c.poblacion]]) : '<p>Todavía sin datos: es un borrador.</p>'}</div></div>
<div class="obs"><h2>Observaciones del cliente</h2><p>${escapar(c?.observaciones || 'Ninguna.')}</p></div>
<ul class="avisos"><li><b>El taller confirma las medidas antes de fabricar.</b> Esta ficha es una solicitud, no una orden de fabricación.</li><li>Ancho y alto son de la hoja, en milímetros. No son las medidas del hueco ni las del cerco.</li><li>El color de la imagen es orientativo. El acabado se decide con la muestra delante.</li></ul>
${pie(2)}</section>
</body></html>`
}
