"""Maderas de la escena 3D, calculadas de cero: anillos, vetas y poro. No usa fotos ni texturas de nadie.

Uso:   python3 scripts/veta.py carpeta-de-salida      (necesita numpy y pillow)

Cada madera es una imagen en gris de 0,8 m de ancho por 2 m de largo que casa por los cuatro lados: claro es
madera clara y oscuro, veta o poro. Sale a 2048 (ordenador), 1536 (-s, móvil) y 1024 (-m, la primera que se ve). `figura.webp` lleva el tornasol de las tres, que es
muy ancho y no necesita más de 256. El color lo pone src/mundo/materiales.ts, con los tonos de las fotos.
"""
import sys
import numpy as np
from PIL import Image

N = 2048
ANCHO, LARGO = 0.8, 2.0
sal = sys.argv[1]
mx, my = ANCHO * 1000 / N, LARGO * 1000 / N  # milímetros por punto
fx = np.fft.fftfreq(N, d=mx)[None, :]
fy = np.fft.fftfreq(N, d=my)[:, None]
X = ((np.arange(N) + 0.5) * mx)[None, :].repeat(N, 0)
Y = ((np.arange(N) + 0.5) * my)[:, None].repeat(N, 1)
VUELTA = 2 * np.pi / (LARGO * 1000)


def ruido(ax, ay, semilla):
    """Ruido suave que casa en los bordes, con manchas de ax por ay milímetros. Media 0, desviación 1."""
    r = np.random.default_rng(semilla).standard_normal((N, N))
    f = np.fft.fft2(r) * np.exp(-2 * (np.pi * 0.42) ** 2 * ((fx * ax) ** 2 + (fy * ay) ** 2) / 2)
    q = np.fft.ifft2(f).real
    return (q - q.mean()) / q.std()


def rayas(ancho, largo, umbral, semilla):
    """Poros: trazos finos y sueltos a lo largo de la fibra, 0 donde no hay."""
    return np.clip(ruido(ancho, largo, semilla) - umbral, 0, 1.4) / 1.4


def paso(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def anillos(r, ancho, semilla, tardia=0.3):
    """De la distancia al corazón del árbol al tono: madera de primavera clara que se va cerrando y corta de golpe."""
    rng = np.random.default_rng(semilla)
    w = ancho * np.clip(rng.lognormal(0, 0.34, 700), 0.45, 2.1)
    borde = np.concatenate([[0], np.cumsum(w)])
    fuerza = np.clip(rng.normal(0.8, 0.22, 700), 0.35, 1.25)
    i = np.clip(np.searchsorted(borde, r) - 1, 0, 699)
    t = (r - borde[i]) / w[i]
    sube = paso(1 - tardia * 2.4, 1 - tardia * 0.35, t) ** 1.5
    baja = 1 - paso(1 - 0.35 / np.maximum(w[i], 0.8), 1, t)
    return sube * baja * fuerza[i]


def guarda(nombre, k):
    print(nombre, 'media %.2f  p2 %.2f  p98 %.2f' % (k.mean(), np.percentile(k, 2), np.percentile(k, 98)))
    g = Image.fromarray((np.clip(k, 0, 1) * 255).round().astype(np.uint8))
    g.save(f'{sal}/{nombre}.webp', quality=58, method=6)
    g.resize((1536, 1536), Image.LANCZOS).save(f'{sal}/{nombre}-s.webp', quality=50, method=6)
    g.resize((1024, 1024), Image.LANCZOS).save(f'{sal}/{nombre}-m.webp', quality=40, method=6)


fibra = ruido(0.9, 90, 1) * 0.55 + ruido(2.2, 240, 2) * 0.45

# ---- Pino: seis tablas de distinto corte, una al lado de otra. Cada pieza de la puerta usa la suya
COL = 6
tabla = np.floor(X / (ANCHO * 1000 / COL)).astype(int)
an = ANCHO * 1000 / COL
pino = np.zeros((N, N))
# Corazón del árbol respecto a la tabla (lado, hondo): cerca salen arcos, lejos rayas rectas
corte = [(210, 60, 3.6), (30, 34, 4.6), (330, 20, 2.7), (-150, 90, 3.2), (85, 46, 5.2), (-420, 30, 2.4)]
onda = ruido(60, 900, 11)
fina = ruido(16, 260, 12)
for c, (lado, hondo, ancho) in enumerate(corte):
    x = X - c * an
    f = np.random.default_rng(40 + c).uniform(0, 6.28, 3)
    corre = 9 * np.sin(VUELTA * Y + f[0]) + 3 * np.sin(2 * VUELTA * Y + f[1])
    h = hondo + 0.34 * hondo * np.sin(VUELTA * Y + f[2]) + 0.12 * hondo * np.sin(3 * VUELTA * Y + f[0])
    r = np.hypot(x - lado + corre + onda * 3.5, h) + fina * 0.35
    pino = np.where(tabla == c, anillos(r, ancho, 60 + c, 0.27), pino)
nube = ruido(45, 420, 13)
resina = rayas(0.55, 9, 1.9, 14)
pino = 0.86 - pino * 0.36 + fibra * 0.032 + nube * 0.035 - resina * 0.3
guarda('pino', pino)

# ---- Sapelli: la fibra se tuerce a un lado y a otro y deja cintas; poro fino y abundante
cinta = np.tanh((ruido(7, 1300, 21) * 0.7 + ruido(17, 1700, 22) * 0.75 + ruido(3.2, 700, 23) * 0.35) * 1.25)
rizo = ruido(26, 34, 24) * 0.5 + ruido(9, 14, 25) * 0.35
poro = np.maximum(rayas(0.5, 5.5, 1.05, 26), rayas(0.8, 9, 1.55, 27))
sapelli = 0.6 + cinta * 0.115 + fibra * 0.055 + rizo * (0.022 + 0.022 * (cinta > 0)) + ruido(90, 700, 28) * 0.04 - poro * 0.38
guarda('sapelli', sapelli)

# ---- Nogal: una chapa entera de 1,1 por 2,4 m, para que la puerta lisa no repita dibujo en ningún sitio
NA, NL = 1100.0, 2400.0
ax, ay = ANCHO * 1000 / NA, LARGO * 1000 / NL  # los ruidos se piden en milímetros de esta chapa
nr = lambda a, b, s: ruido(a * ax, b * ay, s)
ny = lambda a, b, u, s: rayas(a * ax, b * ay, u, s)
XN, YN = X / 800 * NA, Y / 2000 * NL
W2 = 2 * np.pi / NL
# Corazones del tronco: (centro, hondo, cuánto sube, fase). Entre ellos los anillos se juntan y corren rectos
corazon = [(335, 30, 22, 0.6), (640, 40, 30, 2.9), (900, 24, 17, 4.6), (60, 74, 2.5, 1.8)]
deriva = nr(170, 2100, 32) * 13 + nr(55, 900, 33) * 3.4 + nr(16, 260, 39) * 0.9
cerca = np.zeros((N, N))
K = 0.034
for c, (x0, hondo, sube, f) in enumerate(corazon):
    # La distancia da la vuelta por los bordes: la chapa casa consigo misma
    x = (XN - x0 + NA / 2) % NA - NA / 2
    eje = 13 * np.sin(W2 * YN + f * 1.7) + 6 * np.sin(2 * W2 * YN + f)
    h = hondo + sube * np.sin(W2 * YN + f) + 0.16 * sube * np.sin(2 * W2 * YN + 2.1 * f) + 0.05 * sube * np.sin(5 * W2 * YN + f)
    cerca += np.exp(-K * np.hypot((x + eje + deriva), h * 1.35))
r2 = 260 - np.log(cerca) / K + nr(1.6, 180, 40) * 0.3
lineas = anillos(r2, 6.4, 70, 0.17)
hilos = anillos(r2 * 1.0 + nr(9, 420, 41) * 0.8, 2.9, 71, 0.26)
# Bandas anchas de color, miel y tostado, que siguen al tronco
rng = np.random.default_rng(72)
paso_b = np.interp(r2, np.arange(0, 700, 15.0), rng.normal(0, 1, 47))
banda = np.tanh(paso_b * 0.42 + nr(62, 2600, 34) * 1.0 + nr(20, 1900, 35) * 0.42)
# Rizo: ondas cortas cruzadas a la fibra, solo en las bandas tostadas
rizo = nr(34, 6.5, 38) * np.clip(0.35 - banda * 0.65, 0, 1) * np.clip(nr(80, 260, 42) * 0.6 + 0.5, 0, 1.4)
poro = np.maximum(ny(0.6, 7, 1.15, 36), ny(0.95, 15, 1.6, 37))
nogal = 0.68 + banda * 0.175 - lineas * 0.285 - hilos * 0.075 * (1 - 0.4 * banda) + fibra * 0.04 + rizo * 0.04 - poro * 0.24
guarda('nogal', nogal)

# ---- Tornasol: hacia dónde se inclina la fibra en cada sitio
capas = [ruido(24, 420, 51), cinta * 0.95 + ruido(20, 120, 53) * 0.25, banda * 0.7 + rizo * 0.5 + ruido(18, 90, 54) * 0.25]
f = np.stack([np.clip(0.5 + q * 0.2, 0, 1) for q in capas], -1)
Image.fromarray((f * 255).round().astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{sal}/figura.webp', quality=80, method=6)
