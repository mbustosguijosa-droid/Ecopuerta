"""Pinta con los verdes de la web las paredes que saca modelos/salas.py y las deja en src/salas.
Uso: python3 scripts/salas.py <carpeta con los .npy> [salida]   (necesita numpy y pillow)"""
import sys, os
import numpy as np
from PIL import Image
E = sys.argv[1]; S = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'src', 'salas')
os.makedirs(S, exist_ok=True)
azar = np.random.default_rng(7)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
lee = lambda n: np.load(f'{E}/{n}.npy').astype(np.float32)

def rampa(t, colores):
    """De oscuro a claro por los verdes que se den, a partes iguales"""
    c = np.stack([rgb(h) for h in colores]); x = np.clip(t, 0, 1) * (len(c) - 1); i = np.minimum(x.astype(int), len(c) - 2)
    return c[i] + (c[i + 1] - c[i]) * (x - i)[..., None]
def tono(g, a, b): return np.clip((g - a) / (b - a), 0, 1)
def guarda(n, c, alfa=None, q=84, ancho=None):
    if alfa is None: c = c + azar.normal(0, .9, c.shape[:2])[..., None]  # un grano mínimo: sin él, los degradados hacen escalones
    c = np.clip(c, 0, 255)
    if alfa is not None: c = np.dstack([c, np.clip(alfa, 0, 1) * 255])
    im = Image.fromarray(c.round().astype(np.uint8))
    if ancho: im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    f = f'{S}/{n}.webp'; im.save(f, quality=q, method=6, alpha_quality=70); print(n, im.size, os.path.getsize(f) // 1024, 'KB')
def suma(c, luz, color, k): return c + (rgb(color) - c) * np.clip(luz * k, 0, 1)[..., None]
def llano(g, k):
    """Baja el contraste de las manchas grandes de luz y deja entero el del relieve"""
    f = np.asarray(Image.fromarray(g).resize((24, 15), Image.BOX).resize(g.shape[::-1], Image.BICUBIC)); return g / f * (f / f.mean()) ** k

# La sala clara: yeso y bruma, con el sol de la puerta
g = llano(lee('clara-amb')[..., 0], .35)
guarda('clara', suma(rampa(tono(g, .62 * g.mean(), 1.3 * g.mean()), ['#86b39b', '#bcd9c9', '#d5e8dd', '#e8f3ec']), lee('clara-sol')[..., 0], '#f9fdf1', 2.1))
# El taller, de mañana: salvia
g = llano(lee('taller-amb')[..., 0], .4)
guarda('taller', suma(rampa(tono(g, .62 * g.mean(), 1.3 * g.mean()), ['#7fab95', '#aed0bd', '#c3dfcf', '#d8ebdf']), lee('taller-sol')[..., 0], '#f1f9e6', 2.1))
# La obra: tablas en verde de sala, con los apliques encendidos
g = llano(lee('obra-amb')[..., 0], .5)
guarda('obra', suma(rampa(tono(g, .45 * g.mean(), 1.45 * g.mean()), ['#06281f', '#0c4435', '#125846', '#1c6a54']), lee('obra-lam')[..., 0], '#ffe3b0', .95))
# La pared de las fotos y del menú: el verde más hondo
g = llano(lee('noche-amb')[..., 0], .5)
guarda('noche', suma(rampa(tono(g, .5 * g.mean(), 1.45 * g.mean()), ['#04221a', '#093c2f', '#0d4a3b', '#17604c']), lee('noche-lam')[..., 0], '#ffe3b0', .8))
# Piezas sueltas
for p, v, w in (('arco', ['#7fa793', '#c4dccf', '#e4f1e9', '#f8fcf9'], 760), ('marco', ['#04221a', '#0e4a3b', '#1a6350', '#3f8f76'], 640)):
    a = lee(f'{p}-amb'); al = a[..., 1]; m = a[..., 0][al > .98].mean(); guarda(p, rampa(tono(a[..., 0] / np.maximum(al, .02), .45 * m, 1.3 * m), v), al, 86, w)
a = lee('hojaarco-amb'); m = a[..., 0][a[..., 1] > .98].mean()
guarda('hoja', rampa(tono(a[..., 0] / np.maximum(a[..., 1], .02), .5 * m, 1.35 * m), ['#04221a', '#0b4638', '#14614c', '#3f8f76']), a[..., 1], 86, 560)
