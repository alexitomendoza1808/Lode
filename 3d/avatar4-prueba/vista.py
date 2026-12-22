# Render rápido (Cycles CPU): frente, lado, espalda. Si la malla tiene _MUSCULO, lo pinta por colores.
import bpy, sys, math, os, mathutils
a = sys.argv[sys.argv.index('--')+1:]; blend, out = a[0], a[1]; obj = a[2] if len(a) > 2 else None
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
mesh = bpy.data.objects[obj] if obj else [o for o in sc.objects if o.type == 'MESH'][0]
for o in sc.objects:
    if o.type == 'MESH' and o is not mesh: o.hide_render = True
m = mesh.data.materials[0] if os.environ.get('KEEP') else bpy.data.materials.new('v'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.8, 0.81, 0.83, 1); b.inputs['Roughness'].default_value = 0.5
mesh.hide_render = False
ATTR = os.environ.get('ATTR', '_MUSCULO')
PAL = [(0.85,0.85,0.87),(0.95,0.35,0.35),(0.8,0.1,0.15),(0.55,0.05,0.1),(0.2,0.55,0.95),(0.1,0.85,0.95),(0.1,0.3,0.7),
       (0.95,0.75,0.1),(0.9,0.5,0.05),(0.3,0.75,0.2),(0.65,0.95,0.3),(0.95,0.4,0.75),(0.6,0.2,0.8),(0.75,0.6,0.95),
       (0.95,0.9,0.4),(0.7,0.65,0.2),(0.2,0.6,0.5),(0.95,0.55,0.45),(0.4,0.4,0.95),(0.15,0.45,0.25),(0.95,0.7,0.85),(0.5,0.3,0.15)]
if ATTR in mesh.data.attributes:
    import numpy as np
    vals = np.empty(len(mesh.data.vertices), np.float32); mesh.data.attributes[ATTR].data.foreach_get('value', vals)
    ca = mesh.data.color_attributes.new('vcol', 'FLOAT_COLOR', 'POINT')
    cols = np.array([PAL[int(round(v)) % len(PAL)] + (1,) for v in vals], np.float32)
    ca.data.foreach_set('color', cols.ravel())
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'vcol'
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
mesh.data.materials.clear(); mesh.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
for nm, loc, en in [('k', (3, -4, 4), 700), ('r', (-4, 3, 3), 400), ('f', (-3, -4, 1), 300), ('b', (2, 5, 2), 300)]:
    l = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'AREA')); l.data.energy = en; l.data.size = 3; l.location = loc
    l.rotation_euler = (mathutils.Vector((0, 0, 1)) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)
sc.render.resolution_x, sc.render.resolution_y = int(os.environ.get('RX',500)), int(os.environ.get('RY',900))
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.03, 0.03, 0.035)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = float(os.environ.get('LENS',60))
zc = float(os.environ.get('ZC', 0.95)); d = float(os.environ.get('D', 5.0))
for nombre, ang in [('frente', 0), ('lado', 90), ('espalda', 180)]:
    an = math.radians(ang); cam.location = (d * math.sin(an), -d * math.cos(an), zc); cam.rotation_euler = (math.radians(90), 0, an)
    sc.render.filepath = out + '-' + nombre + '.png'; bpy.ops.render.render(write_still=True)
