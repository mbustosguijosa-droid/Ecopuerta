"""Cifras de ancho fijo para las medidas.

Commissioner (licencia OFL) no trae cifras tabulares en su versión web. Este guion
saca de ella los diez números, les da a todos el mismo ancho y los guarda con otro nombre.
Uso: python3 cifras.py  (necesita fonttools y brotli)
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

aqui = Path(__file__).parent
origen = aqui / '../../node_modules/@fontsource-variable/commissioner/files/commissioner-latin-flar-normal.woff2'
ANCHO = 1236

f = TTFont(origen)
o = subset.Options(layout_features=[], name_IDs=[0, 1, 2, 13, 14], notdef_outline=True)
s = subset.Subsetter(o)
s.populate(text='0123456789')
s.subset(f)
c = f.getBestCmap()
for d in '0123456789':
    g = c[ord(d)]
    glifo = f['glyf'][g]
    ancho, izq = f['hmtx'][g]
    dx = round((ANCHO - ancho) / 2)
    glifo.coordinates.translate((dx, 0))
    glifo.recalcBounds(f['glyf'])
    f['hmtx'][g] = (ANCHO, izq + dx)
    # Los cuatro últimos puntos son los márgenes: no deben moverse al cambiar el grosor
    for v in f['gvar'].variations.get(g, []):
        v.coordinates[-4:] = [(0, 0)] * 4
for t in ('HVAR', 'MVAR'):
    if t in f:
        del f[t]
for n in f['name'].names:
    if n.nameID in (1, 4, 16):
        n.string = 'Ecopuerta Cifras'
f.flavor = 'woff2'
f.save(aqui / 'cifras.woff2')
