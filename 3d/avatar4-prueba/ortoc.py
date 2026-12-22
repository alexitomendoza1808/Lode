# Igual que orto.py pero coloreado por atributo (ATTR) con la paleta de vista.py
import bpy, sys, os, math, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
blend, obj, out, vista = a[:4]; c1, c2, esc = map(float, a[4:7]); ATTR = os.environ.get('ATTR', '_MUSCULO')
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
me = bpy.data.objects[obj]; me.hide_render = False
for o in sc.objects:
    if o.type == 'MESH' and o is not me: o.hide_render = True
PAL = [(.8,.8,.8),(.9,.2,.2),(.95,.5,.2),(.95,.8,.2),(.5,.85,.25),(.2,.75,.6),(.2,.6,.95),(.45,.35,.95),(.8,.35,.9),(.95,.35,.6),(.6,.2,.2),(.2,.45,.25),(.25,.3,.6),(.65,.55,.2),(.3,.85,.95),(.95,.65,.65),(.55,.95,.55),(.65,.65,.95),(.9,.9,.5),(.5,.3,.15),(.15,.5,.5),(.5,.15,.45)]
n = len(me.data.vertices); v = np.empty(n, np.float32); me.data.attributes[ATTR].data.foreach_get('value', v); v = v.round().astype(int)
col = me.data.color_attributes.new('vc', 'FLOAT_COLOR', 'POINT')
cc = np.array([PAL[i % len(PAL)] + (1,) for i in v], np.float32); col.data.foreach_set('color', cc.ravel())
m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'vc'; nt.links.new(at.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.6
me.data.materials.clear(); me.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 900
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.02, 0.02, 0.02)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = esc
D = {'frente': (c1, -3, c2), 'espalda': (c1, 3, c2), 'izq': (3, c1, c2)}
cam.location = D[vista]
cam.rotation_euler = tuple(math.radians(x) for x in {'frente': (90, 0, 0), 'espalda': (90, 0, 180), 'izq': (90, 0, 90)}[vista])
for nm, rot, en in [('s1', (math.radians(55), 0, math.radians(-30)), 3.0), ('s2', (math.radians(60), 0, math.radians(150)), 1.5), ('s3', (math.radians(-60), 0, 0), 0.8)]:
    l = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'SUN')); l.data.energy = en; l.rotation_euler = rot; sc.collection.objects.link(l)
sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
