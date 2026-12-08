import bpy, sys
f,obj,out=sys.argv[1:4]
bpy.ops.wm.open_mainfile(filepath=f)
for o in bpy.data.objects: o.select_set(o.name==obj)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_image_format='AUTO')
