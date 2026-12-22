"""Hornea la luz de la fachada con Blender (Cycles) y la guarda en una sola imagen.

Preparación, una vez:   python3 -m venv bl && bl/bin/pip install bpy numpy pillow
Uso:                    bl/bin/python scripts/horneado/fachada.py carpeta-temporal salida.webp [muestras]

La carpeta lleva el escena.json que deja saca.mjs. En la imagen va la raíz de la luz dividida entre TOPE
(el mismo TOPE_LUZ de src/mundo/fachada.ts).
"""
import json, math, sys
import bpy, numpy as np
from mathutils import Vector
from PIL import Image

carpeta, salida = sys.argv[1:3]
muestras = int(sys.argv[3]) if len(sys.argv) > 3 else 400
TOPE = 3.0
E = json.load(open(f'{carpeta}/escena.json'))
W, H = E['lamina']

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = 'CYCLES'
esc.cycles.device = 'CPU'
esc.cycles.samples = muestras
esc.cycles.max_bounces = 6
esc.cycles.diffuse_bounces = 5
esc.cycles.sample_clamp_indirect = 6
esc.cycles.caustics_reflective = esc.cycles.caustics_refractive = False
gira = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)  # de Y arriba a Z arriba

def malla(nombre, p, material, uv=None, color=None):
    p = gira(np.array(p, dtype=np.float32).reshape(-1, 3))
    m = bpy.data.meshes.new(nombre)
    m.from_pydata(p.tolist(), [], np.arange(len(p)).reshape(-1, 3).tolist())
    if uv is not None:
        m.uv_layers.new(name='luz').data.foreach_set('uv', np.array(uv, dtype=np.float32))
    if color is not None:
        c = np.array(color, dtype=np.float32).reshape(-1, 3)
        a = m.color_attributes.new('pintura', 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1), np.float32)], 1).ravel())
    m.materials.append(material)
    o = bpy.data.objects.new(nombre, m)
    esc.collection.objects.link(o)
    return o

def pintado(nombre, rgb=None, luz=0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    s = t.nodes.new('ShaderNodeOutputMaterial')
    if luz:
        n = t.nodes.new('ShaderNodeEmission')
        n.inputs['Strength'].default_value = luz
    else:
        n = t.nodes.new('ShaderNodeBsdfDiffuse')
    if rgb is None:
        a = t.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'pintura'
        t.links.new(a.outputs['Color'], n.inputs['Color'])
    else:
        n.inputs['Color'].default_value = (*rgb, 1)
    t.links.new(n.outputs[0], s.inputs['Surface'])
    return m

mc = pintado('casa')
casa = malla('casa', E['casa']['p'], mc, E['casa']['uv'], E['casa']['c'])
malla('puerta', E['puerta']['p'], pintado('puerta', (0.42, 0.2, 0.09)))
malla('celosia', E['celosia']['p'], pintado('celosia', (1, 0.56, 0.24), 3.2))

L = E['luces']
def foco(pos, mira, cd, angulo, borde, radio, color, d0, decae):
    l = bpy.data.lights.new('foco', 'SPOT')
    # En la web la luz decae con otro exponente: se igualan a la distancia que más se ve
    l.energy = cd * 4 * math.pi * d0 ** (2 - decae)
    l.color = color
    l.spot_size = angulo * 2
    l.spot_blend = borde
    l.shadow_soft_size = radio
    o = bpy.data.objects.new('foco', l)
    a, b = (Vector(gira(np.array([q], dtype=np.float32))[0]) for q in (pos, mira))
    o.location = a
    o.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
    esc.collection.objects.link(o)
for p, m in zip(L['focos'], L['miraFocos']):
    foco(p, m, 26, 0.66, 0.9, 0.05, L['color'], 1.4, 1.7)
foco(L['frente'], L['miraFrente'], 58, 0.36, 1.0, 0.16, L['color'], 4.2, 1.5)

mundo = bpy.data.worlds.new('cielo')
esc.world = mundo
mundo.use_nodes = True
f = next(n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND')
f.inputs['Color'].default_value = (*[c * 0.9 / math.pi + 0.045 for c in L['relleno']], 1)

img = bpy.data.images.new('luz', W, H, float_buffer=True, is_data=True)
n = mc.node_tree.nodes.new('ShaderNodeTexImage')
n.image = img
mc.node_tree.nodes.active = n
bpy.context.view_layer.objects.active = casa
casa.select_set(True)
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, margin_type='EXTEND', use_clear=True)
px = np.empty(W * H * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)[..., :3]
np.save(f'{carpeta}/fachada.npy', px)
print('luz: mediana', np.median(px), 'p99', np.percentile(px, 99), 'tope', px.max())
v = np.sqrt(np.clip(px / TOPE, 0, 1))
# Un pelo de ruido antes de redondear: sin él, los degradados largos hacen escalones
v = np.clip(v * 255 + np.random.default_rng(1).random(v.shape) - 0.5, 0, 255).round().astype(np.uint8)
Image.fromarray(v[::-1]).save(salida, quality=88, method=6)
