# Malla baja (~36k triángulos) + UV + mapa normal horneado desde la escultura alta.
import bpy, os, sys
RES = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 2048
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('alto.blend'))
sc = bpy.context.scene; hi = bpy.data.objects['Alto']
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = 'Cuerpo'; sc.collection.objects.link(lo)
bpy.context.view_layer.objects.active = lo
for o in sc.objects: o.select_set(o is lo)
d = lo.modifiers.new('dec', 'DECIMATE'); d.ratio = 36000 / sum(len(p.vertices) - 2 for p in hi.data.polygons); d.use_symmetry = True; d.symmetry_axis = 'X'
bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.object.shade_smooth()
print('baja', len(lo.data.vertices), 'tris', sum(len(p.vertices) - 2 for p in lo.data.polygons))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, area_weight=0.6)
bpy.ops.uv.pack_islands(margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('lode_normal', RES, RES, alpha=False); img.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('piel'); mat.use_nodes = True; nt = mat.node_tree; bs = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
lo.data.materials.clear(); lo.data.materials.append(mat)
for n in nt.nodes: n.select = False
tx.select = True; nt.nodes.active = tx
hi.data.materials.clear(); hi.data.materials.append(bpy.data.materials.new('alto'))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.margin = 12
for o in sc.objects: o.select_set(o in (hi, lo))
bpy.context.view_layer.objects.active = lo
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', use_selected_to_active=True, cage_extrusion=0.008, max_ray_distance=0.03)
img.filepath_raw = os.path.abspath('normal.png'); img.file_format = 'PNG'; img.save(); img.pack()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('bajo.blend'))
print('listo')
