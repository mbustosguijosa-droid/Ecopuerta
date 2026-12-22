"""Genera las vetas de madera (src/puerta/tex) con los colores medidos en las fotos reales del taller.
Uso: python3 scripts/veta.py   (necesita numpy, opencv y pillow)"""
import numpy as np, cv2
from PIL import Image
R = 'public/img/'
W, H = 1024, 2048
rng = np.random.default_rng(7)

def ruido(sx, sy, seed, oct=4):
    """Ruido suave que casa en los bordes; sx, sy = tamaño de la mancha en píxeles."""
    r = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); a = 1; t = 0
    for _ in range(oct):
        nx, ny = max(2, round(W / sx)), max(2, round(H / sy))
        g = r.standard_normal((ny, nx)).astype(np.float32)
        g = np.pad(g, 2, mode='wrap')
        px, py = W / nx, H / ny
        big = cv2.resize(g, (round((nx + 4) * px), round((ny + 4) * py)), interpolation=cv2.INTER_CUBIC)
        out += a * big[round(2 * py):round(2 * py) + H, round(2 * px):round(2 * px) + W]
        t += a; a *= .5; sx = max(2, sx / 2); sy = max(2, sy / 2)
    return out / t

def color(foto, caja):
    a = np.asarray(Image.open(R + foto).convert('RGB').crop(caja)).reshape(-1, 3).astype(np.float32)
    l = a.mean(1); o = np.argsort(l); n = len(o)
    return a[o[int(n * .08):int(n * .25)]].mean(0), a[o[int(n * .45):int(n * .6)]].mean(0), a[o[int(n * .8):int(n * .95)]].mean(0)

def pinta(t, osc, med, cla):
    t = np.clip(t, 0, 1)[..., None]
    return np.where(t < .5, osc + (med - osc) * t * 2, med + (cla - med) * (t - .5) * 2)

def guarda(nombre, rgb, alto):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(f'src/puerta/tex/{nombre}.webp', quality=82, method=6)
    g = np.clip((alto - alto.min()) / (np.ptp(alto)) * 255, 0, 255).astype(np.uint8)
    Image.fromarray(cv2.resize(g, (512, 1024), interpolation=cv2.INTER_AREA)).save(f'src/puerta/tex/{nombre}-r.webp', quality=74, method=6)

y, x = np.mgrid[0:H, 0:W].astype(np.float32)
fibra = ruido(5, 700, 1, 2) * .6 + ruido(2.5, 260, 2, 1) * .4
poro = np.clip(ruido(2.2, 60, 3, 1) - 1.05, 0, 1)

def anillos(centro, ancho, freq, seed, onda):
    """Corte tangencial: los anillos salen como arcos alargados en el centro y rectos a los lados."""
    dx = (x - centro * W) / W + ruido(600, 1800, seed, 2) * onda * .6
    prof = .16 + .1 * np.sin(2 * np.pi * y / H + seed) + ruido(900, 700, seed + 1, 2) * .05
    r = np.sqrt((dx / ancho) ** 2 + prof ** 2) + ruido(60, 900, seed + 2, 2) * .006
    f = (r * freq) % 1
    return np.where(f < .78, (f / .78) ** 2.6, 1 - (f - .78) / .22)   # madera temprana -> tardía

# Pino: fondo miel claro, líneas de anillo finas
o, m, c = color('hoja-castellana.webp', (590, 260, 640, 1150))
an = anillos(.5, 1.0, 40, 11, .05)
t = .7 - an * .36 + fibra * .1 + ruido(260, 1400, 20, 2) * .12
guarda('pino', pinta(t, o * [.86, .76, .6], m * [1.02, .99, .92], c * [1.03, 1, .93]), t)
# Sapelli: bandas verticales tornasoladas, poro marcado
o, m, c = color('hoja-castellana.webp', (125, 1010, 280, 1090))
band = ruido(38, 900, 31, 3) * .5 + np.sin(x / W * 2 * np.pi * 13 + ruido(200, 700, 32, 2) * 2.4) * .16
t = .5 + band * .26 + fibra * .13 + ruido(90, 160, 33, 2) * .07 - poro * .28
guarda('sapelli', pinta(t, o * .95, m * 1.12, c * 1.2), t)
# Nogal: arcos amplios y oscuros
o, m, c = color('puerta-seguridad.webp', (340, 500, 540, 1450))
an = anillos(.46, .95, 21, 41, .1)
t = .62 - an * .3 + fibra * .16 + ruido(200, 900, 42, 3) * .22 - poro * .35
guarda('nogal', pinta(t, o * [.62, .56, .52], m * [.88, .8, .72], c * [.94, .85, .75]), t)
