import bpy, bmesh, numpy as np, os
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='modelo.glb')
ms=[o for o in bpy.data.objects if o.type=='MESH']
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
bpy.ops.object.join()
o=bpy.context.active_object
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x)
bm=bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
print('borde', sum(1 for e in bm.edges if e.is_boundary), 'no-manifold', sum(1 for e in bm.edges if not e.is_manifold))
bm.to_mesh(o.data); bm.free()
o.name='Alto'
v=np.array([x.co for x in o.data.vertices])
# cara: punta de la nariz = punto más saliente en y por encima de 1.65
h=v[v[:,2]>1.6]; print('cabeza y', h[:,1].min().round(3), h[:,1].max().round(3), 'x', h[:,0].mean().round(3))
print('verts', len(v), 'tris', sum(len(p.vertices)-2 for p in o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('alto.blend'))
