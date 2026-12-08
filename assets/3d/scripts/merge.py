import bpy, os, sys
SRC="/mnt/project-files/avatar Lode"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.fbx(filepath=os.path.join(SRC,"avatar.fbx"))
av=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
av.name="Avatar"
mesh=[o for o in bpy.data.objects if o.type=='MESH'][0]
mesh.name="Cuerpo"
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
av.animation_data_create()
names=[]
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.fbx') or f=='avatar.fbx': continue
    before=set(bpy.data.objects); acts_before=set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC,f))
    new=set(bpy.data.objects)-before
    act=(set(bpy.data.actions)-acts_before).pop()
    act.name=os.path.splitext(f)[0]; act.use_fake_user=True
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    names.append(act.name)
print("ACTIONS",names)
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/base.blend")
