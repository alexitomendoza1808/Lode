import bpy
bpy.ops.wm.open_mainfile(filepath="/opt/work/anat/tpose.blend")
o=bpy.data.objects['LodeAvatar']
for x in bpy.data.objects: x.select_set(x is o)
import shutil; shutil.copy('/opt/work/anat/normal_anatomia.png','/opt/work/anat/fbx/LodeAvatar_normal.png')
img=bpy.data.images['NormalAnatomia']
if img.packed_file: img.unpack(method='REMOVE')
img.source='FILE'; img.filepath='/opt/work/anat/fbx/LodeAvatar_normal.png'; img.reload(); img.colorspace_settings.name='Non-Color'
bpy.ops.export_scene.fbx(filepath='/opt/work/anat/fbx/LodeAvatar_Tpose.fbx', use_selection=True, object_types={'MESH'},
  apply_unit_scale=True, apply_scale_options='FBX_SCALE_ALL', axis_forward='-Z', axis_up='Y', mesh_smooth_type='FACE',
  use_tspace=False, path_mode='COPY', embed_textures=True, add_leaf_bones=False, bake_anim=False)
print('FBX OK')
