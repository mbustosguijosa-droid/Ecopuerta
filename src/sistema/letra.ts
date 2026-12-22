const CORTAS = /(^|[\s¿¡(])(a|de|del|el|en|es|la|las|los|o|un|una|y|con|tu|se|que|lo)\s+/gi
/** Une con espacio fijo lo que no debe separarse: palabras cortas con la siguiente y cifras con su unidad. Para titulares y rótulos. */
export const cuida = (s: string) => {
  const f = s.replace(/(\d)\s+(mm|cm|m|años)\b/g, '$1\u00a0$2')
  return f.replace(CORTAS, '$1$2\u00a0').replace(CORTAS, '$1$2\u00a0')
}
