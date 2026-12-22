# render de cerca: -- blend obj salida.png x y z (objetivo) az el dist
import bpy, os, sys, math, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0]))
sc = bpy.context.scene; ob = bpy.data.objects[a[1]]; ob.hide_render = False; ob.hide_viewport = False
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
    elif o.type == 'MESH' and o is not ob: o.hide_render = True
m = bpy.data.materials.new('v'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.8, 0.8, 0.82, 1); b.inputs['Roughness'].default_value = 0.5
ob.data.materials.clear(); ob.data.materials.append(m)
t = mathutils.Vector(tuple(map(float, a[3:6])))
cams = [tuple(map(float, c.split(','))) for c in a[6].split(';')]
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.2, 0.2, 0.22, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sc.render.engine = 'CYCLES'
if sc.render.engine == 'CYCLES': sc.cycles.samples = 16; sc.cycles.device = 'CPU'
sc.render.resolution_x = sc.render.resolution_y = 500
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 50
ld = bpy.data.lights.new('l', 'SUN'); ld.energy = 3; lo = bpy.data.objects.new('l', ld); sc.collection.objects.link(lo)
for i, (az, el, d) in enumerate(cams):
    az, el = math.radians(az), math.radians(el)
    cam.location = t + mathutils.Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * d
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); lo.rotation_euler = cam.rotation_euler
    sc.render.filepath = os.path.abspath(a[2] + f'_{i}.png'); bpy.ops.render.render(write_still=True)
