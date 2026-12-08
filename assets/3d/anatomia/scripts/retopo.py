import bpy, os, time
bpy.ops.wm.open_mainfile(filepath="/opt/work/anat/alta.blend")
hi=bpy.data.objects['Alta']
lo=hi.copy(); lo.data=hi.data.copy(); lo.name='Baja'; bpy.context.scene.collection.objects.link(lo)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=lo; lo.select_set(True)
d=lo.modifiers.new('d','DECIMATE'); d.ratio=float(os.environ.get('PRE','0.25'))
bpy.ops.object.modifier_apply(modifier='d')
t=time.time()
r=bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=True, use_preserve_sharp=False, use_preserve_boundary=False, smooth_normals=False, mode='FACES', target_faces=int(os.environ.get('CARAS','17500')), seed=0)
print('quadriflow',r,round(time.time()-t,1),'s')
md=lo.data; print('caras',len(md.polygons),'tris',sum(len(p.vertices)-2 for p in md.polygons),'verts',len(md.vertices))
for p in md.polygons: p.use_smooth=True
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/anat/baja.blend")
