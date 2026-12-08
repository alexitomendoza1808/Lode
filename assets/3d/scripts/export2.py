import bpy
bpy.ops.wm.open_mainfile(filepath="/opt/work/estudio.blend")
av=bpy.data.objects['Avatar']; av.animation_data.action=None
for pb in av.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
bpy.ops.export_scene.gltf(filepath="/opt/work/out/estudio_raw.glb", export_format='GLB', export_animation_mode='ACTIONS',
  export_force_sampling=True, export_optimize_animation_size=True, export_anim_single_armature=True, export_attributes=True,
  export_morph=False, export_cameras=False, export_lights=False, export_yup=True, export_image_format='AUTO', export_def_bones=False)
print('EXPORTED')
