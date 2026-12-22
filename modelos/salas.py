# Las paredes de la web: carpintería lacada, con su relieve y su luz calculados con Cycles.
# Salen en gris, una pasada por cada luz; el color lo pone scripts/salas.py con los verdes del sistema.
# Uso: blender -b --factory-startup -P modelos/salas.py -- <pieza> <carpeta> [ancho en píxeles] [muestras]
import bpy, math, os, sys
import numpy as np
from mathutils import Vector
ARG = sys.argv[sys.argv.index('--') + 1:]
que, SAL = ARG[:2]
PX = int(ARG[2]) if len(ARG) > 2 else 1000
MU = int(ARG[3]) if len(ARG) > 3 else 64
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene

def lacado(rug=.42, base=.8):
    m = bpy.data.materials.new('lacado'); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (base,) * 3 + (1,); p.inputs['Roughness'].default_value = rug
    # La laca nunca queda del todo lisa: una ondulación muy leve
    n = m.node_tree.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 3
    b = m.node_tree.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .05; b.inputs['Distance'].default_value = .02
    m.node_tree.links.new(n.outputs[0], b.inputs['Height']); m.node_tree.links.new(b.outputs[0], p.inputs['Normal'])
    return m
LACA = lacado()

def malla(v, f, m=LACA, suave=False):
    me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); me.validate()
    if suave: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(32))
    o = bpy.data.objects.new('m', me); s.collection.objects.link(o); me.materials.append(m)
    return o

def curva(a, b, n=6):
    """Media caña entre dos puntos del perfil"""
    return [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * (math.sin((t - .5) * math.pi) + 1) / 2) for t in (i / n for i in range(1, n))]
def perfil(*p):
    r = []
    for q in p:
        if q == '~': r.append(q)
        else:
            if r and r[-1] == '~': r.pop(); r += curva(r[-1], q)
            r.append(q)
    return r
# d: hacia dentro del hueco; h: lo que sale de la pared
CERCO = perfil((0, 0), (0, .034), (.006, .04), (.026, .04), '~', (.044, .022), (.05, .022), (.05, .018), (.098, .014), '~', (.108, .02), (.116, .02), (.12, .012), (.12, -.02))
JUNQUILLO = perfil((0, 0), (0, .01), '~', (.012, .021), (.02, .021), '~', (.036, .006), (.036, -.004), (.05, -.007))

def rect(x0, z0, x1, z1):
    return lambda d: [(x0 + d, z0 + d), (x1 - d, z0 + d), (x1 - d, z1 - d), (x0 + d, z1 - d)]
def arco(cx, z0, ancho, alto, n=72):
    r = ancho / 2; k = z0 + alto - r
    return lambda d: [(cx - r + d, z0), *[(cx - (r - d) * math.cos(a), k + (r - d) * math.sin(a)) for a in (math.pi * i / n for i in range(n + 1))], (cx + r - d, z0)]

def moldura(camino, p, cerrada=True, tapa=None, y=0):
    """Corre un perfil por un camino, con sus ingletes"""
    v, f = [], []
    n = len(camino(0))
    for d, h in p: v += [(x, y - h, z) for x, z in camino(d)]
    for i in range(len(p) - 1):
        for j in range(n if cerrada else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            f.append((a, b, b + n, a + n))
    if tapa: f.append(tuple(range((len(p) - 1) * n, len(p) * n)))
    return malla(v, f, suave=True)

def corrida(p, x0, x1):
    """Rodapié y cornisa: p son puntos (z, h)"""
    v = [(x, -h, z) for x in (x0, x1) for z, h in p]; n = len(p)
    return malla(v, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], suave=True)

def tablas(x0, x1, z0, z1, ancho, junta=.006, y=0):
    xs, x = [], x0
    while x < x1: xs += [(x, .008), (x + junta, 0), (x + ancho - junta, 0)]; x += ancho
    v = [(a, y + h, z) for z in (z0, z1) for a, h in xs]; n = len(xs)
    return malla(v, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)])

def tablero(x0, z0, x1, z1, y=0):
    return malla([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)])
RODAPIE = [(0, .03), (.15, .03), (.158, .027), (.166, .019), (.18, .014), (.19, .014), (.2, 0)]
def cornisa(z): return [(z - .2, 0), (z - .19, .012), (z - .17, .014), (z - .14, .03), (z - .1, .065), (z - .07, .075), (z - .06, .09), (z, .09)]

def camara(x0, x1, z0, z1):
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c
    c.data.type = 'ORTHO'; c.data.ortho_scale = max(x1 - x0, z1 - z0); c.location = ((x0 + x1) / 2, -6, (z0 + z1) / 2); c.rotation_euler = (math.pi / 2, 0, 0)
    s.render.resolution_x = PX; s.render.resolution_y = round(PX * (z1 - z0) / (x1 - x0))

LUCES = {}
def ambiente(f): 
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); s.world = w; LUCES.setdefault('amb', []).append((w.node_tree.nodes['Background'].inputs[1], f))
def pon(pasada, l, p, a, e):
    o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(a) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); LUCES.setdefault(pasada, []).append((l, e)); return o
def area(pasada, p, a, e, t):
    l = bpy.data.lights.new('l', 'AREA'); l.size = t; return pon(pasada, l, p, a, e)
def foco(pasada, p, a, e, angulo, blando=.9, r=.03):
    l = bpy.data.lights.new('l', 'SPOT'); l.spot_size = math.radians(angulo); l.spot_blend = blando; l.shadow_soft_size = r; return pon(pasada, l, p, a, e)

def sol(pasada, dire, e, angulo=1.1):
    l = bpy.data.lights.new('l', 'SUN'); l.angle = math.radians(angulo); o = pon(pasada, l, (0, 0, 0), dire, e); return o
def mascara(huecos, x):
    """La pared de al lado, que no se ve: solo deja pasar el sol por sus huecos (listas de puntos y, z)"""
    c = bpy.data.curves.new('g', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for h in [[(-30, -30), (30, -30), (30, 30), (-30, 30)], *huecos]:
        sp = c.splines.new('POLY'); sp.points.add(len(h) - 1); sp.use_cyclic_u = True
        for i, (y, z) in enumerate(h): sp.points[i].co = (y, z, 0, 1)
    o = bpy.data.objects.new('g', c); s.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, math.pi / 2); o.location = (x, 0, 0)
    o.visible_camera = o.visible_diffuse = o.visible_glossy = False

if que == 'clara':  # Sala de día: plafones altos y el sol entrando por una puerta en arco
    camara(0, 6, 0, 3.75); tablero(-3, -1, 9, 5)
    for i in range(-1, 7):
        x = i * 1.18 - .18
        moldura(rect(x + .09, 1.12, x + 1.09, 3.42), JUNQUILLO, tapa=True); moldura(rect(x + .09, .34, x + 1.09, .94), JUNQUILLO, tapa=True)
    corrida([(1, 0), (1.0, .02), (1.012, .03), (1.03, .034), (1.045, .026), (1.05, .012), (1.06, 0)], -3, 9); corrida(RODAPIE, -3, 9)
    ambiente(.55); area('amb', (-1, -5, 4), (3, 0, 1.6), 420, 3)
    # Una puerta de dos hojas en arco, en la pared de la izquierda
    cx, z0, w, h = -1.32, .72, .62, 2.9
    def hoja(x0, x1):
        q = []
        for a, b in ((.0, .28), (.305, .6), (.625, 1.0)):
            tope = lambda x: z0 + h - w + math.sqrt(max(0, w * w - (x - cx) ** 2))
            q.append([(x0, z0 + a * h), (x1, z0 + a * h), *[(x, min(z0 + b * h, tope(x))) for x in (x1 + (x0 - x1) * i / 16 for i in range(17))]])
        return q
    mascara(hoja(cx - w, cx - .025) + hoja(cx + .025, cx + w), -.6); sol('sol', Vector((2.15, 1, -.62)), 3.2, 1.2)
elif que == 'taller':  # Tablas anchas y ventana de cuarterones, luz de mañana desde la derecha
    camara(0, 6, 0, 3.75); tablas(-3, 9, -1, 5, .3); corrida(RODAPIE, -3, 9)
    ambiente(.55); area('amb', (7, -5, 4), (3, 0, 1.6), 420, 3)
    # El ventanal del taller, en la pared de la derecha
    mascara([[(-.55 - i * .33 - .3, 1.75 + j * .5), (-.55 - i * .33, 1.75 + j * .5), (-.55 - i * .33, 1.75 + j * .5 + .455), (-.55 - i * .33 - .3, 1.75 + j * .5 + .455)] for i in range(4) for j in range(4)], 6.6); sol('sol', Vector((-2.3, 1, -.85)), 3.0, 1.3)
elif que == 'obra':  # La pared de la obra: tablas estrechas, cornisa y tres apliques
    camara(0, 6, 0, 3); tablas(-3, 9, -1, 5, .15); corrida(RODAPIE, -3, 9); corrida(cornisa(3.02), -3, 9)
    ambiente(.5); area('amb', (0, -5, 4), (3, 0, 1.4), 260, 3)
    for x in (.62, 3, 5.38): foco('lam', (x, -.34, 2.86), (x, .02, .9), 26, 74, 1, .05)
elif que == 'noche':  # Donde se cuelga una foto: plafones grandes y un aplique encima
    camara(0, 6, 0, 3.75); tablero(-3, -1, 9, 5)
    for x, w in ((-2.2, 2.0), (.0, 3.1), (3.3, 1.2), (4.7, 1.2), (6.1, 1.2)): moldura(rect(x + .1, .42, x + w, 3.42), JUNQUILLO, tapa=True)
    corrida(RODAPIE, -3, 9); ambiente(.5); area('amb', (-1, -5, 4.4), (3, 0, 1.6), 300, 3)
    foco('lam', (1.6, -.62, 3.72), (1.6, 0, 1.5), 60, 84, 1, .06)
elif que in ('arco', 'hojaarco', 'marco'):  # Piezas sueltas, sin pared: con su sombra
    s.render.film_transparent = True
    W, H = 1.5, 2.0  # el hueco mide 1,26 × 1,88: lo sabe .arco en web.css
    if que == 'arco':
        camara(-.07, W + .07, 0, H + .07)
        moldura(arco(W / 2, -.1, W, H + .1), CERCO, cerrada=False)
        # La jamba: lo que se ve del grueso de la pared
        moldura(arco(W / 2, -.1, W - .24, H - .02), [(0, -.02), (.004, -.1), (.02, -.3)], cerrada=False)
    elif que == 'marco':
        camara(-.12, 1.12, -.12, 1.12); moldura(rect(0, 0, 1, 1), CERCO); moldura(rect(.12, .12, .88, .88), [(0, -.02), (.004, -.1), (.016, -.3)])
    else:
        camara(0, 1.26, 0, 1.88); moldura(arco(.63, -.1, 1.26, 1.98), [(0, 0), (0, .02)], cerrada=False, tapa=True)
        moldura(arco(.63, .86, .96, .87), JUNQUILLO, cerrada=False, tapa=True, y=-.02); moldura(rect(.15, .16, 1.11, .76), JUNQUILLO, tapa=True, y=-.02)
        malla([(x, y, z) for x in (.15, 1.11) for y, z in ((-.02, .85), (-.036, .853), (-.041, .862), (-.036, .872), (-.02, .876))], [(i, i + 1, i + 6, i + 5) for i in range(4)], suave=True)
    if que != 'hojaarco':
        q = malla([(-3, .0, -3), (4, .0, -3), (4, .0, 5), (-3, .0, 5)], [(0, 1, 2, 3)]); q.is_shadow_catcher = True
        # La sombra solo cae fuera: el hueco se tapa con la foto
    ambiente(.6); area('amb', (-1.6, -2.2, 3.4), (.5, 0, .7), 105, .7)

s.render.engine = 'CYCLES'; s.cycles.samples = MU; s.cycles.use_denoising = True; s.cycles.max_bounces = 4
s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.color_mode = 'RGBA'
for q in LUCES:
    for k, l in LUCES.items():
        for o, e in l:
            if hasattr(o, 'energy'): o.energy = e if k == q else 0
            else: o.default_value = e if k == q else 0
    f = f'{SAL}/{que}-{q}.exr'; s.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a)
    np.save(f[:-3] + 'npy', a.reshape(im.size[1], im.size[0], 4)[::-1, :, [1, 3]]); os.remove(f)
print('LISTO')
