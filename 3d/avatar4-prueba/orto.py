# Vista ortográfica con cuadrícula métrica. Uso: orto.py -- blend obj salida vista(frente|espalda|izq|arriba|abajo) cx cy escala
import bpy, sys, os, math, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
blend, obj, out, vista = a[:4]; c1, c2, esc = map(float, a[4:7])
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
me = bpy.data.objects[obj]; me.hide_render = False
for o in sc.objects:
    if o.type == 'MESH' and o is not me: o.hide_render = True
m = bpy.data.materials.new('g'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.75, 0.75, 0.77, 1); b.inputs['Roughness'].default_value = 0.6
me.data.materials.clear(); me.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 1000
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.02, 0.02, 0.02)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = esc
D = {'frente': ((c1, -3, c2), (0, 0, 1)), 'espalda': ((c1, 3, c2), (0, 0, 1)), 'izq': ((3, c1, c2), (0, 0, 1)),
     'arriba': ((c1, c2, 4), (0, 1, 0)), 'abajo': ((c1, c2, -2), (0, 1, 0))}
loc, up = D[vista]; cam.location = loc
R = {'frente': (90, 0, 0), 'espalda': (90, 0, 180), 'izq': (90, 0, 90), 'arriba': (0, 0, 0), 'abajo': (180, 0, 0)}[vista]
cam.rotation_euler = tuple(math.radians(x) for x in R)
# luz rasante para ver surcos
for nm, rot, en in [('s1', (math.radians(55), 0, math.radians(-30)), 3.0), ('s2', (math.radians(60), 0, math.radians(150)), 1.5), ('s3', (math.radians(-60), 0, 0), 0.8)]:
    l = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'SUN')); l.data.energy = en; l.rotation_euler = rot; sc.collection.objects.link(l)
sc.render.filepath = os.path.abspath(out + '_raw.png'); bpy.ops.render.render(write_still=True)
