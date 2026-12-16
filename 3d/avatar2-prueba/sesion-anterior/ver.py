import bpy, sys, math, os, mathutils
args = sys.argv[sys.argv.index('--')+1:]
blend, out = args[0], args[1]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(blend))
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
mesh = [o for o in sc.objects if o.type == 'MESH'][0]
# material gris claro
m = bpy.data.materials.new('gris'); m.diffuse_color = (0.82, 0.83, 0.85, 1)
mesh.data.materials.clear(); mesh.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
for nm, loc, en, sz in [('k', (3, -4, 4), 600, 3), ('r', (-4, 3, 3), 400, 3), ('f', (-3, -4, 1), 200, 4)]:
    l = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'AREA')); l.data.energy = en; l.data.size = sz; l.location = loc
    l.rotation_euler = (mathutils.Vector((0, 0, 1)) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(l)
sc.render.resolution_x, sc.render.resolution_y = 600, 900
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.03, 0.03, 0.035)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 60
for nombre, ang in [('frente', 0), ('espalda', 180), ('lado', 90)]:
    a = math.radians(ang)
    d = 5.2
    cam.location = (d * math.sin(a), -d * math.cos(a), 1.0)
    cam.rotation_euler = (math.radians(90), 0, a)
    sc.render.filepath = out + '-' + nombre + '.png'
    bpy.ops.render.render(write_still=True)
