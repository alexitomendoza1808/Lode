import bpy, sys, numpy as np
sys.path.insert(0,'/opt/work/scripts')
from common import *
bpy.ops.wm.open_mainfile(filepath="/opt/work/full.blend")
av=bpy.data.objects['Avatar']
for m in bpy.data.materials:
    if not m.node_tree: continue
    nt=m.node_tree; b=nt.nodes['Principled BSDF']
    for l in list(nt.links):
        if l.to_socket==b.inputs['Roughness']:
            g=l.from_node.image; w,h=g.size
            a=np.empty(w*h*4,np.float32); g.pixels.foreach_get(a)
            a=a.reshape(-1,4); r=np.ones_like(a); r[:,:3]=1.0-a[:,:3]
            img=bpy.data.images.new(g.name.replace('Glossiness','Roughness')+'_rough', w, h); img.colorspace_settings.name='Non-Color'
            img.pixels.foreach_set(r.ravel()); img.pack()
            l.from_node.image=img; img.name=m.name+'_Roughness'
            print('roughness', m.name, float(r[:,0].mean()))
    b.inputs['Metallic'].default_value=0.0
    for n in nt.nodes:
        if n.type=='TEX_IMAGE' and any(k in n.image.name or k in n.image.filepath for k in ('Normal','Specular','Glossiness','Roughness')):
            n.image.colorspace_settings.name='Non-Color'
# acciones: todas aplicables al avatar
acts=[a for a in bpy.data.actions]
print('ACTIONS',[a.name for a in acts])
av.animation_data.action=None
for pb in av.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.rotation_euler=(0,0,0)
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/final.blend")
bpy.ops.export_scene.gltf(filepath="/opt/work/out/avatar_raw.glb", export_format='GLB',
    export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
    export_optimize_animation_size=True, export_anim_single_armature=True,
    export_morph=False, export_cameras=False, export_lights=False, export_yup=True,
    export_image_format='AUTO')
print('EXPORTED')
