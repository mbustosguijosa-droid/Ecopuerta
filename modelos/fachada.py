# Fachada de la portada, sin la puerta: la puerta la pone la web en 3D, en su sitio exacto.
# La cámara está de frente y abarca x -4.8..4.8, alto -2.2..4.2 m en el plano de la pared (y = 0).
# Uso: blender -b --factory-startup -P modelos/fachada.py -- <salida.png> [ancho] [muestras]
import bpy, os, sys, math, random
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
SAL, AN, SP = a[0], int(a[1]) if len(a) > 1 else 3000, int(a[2]) if len(a) > 2 else 64
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene; random.seed(4)
def lin(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)
def mat(n, c, rug=.6, metal=0, em=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(c); p.inputs['Roughness'].default_value = rug; p.inputs['Metallic'].default_value = metal
    if em: p.inputs['Emission Color'].default_value = lin(c); p.inputs['Emission Strength'].default_value = em
    return m
def veta(n, a, b, rug, canal, esc=(1, 1), eje='XZ'):
    """Madera con la misma textura que usan las puertas de la web."""
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; N = t.nodes.new; L = t.links.new; p = t.nodes['Principled BSDF']
    c = N('ShaderNodeTexCoord'); q = N('ShaderNodeSeparateXYZ'); L(c.outputs['Object'], q.inputs[0]); k = N('ShaderNodeCombineXYZ')
    for i, e in enumerate(eje): 
        x = N('ShaderNodeMath'); x.operation = 'MULTIPLY'; L(q.outputs['XYZ'.index(e)], x.inputs[0]); x.inputs[1].default_value = esc[i]; L(x.outputs[0], k.inputs[i])
    oi = N('ShaderNodeObjectInfo'); ad = N('ShaderNodeVectorMath'); L(k.outputs[0], ad.inputs[0]); mu = N('ShaderNodeVectorMath'); mu.operation = 'SCALE'; mu.inputs[0].default_value = (3.1, 7.7, 0); L(oi.outputs['Random'], mu.inputs['Scale']); L(mu.outputs[0], ad.inputs[1])
    im = N('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'fotos', 'veta.webp'), check_existing=True); im.image.colorspace_settings.name = 'Non-Color'; L(ad.outputs[0], im.inputs[0])
    se = N('ShaderNodeSeparateColor'); L(im.outputs[0], se.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = lin(a); mx.inputs[7].default_value = lin(b)
    L(se.outputs[canal], mx.inputs[0]); L(mx.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rug
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .25; bu.inputs['Distance'].default_value = .003; L(se.outputs[canal], bu.inputs['Height']); L(bu.outputs[0], p.inputs['Normal'])
    return m
def caja(x0, x1, y0, y1, z0, z1, m, bis=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object; o.scale = (x1-x0, y1-y0, z1-z0)
    bpy.ops.object.transform_apply(location=False, scale=True); o.data.materials.append(m)
    if bis: v = o.modifiers.new('b', 'BEVEL'); v.width = bis; v.segments = 2
    return o
def luz(tipo, p, a, e, c, t=.2, cono=None):
    l = bpy.data.lights.new('l', tipo); l.energy = e; l.color = lin(c)[:3]
    if tipo == 'AREA': l.size = t
    else: l.shadow_soft_size = t
    if cono: l.spot_size = math.radians(cono); l.spot_blend = .8
    o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(a) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()

PET = mat('petroleo', '#1d5266', .42); LAMA = veta('lama', '#2b5668', '#12303d', .55, 2, (.42, 1.55), 'XZ')
TECHO = veta('techo', '#d79a55', '#8a4f22', .4, 0, (.6, 2), 'XY'); PIL = veta('pilar', '#c9803c', '#7a3d18', .4, 0, (1.55, .42), 'XZ')
PIEDRA = mat('piedra', '#b5aca0', .7); SUELO = mat('suelo', '#6d6a66', .55); NEGRO = mat('negro', '#15191b', .45, .4)
CRISTAL = mat('cristal', '#ff9630', .2, 0, 2.1); BOMB = mat('bombilla', '#ffe2b0', .3, 0, 22); FELP = mat('felpudo', '#2a2f31', 1)

# Paño central, con el hueco de la puerta (0,86 x 2,04 más el cerco)
H = 2.86; V = .5
caja(-1.62, -1.12, 0, .2, 0, H, PET); caja(1.12, 1.62, 0, .2, 0, H, PET); caja(-1.12, 1.12, 0, .2, 2.32, H, PET); caja(-V-.24, -V+.03, 0, .2, 0, 2.32, PET); caja(V-.03, V+.24, 0, .2, 0, 2.32, PET); caja(-V+.031, V-.031, 0, .2, 2.08, 2.32, PET)
for x in (-1, 1):
    # vidriera ámbar con listones de madera delante
    xa, xb = sorted((x * .76, x * 1.10)); caja(xa, xb, .09, .1, .04, 2.3, CRISTAL, 0)
    for i in range(5): u = xa + .03 + i * (xb - xa - .06) / 4; caja(u - .012, u + .012, .02, .08, .04, 2.3, PIL, .002)
    for z in (.02, 2.3): caja(xa - .02, xb + .02, -.01, .09, z - .02, z + .02, NEGRO)
    caja(*sorted((x * 1.62, x * 1.76)), -1.0, .2, 0, H, PIL)
    # muros laterales de lamas
    z = -.02
    while z < 5.4: caja(*sorted((x * 1.76, x * 7)), -.93, -.9, z, z + .188, LAMA, .006); z += .196
    caja(*sorted((x * 1.76, x * 7)), -.905, -.6, -.1, 5.4, NEGRO, 0)
    # aplique
    lx = x * 2.42; caja(lx - .07, lx + .07, -.99, -.93, 1.72, 2.02, NEGRO, .01); caja(lx - .055, lx + .055, -1.09, -.99, 1.99, 2.03, NEGRO, .006); caja(lx - .055, lx + .055, -1.09, -.99, 1.71, 1.74, NEGRO, .006); caja(lx - .035, lx + .035, -1.07, -1.0, 1.76, 1.97, BOMB, .01)
    luz('SPOT', (lx, -1.1, 1.72), (lx, -.96, 0), 60, '#ffb866', .03, 95); luz('SPOT', (lx, -1.1, 2.03), (lx, -.96, 4), 44, '#ffb866', .03, 95)
z = H + .22
while z < 5.4: caja(-1.76, 1.76, -.93, -.9, z, z + .188, LAMA, .006); z += .196
caja(-1.76, 1.76, -1.1, -.9, H - .02, H + .2, NEGRO, .006)
for i in range(11): caja(-1.76 + i * .32, -1.76 + (i + 1) * .32 - .006, -1.08, .2, H, H + .03, TECHO, .003)
for x in (-.95, 0, .95): bpy.ops.mesh.primitive_cylinder_add(radius=.05, depth=.01, location=(x, -.42, H - .004)); bpy.context.object.data.materials.append(BOMB); luz('SPOT', (x, -.42, H - .03), (x, -.12, 0), 150, '#ffc684', .05, 86)

# Suelo, escalón y felpudo
caja(-1.95, 1.95, -1.75, .2, -.17, 0, PIEDRA, .012); caja(-2.3, 2.3, -2.25, -1.75, -.34, -.17, PIEDRA, .012)
for i in range(-9, 9):
    for j in range(9): caja(i * .9 + .008, i * .9 + .892, -.9 - (j + 1) * .9 + .008, -.9 - j * .9 - .008, -.42, -.34, SUELO, .006)
caja(-20, 20, -14, 3, -.5, -.41, NEGRO, 0)
caja(-.55, .55, -.95, -.3, 0, .02, FELP, .006)

# Jardineras con boj
HOJA = [mat('h%d' % i, c, .6) for i, c in enumerate(('#3f7a34', '#5a9a3e', '#2f6230', '#7bb04c'))]
def boj(x, y, z, r, n):
    me = bpy.data.meshes.new('boj'); vs = []; fs = []; mi = []
    for i in range(n):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); c = d * r * random.uniform(.84, 1.03)
        u = d.cross(Vector((random.random(), random.random(), random.random()))).normalized(); w = (d + u * random.uniform(-.7, .7)).normalized(); t = .02 * random.uniform(.7, 1.3); h = w.cross(u).normalized()
        b = len(vs); vs += [c - h * t * .5, c + w * t * 1.2 - h * t * .1 + u * t * .2, c + w * t * 2, c + h * t * .5]; fs.append((b, b+1, b+2, b+3)); mi.append(random.choice((0, 0, 1, 1, 2, 3)))
    me.from_pydata(vs, [], fs); [me.materials.append(m) for m in HOJA]; me.polygons.foreach_set('material_index', mi); o = bpy.data.objects.new('boj', me); o.location = (x, y, z); s.collection.objects.link(o)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * .86, location=(x, y, z)); bpy.context.object.data.materials.append(HOJA[2])
for x in (-1, 1):
    caja(*sorted((x * 2.02, x * 4.9)), -1.75, -1.0, -.42, .12, NEGRO, .01)
    for px, pr in ((2.42, .36), (3.1, .29), (3.72, .38), (4.45, .32)): boj(x * px, -1.4 + random.uniform(-.05, .05), .1 + pr * .74, pr, 15000)

luz('AREA', (-5, -9, 7), (0, 0, 1), 620, '#7fb2d8', 6); luz('AREA', (6, -8, 3), (0, 0, 1), 150, '#8fb8e0', 5)
s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = lin('#4f7896'); b.inputs[1].default_value = .42
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; D = 9.0; c.location = (0, -D, 1.2); c.rotation_euler = (math.pi / 2, 0, 0)
c.data.sensor_fit = 'HORIZONTAL'; c.data.sensor_width = 36; c.data.lens = 36 * D / 9.6; c.data.shift_y = (1.0 - 1.2) / 9.6
s.render.engine = 'CYCLES'; s.cycles.samples = SP; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.render.resolution_x = AN; s.render.resolution_y = round(AN * 6.4 / 9.6)
s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .3
s.render.filepath = SAL; bpy.ops.render.render(write_still=True); print('LISTO')
