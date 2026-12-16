import bpy, sys, os, math
a = sys.argv[sys.argv.index('--') + 1:]
glb, out, tex = a[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb))
sc = bpy.context.scene
me = [o for o in sc.objects if o.type == 'MESH'][0]
m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(tex)); t.interpolation = 'Closest'
nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
me.data.materials.clear(); me.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 900
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.3, 0.3, 0.3)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 0.75
cam.location = (0, 3, 1.25); cam.rotation_euler = (math.radians(90), 0, math.radians(180))
l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 2; l.rotation_euler = (math.radians(30), 0, math.radians(160)); sc.collection.objects.link(l)
sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
