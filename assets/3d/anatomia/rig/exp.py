import bpy
bpy.ops.wm.open_mainfile(filepath="/opt/work/nuevo/nuevo.blend")
a=bpy.data.objects['Nuevo']; a.animation_data.action=None
for pb in a.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath="/opt/work/nuevo/nuevo_raw.glb", export_format='GLB', export_animation_mode='ACTIONS', export_force_sampling=True,
  export_optimize_animation_size=True, export_anim_single_armature=True, export_yup=True, export_image_format='AUTO', export_def_bones=False)
print('OK')
