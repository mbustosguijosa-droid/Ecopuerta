"""Hornea un tramo de la galería: todos los demás son iguales y usan la misma imagen.

Rojo: lo que recibe cada punto de la luz escondida en las hornacinas. Verde: cuánto cielo ve (los rincones, menos).
Uso: bl/bin/python scripts/horneado/sala.py carpeta-temporal salida.webp [muestras]
"""
import json, sys
import bpy, numpy as np
from PIL import Image

carpeta, salida = sys.argv[1:3]
muestras = int(sys.argv[3]) if len(sys.argv) > 3 else 400
S = json.load(open(f'{carpeta}/escena.json'))['sala']
W, H = S['lamina']
LARGO = S['largo']

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene
esc.render.engine = 'CYCLES'
esc.cycles.device = 'CPU'
esc.cycles.samples = muestras
esc.cycles.max_bounces = esc.cycles.diffuse_bounces = 5
gira = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)

def malla(nombre, p, material, uv=None, dx=0.0, brillo=None):
    p = np.array(p, dtype=np.float32).reshape(-1, 3)
    alto = p[:, 1].copy()
    p = gira(p)
    p[:, 0] += dx
    m = bpy.data.meshes.new(nombre)
    m.from_pydata(p.tolist(), [], np.arange(len(p)).reshape(-1, 3).tolist())
    if uv is not None:
        m.uv_layers.new(name='luz').data.foreach_set('uv', np.array(uv, dtype=np.float32))
    if brillo:
        a = m.color_attributes.new('luz', 'FLOAT_COLOR', 'CORNER')
        k = np.array([brillo(y) for y in alto], dtype=np.float32)
        a.data.foreach_set('color', np.stack([k, k, k, np.ones_like(k)], 1).ravel())
    m.materials.append(material)
    o = bpy.data.objects.new(nombre, m)
    esc.collection.objects.link(o)
    return o

def material(nombre, gris=0.35, luz=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    s = t.nodes.new('ShaderNodeOutputMaterial')
    n = t.nodes.new('ShaderNodeEmission' if luz else 'ShaderNodeBsdfDiffuse')
    n.inputs['Color'].default_value = (gris, gris, gris, 1)
    if luz:
        a = t.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'luz'
        t.links.new(a.outputs['Color'], n.inputs['Color'])
        n.inputs['Strength'].default_value = luz
    t.links.new(n.outputs[0], s.inputs['Surface'])
    return m

def tiras(p, n=24):
    """Parte el fondo liso en franjas, para que la luz pueda bajar de arriba abajo."""
    p = np.array(p, dtype=np.float32).reshape(-1, 3)
    (x0, y0, z), (x1, y1, _) = p.min(0), p.max(0)
    ys = np.linspace(y0, y1, n + 1)
    return np.concatenate([[[x0, a, z], [x1, a, z], [x1, b, z], [x0, a, z], [x1, b, z], [x0, b, z]] for a, b in zip(ys, ys[1:])]).ravel(), y0, y1

pared, suelo = material('pared'), material('suelo', 0.2)
fondo, y0, y1 = tiras(S['fondo']['p'])
caida = lambda y: float(np.interp((y1 - y) / (y1 - y0), [0, 0.34, 0.74, 1], [1, 0.55, 0.16, 0.05]))
muros, bandas, fondos = [], [], []
encendido, apagado = material('fondo', luz=2.6), material('fondo-apagado')
for k in range(-2, 3):
    # Solo el tramo del centro lleva el reparto que se hornea
    muros.append(malla(f'muro{k}', S['muro']['p'], pared, S['muro']['uv'] if k == 0 else None, k * LARGO))
    bandas.append(malla(f'suelo{k}', S['banda']['p'], suelo, S['banda']['uv'] if k == 0 else None, k * LARGO))
    fondos.append(malla(f'fondo{k}', fondo, encendido, None, k * LARGO, caida))
pared0, suelo0 = pared.copy(), suelo.copy()
muros[2].data.materials[0] = pared0
bandas[2].data.materials[0] = suelo0

cielo = bpy.data.worlds.new('cielo')
esc.world = cielo
cielo.use_nodes = True
aire = next(n for n in cielo.node_tree.nodes if n.type == 'BACKGROUND')
img = bpy.data.images.new('luz', W, H, float_buffer=True, is_data=True)
for m in (pared0, suelo0):
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = img
    m.node_tree.nodes.active = n
for o in (muros[2], bandas[2]):
    o.select_set(True)
bpy.context.view_layer.objects.active = muros[2]

def hornea(luz_cielo):
    aire.inputs['Color'].default_value = (luz_cielo,) * 3 + (1,)
    for o in fondos:
        o.data.materials[0] = apagado if luz_cielo else encendido
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, margin_type='EXTEND', use_clear=True)
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(H, W, 4)[..., 0].copy()

de_dentro, de_cielo = hornea(0.0), hornea(1.0)
np.save(f'{carpeta}/sala.npy', np.stack([de_dentro, de_cielo], -1))
print('hornacina', np.percentile(de_dentro, [50, 90, 99]), 'cielo', np.percentile(de_cielo, [5, 50, 99]))
# El cielo solo entra por delante: una pared lisa ve la mitad, y eso cuenta como 1
v = np.sqrt(np.clip(np.stack([de_dentro, de_cielo / np.percentile(de_cielo, 90), np.zeros_like(de_dentro)], -1), 0, 1))
v = np.clip(v * 255 + np.random.default_rng(1).random(v.shape) - 0.5, 0, 255).round().astype(np.uint8)
Image.fromarray(v[::-1]).save(salida, quality=88, method=6)
