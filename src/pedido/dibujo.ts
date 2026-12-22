import { ACABADOS, type NombreAcabado } from '../puerta/acabados.ts'
import { MADERAS } from './reglas.ts'
import type { Diseno } from './tipos'

/** El despiece de cada modelo en milímetros, y sus dibujos en SVG. De aquí salen las miniaturas, el alzado y la planta. */
export type Trozo = { papel: 'hoja' | 'panel' | 'placa' | 'moldura' | 'liston' | 'ranura' | 'montante' | 'travesano' | 'peinazo'; x: number; y: number; w: number; h: number; tumbada?: boolean }

/** Origen abajo a la izquierda. Es orientativo y sigue las proporciones de src/mundo/hoja.ts: solo el ancho y el alto de la hoja son cotas del pedido. */
export function despiece({ modelo, ancho: W, alto: H, filas }: Diseno): Trozo[] {
  const p: Trozo[] = []
  const pon = (papel: Trozo['papel'], x0: number, y0: number, x1: number, y1: number, tumbada = x1 - x0 > y1 - y0) => p.push({ papel, x: x0, y: y0, w: x1 - x0, h: y1 - y0, tumbada })
  const pareja = (x0: number, x1: number, y: number, h: number) => pon('placa', x0, y, x1, y + h, true)
  if (modelo === 'castellana') {
    const m = Math.min(118, W * 0.14), tr = 58, pe = 52, abajo = 105, arriba = m * 0.9
    pon('montante', 0, 0, m, H)
    pon('montante', W - m, 0, W, H)
    const n = Math.max(1, filas)
    const h = (H - abajo - arriba - tr * (n - 1)) / n
    pon('travesano', m, 0, W - m, abajo)
    pon('travesano', m, H - arriba, W - m, H)
    for (let i = 0; i < n; i++) {
      // Contando desde arriba: tres, dos, tres, dos
      const y1 = H - arriba - i * (h + tr)
      const c = i % 2 ? 2 : 3
      const w = (W - 2 * m - pe * (c - 1)) / c
      for (let k = 0; k < c; k++) {
        const x = m + k * (w + pe)
        pon('panel', x, y1 - h, x + w, y1)
        if (k) pon('peinazo', x - pe, y1 - h, x, y1, false)
      }
      if (i < n - 1) pon('travesano', m, y1 - h - tr, W - m, y1 - h)
    }
    return p
  }
  pon('hoja', 0, 0, W, H, false)
  if (modelo === 'entrada') {
    const m = Math.min(100, W * 0.115), z = H * 0.165, pe = 62, r = 36
    pon('panel', m, m, W - m, z + m * 0.6, true)
    const [x0, x1, y0, y1] = [m, W - m, z + m * 1.5, H - m]
    pon('liston', x0 - 20, y0 - 20, x1 + 20, y1 + 20)
    const [a, b, cab] = [x0 + r, x1 - r, (y1 - y0) * 0.15]
    pareja(a, b, y1 - r - cab, cab)
    const n = Math.max(1, filas)
    const h = (y1 - r - cab - pe - y0 - r - pe * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      const y = y0 + r + i * (h + pe)
      pareja(a, W / 2 - pe / 2, y, h)
      pareja(W / 2 + pe / 2, b, y, h)
    }
  } else if (modelo === 'lacadas') {
    const m = Math.min(130, W * 0.16)
    pon('ranura', m, 0, m, H)
    pon('ranura', W - m, 0, W - m, H)
    for (let i = 1; i < filas; i++) pon('ranura', m, (H * i) / filas, W - m, (H * i) / filas)
  } else if (modelo === 'blanca') {
    const m = Math.min(115, W * 0.14), libre = H - 170 - m - 270
    let y = 170
    for (const k of [1.6, 0.42, 1.75, 0.62]) {
      const h = (libre * k) / 4.39
      pon('moldura', m, y, W - m, y + h)
      y += h + 90
    }
  }
  return p
}

/** Dónde va cada herraje, en mm desde abajo a la izquierda. La cerradura queda enfrente de las bisagras. */
export function herrajes(d: Diseno) {
  const { ancho: W, alto: H } = d
  const s = d.mano === 'izquierda' ? 1 : -1
  const lado = W / 2 + s * (W / 2 - 62)
  const y = Math.min(1040, H * 0.51)
  const centro = d.tirador === 'pomo' && d.modelo === 'entrada'
  const n = d.modelo === 'seguridad' ? 5 : H > 2200 ? 4 : 3
  const l = Math.min(1100, H * 0.5) / 2
  return {
    lado, s,
    mirilla: d.mirilla ? { x: W / 2, y: Math.min(1520, H * 0.74) } : null,
    bombin: d.tirador === 'manilla' ? { x: lado, y: y - 45 } : { x: lado + s * 8, y: y - (d.tirador === 'pomo' && !centro ? 100 : 0) },
    pomo: d.tirador === 'pomo' ? { x: centro ? W / 2 : lado, y } : null,
    manilla: d.tirador === 'manilla' ? { x: lado, y: y + 45 } : null,
    barra: d.tirador === 'barra' ? { x: W / 2 + s * (W / 2 - 105), y0: y + 60 - l, y1: y + 60 + l } : null,
    bisagras: Array.from({ length: n }, (_, i) => ({ x: d.mano === 'izquierda' ? 0 : W, y: 200 + ((H - 400) * i) / (n - 1) })),
  }
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** Mezcla dos colores #rrggbb */
export const mezcla = (a: string, b: string, k: number) => {
  const [p, q] = [rgb(a), rgb(b)]
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
export const colorDe = (n: NombreAcabado) => mezcla(ACABADOS[n].a, ACABADOS[n].b, 0.42)
export const METAL = { laton: '#d6a545', acero: '#b9c0c4', negro: '#24272a' } as const

const n1 = (v: number) => Math.round(v * 10) / 10
type Pinta = { linea?: boolean; tinta?: string }

/** La hoja de frente, en milímetros, con el origen arriba a la izquierda. Solo lleva números y colores nuestros. */
export function hoja(d: Diseno, { linea = false, tinta = '#17302a' }: Pinta = {}): string {
  const H = d.alto
  let s = ''
  const rect = (x: number, y: number, w: number, h: number, extra: string) => (s += `<rect x="${n1(x)}" y="${n1(H - y - h)}" width="${n1(w)}" height="${n1(h)}" ${extra}/>`)
  const raya = `fill="none" stroke="${tinta}" stroke-width="3"`
  const tono = (a: NombreAcabado) => {
    const c = colorDe(a)
    return { c, luz: mezcla(c, '#ffffff', 0.2), sombra: mezcla(c, '#000000', 0.26), veta: mezcla(c, ACABADOS[a].b, 0.55), madera: MADERAS.includes(a) }
  }
  const M = tono(d.marco), P = tono(d.panel)
  let semilla = 7
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  const veta = (t: Trozo, c: string) => {
    const n = Math.max(2, Math.round((t.tumbada ? t.h : t.w) / 34))
    for (let i = 0; i < n; i++) {
      const k = (i + 0.2 + azar() * 0.6) / n, a = azar() * 0.25, b = 0.75 + azar() * 0.25, g = n1(1.5 + azar() * 3)
      if (t.tumbada) rect(t.x + t.w * a, t.y + t.h * k, t.w * (b - a), g, `fill="${c}" opacity=".45"`)
      else rect(t.x + t.w * k, t.y + t.h * a, g, t.h * (b - a), `fill="${c}" opacity=".45"`)
    }
  }
  const bisel = (t: Trozo, g: number, luz: string, sombra: string) => {
    const [x, y, X, Y] = [t.x, H - t.y - t.h, t.x + t.w, H - t.y].map(n1)
    s += `<path d="M${x} ${Y}V${y}H${X}L${n1(X - g)} ${n1(y + g)}H${n1(x + g)}V${n1(Y - g)}Z" fill="${luz}"/><path d="M${x} ${Y}H${X}V${y}L${n1(X - g)} ${n1(y + g)}V${n1(Y - g)}H${n1(x + g)}Z" fill="${sombra}"/>`
  }
  for (const t of despiece(d)) {
    if (linea) {
      rect(t.x, t.y, t.w, t.h, raya)
      if (t.papel === 'panel') rect(t.x + 24, t.y + 24, t.w - 48, t.h - 48, raya)
      if (t.papel === 'moldura' || t.papel === 'liston') rect(t.x + 30, t.y + 30, t.w - 60, t.h - 60, raya)
      continue
    }
    if (t.papel === 'liston') { bisel(t, 13, P.luz, P.sombra); bisel({ ...t, x: t.x + 13, y: t.y + 13, w: t.w - 26, h: t.h - 26 }, 13, P.sombra, P.luz); continue }
    if (t.papel === 'ranura') { rect(t.x - 2.5, t.y - 2.5, t.w + 5, t.h + 5, `fill="${M.sombra}"`); continue }
    // En la de seguridad se ve la cara; el marco es solo el canto
    const c = t.papel === 'panel' || (t.papel === 'hoja' && d.modelo === 'seguridad') ? P : M
    const dentro = (g: number) => ({ ...t, x: t.x + g, y: t.y + g, w: t.w - 2 * g, h: t.h - 2 * g })
    if (t.papel === 'moldura') {
      bisel(t, 14, c.luz, c.sombra)
      bisel(dentro(14), 14, c.sombra, c.luz)
      const u = dentro(28)
      rect(u.x, u.y, u.w, u.h, `fill="${c.c}"`)
      if (c.madera) veta({ ...u, tumbada: false }, c.veta)
      continue
    }
    rect(t.x, t.y, t.w, t.h, `fill="${c.c}"`)
    if (c.madera) veta(t, c.veta)
    if (t.papel === 'panel') { bisel(t, 9, c.sombra, c.luz); bisel(dentro(9), 18, c.luz, c.sombra) }
    else if (t.papel === 'placa') bisel(t, 7, c.luz, c.sombra)
    else if (t.papel !== 'hoja') rect(t.x, t.y, t.w, t.h, `fill="none" stroke="${c.sombra}" stroke-width="2.5" opacity=".6"`)
  }
  const q = herrajes(d)
  const f = linea ? `fill="#fff" stroke="${tinta}" stroke-width="3.5"` : `fill="${METAL[d.herraje]}" stroke="${mezcla(METAL[d.herraje], '#000000', 0.4)}" stroke-width="3"`
  const aro = (x: number, y: number, r: number) => (s += `<circle cx="${n1(x)}" cy="${n1(H - y)}" r="${r}" ${f}/>`)
  for (const b of q.bisagras) rect(b.x - 9, b.y - 50, 18, 100, `rx="8" ${f}`)
  if (q.bombin) rect(q.bombin.x - 18, q.bombin.y - 45, 36, 90, `rx="${d.tirador === 'manilla' ? 18 : 8}" ${f}`)
  if (q.mirilla) { aro(q.mirilla.x, q.mirilla.y, 17); aro(q.mirilla.x, q.mirilla.y, 6) }
  if (q.pomo) { aro(q.pomo.x, q.pomo.y, 44); aro(q.pomo.x, q.pomo.y, 27) }
  if (q.manilla) {
    aro(q.manilla.x, q.manilla.y, 28)
    rect(q.s > 0 ? q.manilla.x - 128 : q.manilla.x - 11, q.manilla.y - 11, 139, 22, `rx="9" ${f}`)
  }
  if (q.barra) {
    for (const y of [q.barra.y0 + 90, q.barra.y1 - 90]) rect(q.barra.x - 9, y - 9, 18, 18, f)
    rect(q.barra.x - 14, q.barra.y0, 28, q.barra.y1 - q.barra.y0, `rx="14" ${f}`)
  }
  rect(0, 0, d.ancho, H, linea ? `fill="none" stroke="${tinta}" stroke-width="7"` : `fill="none" stroke="${M.sombra}" stroke-width="4"`)
  return s
}

/** La puerta sola, para miniaturas */
export const miniatura = (d: Diseno) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -8 ${d.ancho + 24} ${d.alto + 16}" aria-hidden="true" focusable="false">${hoja(d)}</svg>`

/** Alzado acotado a escala exacta: 1:escala si se imprime al 100 %. */
export function alzado(d: Diseno, escala = 20): string {
  const { ancho: W, alto: H } = d
  const t = '#17302a'
  const [iz, ar, de, ab] = [330, 60, 60, 300]
  const [a, b] = [W + iz + de, H + ar + ab]
  const l = `stroke="${t}" stroke-width="5"`
  const flecha = (x: number, y: number, g: number) => `<path d="M0 0L42 -11V11Z" transform="translate(${x} ${y}) rotate(${g})" fill="${t}"/>`
  const letra = `font-family="Arial, Helvetica, sans-serif" font-size="76" font-weight="700" fill="${t}" text-anchor="middle"`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-iz} ${-ar} ${a} ${b}" width="${n1(a / escala)}mm" height="${n1(b / escala)}mm" role="img" aria-label="Alzado de la hoja: ${W} mm de ancho y ${H} mm de alto">
${hoja(d, { linea: true, tinta: t })}
<g ${l} fill="none"><path d="M0 ${H + 40}V${H + 180}M${W} ${H + 40}V${H + 180}M0 ${H + 145}H${W}"/><path d="M-40 0H-180M-40 ${H}H-180M-145 0V${H}"/></g>
${flecha(0, H + 145, 0)}${flecha(W, H + 145, 180)}${flecha(-145, 0, 90)}${flecha(-145, H, -90)}
<text x="${W / 2}" y="${H + 250}" ${letra}>${W} mm</text>
<text transform="translate(-185 ${H / 2}) rotate(-90)" ${letra}>${H} mm</text>
</svg>`
}

/** Planta: se mira desde arriba y quien abre está abajo, en el lado hacia el que viene la hoja. `rotulos`: false para verla en pequeño. */
export function planta(d: Diseno, tinta = '#17302a', rotulos = true): string {
  const W = d.ancho
  const izq = d.mano === 'izquierda'
  const g = 45
  const [bx, lx] = izq ? [0, W] : [W, 0]
  const letra = `font-family="Arial, Helvetica, sans-serif" font-size="58" fill="${tinta}"`
  const caja = rotulos ? `-470 -190 ${W + 940} ${W + 480}` : `-210 -130 ${W + 420} ${W + 280}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}" role="img" aria-label="Planta: bisagras a la ${d.mano}, vista desde el lado hacia el que se abre">
<rect x="-460" y="-110" width="452" height="110" fill="${tinta}" opacity=".22"/><rect x="${W + 8}" y="-110" width="452" height="110" fill="${tinta}" opacity=".22"/>
<rect x="0" y="-${g}" width="${W}" height="${g}" fill="none" stroke="${tinta}" stroke-width="4" stroke-dasharray="22 16"/>
<path d="M${lx} 0A${W} ${W} 0 0 ${izq ? 1 : 0} ${bx} ${W}" fill="none" stroke="${tinta}" stroke-width="4" stroke-dasharray="22 16"/>
<rect x="${izq ? 0 : W - g}" y="0" width="${g}" height="${W}" fill="#fff" stroke="${tinta}" stroke-width="7"/>
<circle cx="${bx}" cy="0" r="20" fill="${tinta}"/>
${rotulos ? `<text x="${izq ? -40 : W + 40}" y="80" text-anchor="${izq ? 'end' : 'start'}" ${letra} font-weight="700">Bisagras</text>
<text x="${W / 2}" y="${W + 160}" text-anchor="middle" ${letra}>Tú estás aquí</text>` : ''}
<path d="M${W / 2 - 34} ${W + 72}L${W / 2} ${W + 26}L${W / 2 + 34} ${W + 72}" fill="none" stroke="${tinta}" stroke-width="${rotulos ? 7 : 16}"/>
</svg>`
}
