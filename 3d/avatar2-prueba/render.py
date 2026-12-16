# Render rápido (Cycles CPU) de un .blend: frente, lado y espalda en una imagen. Uso: render.py <in.blend> <out.png> [modo]
# modo = 'gris' (material gris) o 'musculos' (color por atributo _MUSCULO si existe)
import sys, bpy, math
from mathutils import Vector
src, out = sys.argv[1], sys.argv[2]; modo = sys.argv[3] if len(sys.argv) > 3 else 'gris'
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene
mallas = [o for o in sc.objects if o.type == 'MESH' and o.visible_get()]
for o in sc.objects:
    if o.type == 'MESH' and o not in mallas: o.hide_render = True
mat = bpy.data.materials.new('prev'); mat.use_nodes = True
nt = mat.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = 0.45
if modo == 'musculos':
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = '_VIS'
    mth = nt.nodes.new('ShaderNodeMath'); mth.operation = 'DIVIDE'; mth.inputs[1].default_value = 21.0
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
    import colorsys
    while len(cr.elements) < 22: cr.elements.new(0.5)
    for i, el in enumerate(cr.elements):
        el.position = (i - 0.5) / 21 if i else 0.0
        if i == 0: el.color = (0.75, 0.75, 0.75, 1)
        else:
            r, g, b = colorsys.hsv_to_rgb((i * 0.381) % 1, 0.75, 0.95); el.color = (r, g, b, 1)
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
else:
    bs.inputs['Base Color'].default_value = (0.72, 0.73, 0.76, 1)
for o in mallas:
    keep_nm = None
    if modo == 'normal' and o.data.materials and o.data.materials[0]:
        continue
    o.data.materials.clear(); o.data.materials.append(mat)
mn = Vector((min(min((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for o in mallas) for i in range(3)))
mx = Vector((max(max((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for o in mallas) for i in range(3)))
cen = (mn + mx) / 2; alto = mx.z - mn.z
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
sc.render.resolution_x = 1200; sc.render.resolution_y = 900; sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05, 0.05, 0.06, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
def luz(nombre, rot, e):
    l = bpy.data.lights.new(nombre, 'SUN'); l.energy = e; ob = bpy.data.objects.new(nombre, l); sc.collection.objects.link(ob); ob.rotation_euler = rot
luz('k', (math.radians(50), 0, math.radians(30)), 3.2); luz('f', (math.radians(70), 0, math.radians(-120)), 1.2); luz('r', (math.radians(-60), 0, math.radians(180)), 1.5)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = alto * 1.08 * 4 / 3 * 3 / 3
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
# tres copias lado a lado: frente, lado, espalda (se rota el conjunto)
import copy
ancho = alto * 0.62
vistas = [0, 90, 180]
objs = []
for k, ang in enumerate(vistas):
    piv = bpy.data.objects.new('piv%d' % k, None); sc.collection.objects.link(piv)
    piv.location = (cen.x + (k - 1) * ancho, cen.y, 0); piv.rotation_euler = (0, 0, math.radians(ang))
    for o in mallas:
        if k == 0: c = o
        else:
            c = o.copy(); sc.collection.objects.link(c)
        arm = c.find_armature() if hasattr(c, 'find_armature') else None
        c.parent = piv; c.matrix_parent_inverse.identity(); c.location = (-cen.x, -cen.y, 0)
        for m in c.modifiers:
            if m.type == 'ARMATURE': m.show_render = False
co.location = (cen.x, cen.y - 6, cen.z); co.rotation_euler = (math.radians(90), 0, 0)
cam.ortho_scale = max(alto * 1.08, ancho * 3.1) * (1200 / 900 if ancho * 3.1 > alto * 1.08 * 1200 / 900 else 1)
cam.ortho_scale = alto * 1.08 * 1200 / 900
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('ok', out)
