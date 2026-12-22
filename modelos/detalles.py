# Imágenes de detalle para las casillas que no tienen foto. Se renderizan con Cycles.
# Uso: blender -b --factory-startup -P modelos/detalles.py -- <cual> <carpeta de modelos> <salida.png>
import bpy, os, sys, math
from mathutils import Vector
cual, MOD, SAL = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
def lin(h): return tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)

def madera(m, a, b, rug, canal=0, prueba=None):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
    o = N('ShaderNodeOutputMaterial'); p = N('ShaderNodeBsdfPrincipled'); L(p.outputs[0], o.inputs[0])
    uv = N('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.55, .42, 1)
    im = N('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'fotos', 'veta.webp'), check_existing=True); im.image.colorspace_settings.name = 'Non-Color'
    L(uv.outputs[0], mp.inputs[0]); L(mp.outputs[0], im.inputs[0]); se = N('ShaderNodeSeparateColor'); L(im.outputs[0], se.inputs[0])
    def ramp(a, b, c):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = lin(a); x.inputs[7].default_value = lin(b); L(se.outputs[c], x.inputs[0]); return x.outputs[2]
    col = ramp(a, b, canal); p.inputs['Roughness'].default_value = rug
    if prueba:  # media pieza en crudo, media barnizada
        g = N('ShaderNodeNewGeometry'); q = N('ShaderNodeSeparateXYZ'); L(g.outputs['Position'], q.inputs[0])
        d = N('ShaderNodeMath'); d.operation = 'MULTIPLY_ADD'; L(se.outputs[1], d.inputs[0]); d.inputs[1].default_value = .12; L(q.outputs[2], d.inputs[2])
        k = N('ShaderNodeMath'); k.operation = 'GREATER_THAN'; L(d.outputs[0], k.inputs[0]); k.inputs[1].default_value = prueba
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L(k.outputs[0], x.inputs[0]); L(ramp('#ead3ac', '#c9a26c', 0), x.inputs[6]); L(col, x.inputs[7]); col = x.outputs[2]
        r = N('ShaderNodeMapRange'); L(k.outputs[0], r.inputs[0]); r.inputs[3].default_value = .85; r.inputs[4].default_value = .22; L(r.outputs[0], p.inputs['Roughness'])
    L(col, p.inputs['Base Color'])
    b_ = N('ShaderNodeBump'); b_.inputs['Strength'].default_value = .12; b_.inputs['Distance'].default_value = .002; L(se.outputs[canal], b_.inputs['Height']); L(b_.outputs[0], p.inputs['Normal'])

def liso(m, c, metal=0, rug=.4):
    m.use_nodes = True; p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = lin(c); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rug

def trae(n):
    bpy.ops.import_scene.gltf(filepath=f'{MOD}/{n}.glb')
    for m in bpy.data.materials:
        k = m.name.split('.')[0]
        if k == 'laton': liso(m, '#d3983a', 1, .2)
        elif k == 'acero': liso(m, '#c9cdd0', 1, .25)
        elif k == 'negro': liso(m, '#161718', .3, .4)
M = lambda k: bpy.data.materials[k]
def cam(p, a, f=85, ap=None):
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); c.location = p; c.data.lens = f
    c.rotation_euler = (Vector(a) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c; c.data.sensor_fit = 'HORIZONTAL'
    if ap: c.data.dof.use_dof = True; c.data.dof.focus_distance = (Vector(a) - Vector(p)).length; c.data.dof.aperture_fstop = ap
def luz(p, a, e, t, c='#ffffff'):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = t; l.color = lin(c)[:3]
    o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(a) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
def pared(c, y=.35):
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, y, 0), rotation=(math.pi / 2, 0, 0)); m = bpy.data.materials.new('pared'); liso(m, c, 0, .9); bpy.context.object.data.materials.append(m)

def perfil(caja_, color, metal, rug, camaras, x0=0):
    """Esquina de un perfil hueco, cortado para ver las cámaras por dentro."""
    m = bpy.data.materials.new('p'); liso(m, color, metal, rug); g = .0028 if camaras > 2 else .0018
    W, H, L = caja_; tab = [(0, W, 0, g), (0, W, H - g, H), (0, g, 0, H), (W - g, W, 0, H), (W, W + .014, 0, g * 1.5), (-.001, .02, H, H + .018)]
    for i in range(1, camaras): tab.append((W * i / camaras, W * i / camaras + g * .7, 0, H))
    if camaras > 2: tab.append((0, W, H * .55, H * .55 + g * .7))
    for a, b, c, d in tab:
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.dimensions = (b - a, L, d - c); o.location = (x0 + (a + b) / 2, L / 2, (c + d) / 2)
        bpy.ops.object.transform_apply(location=False, scale=True); o.data.materials.append(m); v = o.modifiers.new('b', 'BEVEL'); v.width = .0005; v.segments = 2

if cual == 'herrajes':
    trae('entrada'); madera(M('marco'), '#a5522b', '#4a1a0c', .3, 1); madera(M('moldura'), '#c07338', '#6e3214', .3, 1)
    cam((-.02, -1.0, 1.18), (.565, -.03, .95), 90, 4); luz((-1.2, -1.4, 2.2), (.5, 0, .95), 38, .8, '#fff0dc'); luz((1.6, -1, 1), (.5, 0, .95), 10, .6, '#d6f0e2')
elif cual == 'barnizado':
    trae('castellana'); madera(M('marco'), '#eebb70', '#a5601f', .22, 0, 1.17); madera(M('panel'), '#a5522b', '#4a1a0c', .2, 1, 1.17)
    cam((1.35, -1.75, 1.45), (.46, 0, 1.12), 85, 6); luz((-1.4, -1.4, 2.4), (.4, 0, 1.1), 70, .9, '#fff0dc'); luz((1.8, -1, .6), (.4, 0, 1.1), 14, .8, '#d6f0e2')
elif cual == 'montaje':
    trae('castellana'); madera(M('marco'), '#f2c987', '#b9742f', .35); madera(M('panel'), '#a5522b', '#4a1a0c', .35, 1); pared('#a9cdb9', -.02)
    e = bpy.data.objects.new('e', None); s.collection.objects.link(e); e.location = (.86, -.0225, 0); bpy.context.view_layer.update()
    for o in list(s.objects):
        if o.get('grupo') == 'hoja': o.parent = e; o.matrix_parent_inverse = e.matrix_world.inverted()
    e.rotation_euler.z = math.radians(62)
    cam((-.85, -2.0, 1.9), (.72, -.2, 1.62), 70, 6); luz((-1.6, -2.2, 2.8), (.7, 0, 1.6), 110, 1, '#fff0dc')
else:
    pvc = cual == 'pvc'
    pared('#2f7f68' if pvc else '#b4d6c4', .6); bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, -.0002)); q = bpy.data.materials.new('s'); liso(q, '#2f7f68' if pvc else '#b4d6c4', 0, .8); bpy.context.object.data.materials.append(q)
    if pvc: perfil((.07, .062, .34), '#f6f6f3', 0, .28, 4); perfil((.07, .078, .3), '#f6f6f3', 0, .28, 3, .1)
    else: perfil((.05, .045, .34), '#b9bec2', 1, .32, 2); perfil((.05, .09, .3), '#2c3033', .8, .42, 2, .085)
    cam((-.24, -.42, .27), (.075, .07, .035), 75, 8); luz((-.6, -.5, .9), (.07, .1, 0), 9, .4, '#fff0dc'); luz((.8, -.3, .4), (.07, .1, 0), 3, .4)
s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = lin('#e2efe8'); s.world.node_tree.nodes['Background'].inputs[1].default_value = .55
s.render.engine = 'CYCLES'; s.cycles.samples = 72; s.cycles.use_denoising = True; s.render.resolution_x = 800; s.render.resolution_y = 1200  # la proporción del hueco de los arcos
s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
s.render.filepath = SAL; bpy.ops.render.render(write_still=True); print('LISTO')
