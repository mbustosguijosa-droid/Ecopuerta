# Modela en Blender las puertas y armarios de la web, a partir de las fotos de los trabajos.
# Uso: blender -b --factory-startup -P modelos/puertas.py -- <modelo> <carpeta>
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix
que, SAL = sys.argv[sys.argv.index('--') + 1:][:2]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
W, H, T = .86, 2.04, .045
PIEZAS = []

def mat(n):
    m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True
    return m

def crea(bm, nombre, material, papel, grupo='hoja', veta='v', liso=True, uv=True):
    """Pasa la malla a objeto, con la veta puesta a lo largo de la pieza (UV en metros)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    l = bm.loops.layers.uv.new('veta')
    du, dv = random.random(), random.random()
    for f in bm.faces:
        n = f.normal; k = max(range(3), key=lambda i: abs(n[i])); f.smooth = liso
        for lo in f.loops:
            x, y, z = lo.vert.co
            if veta == 'v': a, b = (x, z) if k == 1 else (y, z) if k == 0 else (x, y)
            else: a, b = (z, x) if k == 1 else (y, x) if k == 2 else (y, z)
            lo[l].uv = (a + du, b + dv)
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(o)
    me.materials.append(mat(material))
    o['papel'] = papel; o['grupo'] = grupo; PIEZAS.append(o)
    return o

def caja(nombre, x0, x1, z0, z1, y0, y1, material, papel, grupo='hoja', veta=None, bisel=.0025, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0)))
    if bisel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisel, segments=seg, profile=.6, affect='EDGES')
    return crea(bm, nombre, material, papel, grupo, veta or ('v' if z1 - z0 >= x1 - x0 else 'h'))

def anillos(bm, capas):
    """Une contornos con el mismo número de puntos: sirve para molduras, cuarterones y placas."""
    v = [[bm.verts.new(p) for p in c] for c in capas]
    n = len(v[0])
    for a, b in zip(v, v[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return v

def rect(x0, x1, z0, z1, d, y): return [(x0 + d, y, z0 + d), (x1 - d, y, z0 + d), (x1 - d, y, z1 - d), (x0 + d, y, z1 - d)]

def cuarteron(nombre, x0, x1, z0, z1, material, papel='cuarteron', grupo='hoja', veta=None, vuelo=.004):
    """Tablero con el campo levantado y el borde en pendiente, por las dos caras."""
    bm = bmesh.new(); c = T / 2; m = .012
    f = lambda s: [rect(x0 - m, x1 + m, z0 - m, z1 + m, 0, s * .006), rect(x0, x1, z0, z1, .002, s * .007), rect(x0, x1, z0, z1, .004, s * (c - .016)),
                   rect(x0, x1, z0, z1, .022, s * (c + vuelo - .003)), rect(x0, x1, z0, z1, .0245, s * (c + vuelo - .0005)), rect(x0, x1, z0, z1, .028, s * (c + vuelo))]
    a = anillos(bm, f(-1)[::-1] + f(1)); bm.faces.new(a[0][::-1]); bm.faces.new(a[-1])
    return crea(bm, nombre, material, papel, grupo, veta or ('v' if z1 - z0 >= x1 - x0 else 'h'))

def marco(nombre, x0, x1, z0, z1, perfil, material, papel='moldura', grupo='hoja', y=-T / 2):
    """Moldura en inglete: perfil = [(hacia dentro, saliente)]"""
    bm = bmesh.new(); anillos(bm, [rect(x0, x1, z0, z1, d, y - s) for d, s in perfil])
    return crea(bm, nombre, material, papel, grupo, 'v')

def placa(nombre, pts, y0, y1, material, papel, grupo='hoja', bisel=.002, veta='v'):
    bm = bmesh.new(); a = [bm.verts.new((x, y0, z)) for x, z in pts]; f = bm.faces.new(a)
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); vs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in vs: v.co.y = y1
    tapa = [e for e in bm.edges if all(v in vs for v in e.verts)]
    bmesh.ops.bevel(bm, geom=tapa, offset=bisel, segments=2, profile=.6, affect='EDGES')
    return crea(bm, nombre, material, papel, grupo, veta)

def ovalo(cx, cz, w, h, n=20):
    r = w / 2; k = h / 2 - r
    return [(cx + r * math.cos(t), cz + k + r * math.sin(t)) for t in [math.pi * i / n for i in range(n + 1)]] + [(cx - r * math.cos(t), cz - k - r * math.sin(t)) for t in [math.pi * i / n for i in range(n + 1)]]

def torno(nombre, perfil, centro, material, papel, grupo='hoja', eje='y', n=40, giro=0):
    """Pieza torneada: perfil = [(radio, avance)]"""
    bm = bmesh.new(); capas = []
    for r, a in perfil:
        c = []
        for i in range(n):
            t = 2 * math.pi * i / n; p = (r * math.cos(t), r * math.sin(t))
            c.append({'y': (p[0], -a, p[1]), 'z': (p[0], p[1], a), 'x': (a, p[0], p[1])}[eje])
        capas.append([tuple(Vector(q) + Vector(centro)) for q in c])
    a = anillos(bm, capas); bm.faces.new(a[0][::-1]); bm.faces.new(a[-1])
    return crea(bm, nombre, material, papel, grupo)

def bombin(x, z, material, s=-1):
    y = s * T / 2
    placa('escudo', ovalo(x, z, .046, .108), y, y + s * .011, material, 'herraje', bisel=.004)
    torno('cilindro', [(.0165, 0), (.0165, .016), (.0145, .0185), (.009, .0185), (.0085, .016)], (x, y, z + .017), material, 'herraje', n=32)
    caja('llave', x - .0012, x + .0012, z + .011, z + .023, y - .0190, y - .016, 'negro', 'herraje', bisel=0)

def bisagra(x, z, material, grupo='hoja'):
    torno('bisagra', [(.0075, -.05), (.009, -.046), (.009, .046), (.0075, .05)], (x, -T / 2 - .007, z), material, 'bisagra', grupo, 'z', 20)
    caja('pala', x, x + .036, z - .045, z + .045, -T / 2 - .0022, -T / 2 + .001, material, 'bisagra', grupo, bisel=.0006, seg=1)

def cerco(material, fuera=.075, fondo=.11, vetaH=True):
    h = .004; g = 'cerco'
    for s, a, b in (('izq', -h - .045, -h), ('der', W + h, W + h + .045)): caja('jamba-' + s, a, b, 0, H + h, -.03, fondo - .03, material, 'cerco', g)
    caja('cabezal', -h - .045, W + h + .045, H + h, H + h + .045, -.03, fondo - .03, material, 'cerco', g)
    for s, a, b in (('izq', -h - .02 - fuera, -h - .02), ('der', W + h + .02, W + h + .02 + fuera)): caja('tapajuntas-' + s, a, b, 0, H + h + .02, -.044, -.0302, material, 'tapajuntas', g, bisel=.004)
    caja('tapajuntas-alto', -h - .02 - fuera, W + h + .02 + fuera, H + h + .0202, H + h + .02 + fuera, -.044, -.0302, material, 'tapajuntas', g, bisel=.004)

PX, PZ = W / 387, H / 920
X = lambda p: p * PX
Z = lambda p: H - p * PZ

def castellana():
    c = T / 2; m = 'marco'; q = 'panel'
    caja('montante-izq', 0, X(55), 0, H, -c, c, m, 'montante'); caja('montante-der', X(335), W, 0, H, -c, c, m, 'montante')
    filas = [(45, 125), (153, 232), (262, 340), (370, 443), (475, 550), (582, 657), (686, 760), (792, 864)]
    cortes = [0] + [v for f in filas for v in f] + [920]
    for i in range(9): caja(f'travesano-{i}', X(55), X(335), Z(cortes[2 * i + 1]), Z(cortes[2 * i]), -c, c, m, 'travesano', veta='h')
    for i, (a, b) in enumerate(filas):
        cols = [(55, 131), (158, 233), (260, 335)] if i % 2 == 0 else [(55, 182), (209, 335)]
        for k, (p, r) in enumerate(cols):
            cuarteron(f'cuarteron-{i}{k}', X(p), X(r), Z(b), Z(a), q, veta='v' if len(cols) == 3 else 'h')
            if k: caja(f'peinazo-{i}{k}', X(cols[k - 1][1]), X(p), Z(b), Z(a), -c, c, m, 'peinazo', veta='v')
    bombin(X(28), Z(502), 'laton')
    torno('mirilla', [(.011, 0), (.011, .003), (.009, .005), (.006, .005), (.005, .003)], (X(196), -c, Z(247)), 'laton', 'herraje', n=28)
    caja('caja-cerradura', X(8), X(48), Z(502) - .1, Z(502) + .09, -.009, .009, 'acero', 'cerradura', bisel=.002)
    for z in (.24, 1.02, 1.8): bisagra(W, z, 'laton')
    cerco('panel')

def notch(x0, x1, z0, z1, esq, r):
    """Rectángulo con una esquina recortada en curva, como los cuarterones del pomo."""
    cs = [(x0, z0, 0), (x1, z0, 1), (x1, z1, 2), (x0, z1, 3)]; p = []
    for x, z, k in cs:
        if k != esq: p.append((x, z)); continue
        a0 = [math.pi / 2, math.pi, 1.5 * math.pi, 2 * math.pi][k]
        p += [(x + r * math.cos(a0 - t * math.pi / 2), z + r * math.sin(a0 - t * math.pi / 2)) for t in [i / 8 for i in range(9)]]
    return p

def entrada():
    c = T / 2; m = 'marco'
    caja('hoja', 0, W, 0, H, -c, c, m, 'hoja', bisel=.003)
    marco('moldura', X(50), X(338), Z(740), Z(45), [(0, 0), (.0, .007), (.004, .012), (.011, .013), (.014, .009), (.017, .009), (.02, .012), (.026, .010), (.031, .003), (.033, 0)], 'moldura')
    y = -c; s = .0075; r = X(37)
    def p(n, a, b, d, e, esq=None): placa(n, notch(X(a), X(b), Z(e), Z(d), esq, r) if esq is not None else [(X(a), Z(e)), (X(b), Z(e)), (X(b), Z(d)), (X(a), Z(d))], y, y - s, m, 'cuarteron', bisel=.005)
    p('c0', 82, 308, 74, 152); p('c1', 82, 183, 172, 248, 1); p('c2', 208, 308, 172, 248, 0); p('c3', 82, 183, 267, 344, 2); p('c4', 208, 308, 267, 344, 3)
    p('c5', 82, 183, 364, 479, 1); p('c6', 208, 308, 364, 479, 0); p('c7', 82, 183, 500, 613, 2); p('c8', 208, 308, 500, 613, 3); p('c9', 82, 308, 631, 708); p('c10', 47, 340, 766, 892)
    for z, R in ((258, .032), (490, .06)): torno('aro', [(R, 0), (R, .004), (R - .003, .0075), (R - .009, .0075), (R - .012, .004), (0.001, .004)], (X(195), y, Z(z)), m, 'moldura', n=48)
    torno('mirilla', [(.013, .003), (.013, .008), (.011, .010), (.007, .010), (.006, .007), (.001, .007)], (X(195), y, Z(258)), 'laton', 'herraje', n=28)
    torno('pomo', [(.036, .003), (.036, .007), (.031, .011), (.016, .014), (.0125, .02), (.013, .034), (.021, .041), (.031, .05), (.036, .062), (.035, .073), (.028, .083), (.016, .089), (.001, .091)], (X(195), y, Z(490)), 'laton', 'herraje', n=56)
    bombin(X(357), Z(494), 'laton')
    for z in (.24, 1.02, 1.8): bisagra(-.036, z, 'laton')
    cerco('marco')

def tubo(nombre, x, z0, z1, y, r, material):
    torno(nombre, [(r - .002, 0), (r, .002), (r, z1 - z0 - .002), (r - .002, z1 - z0)], (x, y, z0), material, 'herraje', eje='z', n=28)

def seguridad():
    c = T / 2
    caja('hoja', 0, W, 0, H, -c, c, 'marco', 'hoja', bisel=.002)
    x = X(323); tubo('tirador', x, Z(667), Z(290), -c - .058, .0135, 'acero')
    for z in (Z(625), Z(335)): torno('taco', [(.009, 0), (.009, .056)], (x, -c, z), 'acero', 'herraje', n=20)
    torno('mirilla', [(.021, 0), (.021, .003), (.018, .006), (.009, .006), (.008, .003), (.001, .003)], (X(199), -c, Z(220)), 'acero', 'herraje', n=32)
    bombin(X(361), Z(520), 'acero')
    for i in range(9): bisagra(-.036, .16 + i * .215, 'acero')
    cerco('cerco', fuera=.09)

def lacada():
    c = T / 2; g = .0045; m = 'marco'; f = .004
    caja('alma', .001, W - .001, .001, H - .001, -c + f, c, m, 'hoja', bisel=.001)
    v = [0, X(66), X(329), W]; hz = [H, Z(180), Z(364), Z(549), Z(735), 0]
    d = g / 2
    caja('banda-izq', 0, v[1] - d, 0, H, -c, -c + f + .001, m, 'hoja', bisel=.0014)
    caja('banda-der', v[2] + d, W, 0, H, -c, -c + f + .001, m, 'hoja', bisel=.0014)
    for i in range(5): caja(f'campo-{i}', v[1] + d, v[2] - d, hz[i + 1] + (d if i < 4 else 0), hz[i] - (d if i else 0), -c, -c + f + .001, m, 'hoja', veta='v', bisel=.0014)
    x, z = X(32), Z(448); y = -c
    caja('roseta', x - .026, x + .026, z - .026, z + .026, y - .009, y, 'negro', 'herraje', bisel=.0015)
    torno('cuello', [(.0095, 0), (.0095, .045)], (x, y - .008, z), 'negro', 'manilla', n=24)
    caja('manilla', x - .011, x + .128, z - .0095, z + .0095, y - .058, y - .044, 'negro', 'manilla', bisel=.002)
    for q in (.24, 1.02, 1.8): bisagra(W, q, 'negro')
    cerco('marco', fuera=.07)

def blanca():
    c = T / 2; m = 'marco'; x0, x1 = .093 * W, .9 * W
    caja('hoja', 0, W, 0, H, -c, c, m, 'hoja', bisel=.003)
    for i, (a, b) in enumerate(((.04, .187), (.212, .514), (.538, .638), (.657, .933))):
        z0, z1 = H * (1 - b), H * (1 - a)
        marco(f'moldura{i}', x0, x1, z0, z1, [(0, 0), (0, .004), (.004, .0095), (.012, .012), (.02, .0105), (.026, .005), (.032, .0035), (.036, .0005), (.05, .0005), (.054, .004), (.0545, 0)], m)
        placa(f'campo{i}', [(x0 + .054, z0 + .054), (x1 - .054, z0 + .054), (x1 - .054, z1 - .054), (x0 + .054, z1 - .054)], -c, -c - .004, m, 'moldura', bisel=.0025)
    torno('hueco', [(.0115, 0), (.0115, .0012), (.001, .0012)], (.045 * W, -c, .965), 'negro', 'herraje', n=28)
    for z in (.24, 1.02, 1.8): bisagra(W, z, 'acero')
    cerco('marco', fuera=.07)

def prenda(nombre, x, z, largo, color, an=.42, grupo='cuerpo', y=.29):
    """Una prenda en su percha, de canto a la puerta."""
    bm = bmesh.new(); n = 26; capas = []
    per = [(0, .03, .025), (.02, .09, .035), (.055, an * .42, .045), (.11, an * .5, .05), (.3, an * .46, .05), (.6, an * .47, .055), (1, an * .5, .06)]
    fase = random.random() * 6
    for t, w, g in per:
        zz = z - t * largo if t > .11 else z - t; c = []
        for i in range(n):
            a = 2 * math.pi * i / n; k = 1 + .22 * t * math.sin(a * 5 + fase)
            c.append((x + g * k * math.sin(a) * abs(math.sin(a)) ** .2, y + w * math.cos(a), zz))
        capas.append(c)
    a = anillos(bm, capas); bm.faces.new(a[0]); bm.faces.new(a[-1][::-1])
    crea(bm, nombre, color, 'ropa', grupo)
    torno('gancho', [(.0018, 0), (.0018, .05)], (x, y, z - .004), 'acero', 'ropa', grupo, 'z', 8)

def barra(x0, x1, z, grupo='cuerpo', y=.29): torno('barra', [(.0125, 0), (.0125, x1 - x0)], (x0, y, z), 'acero', 'barra', grupo, 'x', 20)

def armario():
    n, w, h = 6, .37, 2.3; A = n * w; e = .02; fo = .58; m = 'cuerpo'; g = 'cuerpo'
    for i, x in enumerate((-e, 2 * w - e / 2, 4 * w - e / 2, A)): caja(f'lado{i}', x, x + e, 0, h, 0, fo, m, 'cuerpo', g)
    caja('fondo', -e, A + e, 0, h, fo, fo + .01, m, 'cuerpo', g); caja('suelo', 0, A, .0, .07, .01, fo, m, 'cuerpo', g); caja('techo', 0, A, h - e, h, 0, fo, m, 'cuerpo', g)
    caja('zanca-izq', -e - .06, -e, 0, h, -.022, 0, 'marco', 'frente', g); caja('zanca-der', A + e, A + e + .06, 0, h, -.022, 0, 'marco', 'frente', g)
    caja('cornisa', -e - .06, A + e + .06, h, h + .1, -.026, 0, 'marco', 'frente', g, bisel=.006)
    for k in range(3):
        a, b = 2 * k * w + e, (2 * k + 2) * w - e
        caja(f'altillo{k}', a, b, 1.98, 1.998, .01, fo, m, 'balda', g)
        if k == 1:
            for i in range(5): caja(f'balda{i}', a, b, .42 + i * .31, .438 + i * .31, .02, fo, m, 'balda', g)
            for i, (q, u, c) in enumerate(((0, .02, 'tela1'), (0, .36, 'tela3'), (1, .1, 'tela2'), (2, .3, 'tela1'), (3, .05, 'tela4'), (4, .28, 'tela3'))):
                for s in range(2 + i % 2): caja('doblado', a + u, a + u + .27, .44 + q * .31 + s * .052, .488 + q * .31 + s * .052, .1, .46, c, 'ropa', g, bisel=.018, seg=3)
        else:
            barra(a, b, 1.9)
            cs = ['tela1', 'tela3', 'tela2', 'tela4', 'tela1', 'tela3', 'tela5']
            for i in range(6 if k == 0 else 5): prenda('prenda', a + .08 + i * .1, 1.885, (.95, .8, 1.0, .72, .86, .9)[i], cs[(i + 2 * k) % 7])
    for i in range(n):
        x0, x1 = i * w + .0015, (i + 1) * w - .0015; gr = f'puerta{i}'
        caja(f'hoja{i}', x0, x1, .075, h - .004, -.022, -.0015, 'marco', 'hoja', gr, bisel=.002)
        marco(f'moldura{i}', x0 + .05, x1 - .05, .14, h - .075, [(0, 0), (0, .006), (.004, .011), (.011, .012), (.014, .007), (.021, .006), (.024, .009), (.03, .006), (.032, 0)], 'marco', 'moldura', gr, y=-.022)
        px = x1 - .022 if i % 2 == 0 else x0 + .022
        torno(f'tirador{i}', [(.006, 0), (.005, .012), (.011, .018), (.012, .024), (.008, .029), (.001, .030)], (px, -.022, 1.0), 'acero', 'herraje', gr, n=24)

def vestidor():
    m = 'marco'; g = 'cuerpo'; h = 2.3; fo = .55; e = .024
    xs = [0, .8, 1.62, 2.42]
    for i, x in enumerate(xs): caja(f'lado{i}', x - e / 2, x + e / 2, 0, h, 0, fo, m, 'cuerpo', g)
    caja('fondo', 0, xs[3], 0, h, fo, fo + .01, 'cuerpo', 'cuerpo', g); caja('techo', -e / 2, xs[3] + e / 2, h, h + e, 0, fo, m, 'cuerpo', g); caja('suelo', 0, xs[3], 0, .05, .02, fo, m, 'cuerpo', g)
    a, b = xs[1] + e / 2, xs[2] - e / 2
    caja('encimera', a, b, .92, .945, -.004, fo, 'cuerpo', 'balda', g)
    alto = .172
    for i in range(5):
        z0 = .054 + i * (alto + .001); gr = f'cajon{i}'
        caja(f'frente{i}', a + .002, b - .002, z0, z0 + alto - .003, -.006, .012, m, 'cajon', gr)
        for s, p, q in (('i', a + .02, a + .032), ('d', b - .032, b - .02)): caja('costado' + s, p, q, z0 + .02, z0 + .14, .012, .46, 'cuerpo', 'cajon', gr)
        caja('base', a + .02, b - .02, z0 + .02, z0 + .03, .012, .46, 'cuerpo', 'cajon', gr); caja('trasera', a + .02, b - .02, z0 + .02, z0 + .13, .45, .46, 'cuerpo', 'cajon', gr)
        for k in range(3): caja('doblado', a + .06 + k * .225, a + .25 + k * .225, z0 + .031, z0 + .115, .05, .4, ('tela1', 'tela3', 'tela2', 'tela4')[(i + k) % 4], 'ropa', gr, bisel=.02, seg=3)
        cx = (a + b) / 2; caja('asa', cx - .08, cx + .08, z0 + .118, z0 + .127, -.034, -.026, 'acero', 'cajon', gr, bisel=.002)
        for x in (cx - .076, cx + .067): caja('pata', x, x + .009, z0 + .118, z0 + .127, -.03, -.004, 'acero', 'cajon', gr, bisel=.001)
    barra(a, b, 2.1); [prenda('traje', a + .2 + i * .13, 2.085, .78, c, .5) for i, c in enumerate(('tela4', 'tela4', 'tela1', 'tela4'))]
    a, b = e / 2, xs[1] - e / 2
    caja('balda-alta', a, b, 1.96, 1.98, .01, fo, m, 'balda', g); caja('balda-media', a, b, .9, .92, .01, fo, m, 'balda', g); barra(a, b, 1.88)
    for i in range(6): prenda('camisa', a + .1 + i * .11, 1.865, .74, ('tela1', 'tela1', 'tela5', 'tela1', 'tela3', 'tela1')[i])
    for i in range(3): caja('caja', a + .05 + i * .235, a + .255 + i * .235, .051, .25, .08, .45, ('tela3', 'tela2', 'tela3')[i], 'ropa', g, bisel=.006)
    a, b = xs[2] + e / 2, xs[3] - e / 2
    for i in range(6): caja(f'balda-{i}', a, b, .36 + i * .32, .38 + i * .32, .01, fo, m, 'balda', g)
    for i in range(6):
        for k in range(3):
            if (i + k) % 4 != 3: caja('doblado', a + .03 + k * .25, a + .24 + k * .25, .381 + (i - 1) * .32 if i else .051, (.381 + (i - 1) * .32 if i else .051) + (.09, .14, .11)[(i * 2 + k) % 3], .1, .44, ('tela1', 'tela2', 'tela3', 'tela4', 'tela5')[(i * 3 + k) % 5], 'ropa', g, bisel=.02, seg=3)
    for i in range(3):
        caja('led', xs[i] + .03, xs[i + 1] - .03, h - .008, h - .001, .03, .045, 'luz', 'luz', g, bisel=0)
    caja('led', xs[0] + .03, xs[1] - .03, .893, .899, .03, .045, 'luz', 'luz', g, bisel=0)
    for i in range(1, 6): caja('led', xs[2] + .03, xs[3] - .03, .353 + i * .32, .359 + i * .32, .03, .042, 'luz', 'luz', g, bisel=0)

{'castellana': castellana, 'entrada': entrada, 'seguridad': seguridad, 'lacadas': lacada, 'blanca': blanca, 'armario': armario, 'vestidor': vestidor}[que]()

# Se juntan por grupo y material las que no se mueven sueltas
if que != 'castellana':
    grupos = {}
    for o in PIEZAS:
        k = o['grupo'] + ('-manilla' if o['papel'] == 'manilla' else '')
        grupos.setdefault((k, o.data.materials[0].name), []).append(o)
    PIEZAS = []
    for (g, m), os in grupos.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in os: o.select_set(True)
        bpy.context.view_layer.objects.active = os[0]
        if len(os) > 1: bpy.ops.object.join()
        os[0].name = f'{g}|{m}'; os[0]['papel'] = g; PIEZAS.append(os[0])
for o in PIEZAS:
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.weight = 90; w.keep_sharp = True
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='n')

# Segundo mapa: la luz que no llega a los rincones, horneada con Cycles
bpy.ops.object.select_all(action='SELECT')
for o in PIEZAS:
    o.data.uv_layers.new(name='luz'); o.data.uv_layers.active = o.data.uv_layers['luz']
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0015, area_weight=0)
bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0018)
bpy.ops.object.mode_set(mode='OBJECT')
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.device = 'CPU'; s.render.bake.margin = 6
s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = .22
img = bpy.data.images.new('ao', 1024, 1024)
for m in bpy.data.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
s.render.bake.use_clear = True
suelo = bpy.data.meshes.new('s'); suelo.from_pydata([(-3, -3, 0), (6, -3, 0), (6, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)]); so = bpy.data.objects.new('s', suelo); bpy.context.collection.objects.link(so)
gs = {}
for o in PIEZAS: gs.setdefault('hoja' if o['grupo'] == 'hoja' else o['grupo'], []).append(o)
for i, (g, os) in enumerate(gs.items()):
    for o in PIEZAS: o.hide_render = o not in os
    bpy.ops.object.select_all(action='DESELECT')
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]
    bpy.ops.object.bake(type='AO'); s.render.bake.use_clear = False
img.filepath_raw = f'{SAL}/{que}.png'; img.file_format = 'PNG'; img.save()
for m in bpy.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
for o in PIEZAS: o.hide_render = False
bpy.data.objects.remove(so)
bpy.ops.export_scene.gltf(filepath=f'{SAL}/{que}.glb', export_format='GLB', export_extras=True, export_yup=True, export_texcoords=True, export_normals=True, export_animations=False)
print('LISTO', que, len(PIEZAS), sum(len(o.data.polygons) for o in PIEZAS))
