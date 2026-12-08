import bpy, os, numpy as np
RES=int(os.environ.get('RES','2048'))
bpy.ops.wm.open_mainfile(filepath="/opt/work/anat/baja.blend")
hi=bpy.data.objects['Alta']; lo=bpy.data.objects['Baja']; lm=lo.data
for uv in list(lm.uv_layers): lm.uv_layers.remove(uv)
lm.uv_layers.new(name='UVMap')
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=lo; lo.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=0.003, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
mat=bpy.data.materials.new('PielLode'); mat.use_nodes=True
lm.materials.clear(); lm.materials.append(mat)
nt=mat.node_tree; b=nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value=(0.66,0.67,0.69,1); b.inputs['Roughness'].default_value=0.42
img=bpy.data.images.new('NormalAnatomia',RES,RES,alpha=False); img.colorspace_settings.name='Non-Color'
tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=img; nt.nodes.active=tx
liso=bpy.data.materials.new('Liso'); hi.data.materials.clear(); hi.data.materials.append(liso)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1
bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=float(os.environ.get('JAULA','0.015')); bk.max_ray_distance=float(os.environ.get('RAYO','0.03')); bk.margin=8; bk.normal_space='TANGENT'
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo
bpy.ops.object.bake(type='NORMAL')
# limpiar texeles extremos
px=np.array(img.pixels[:]).reshape(RES,RES,4); t=px[...,:3]*2-1
malo=(t[...,2]<0.45)|(np.abs(t[...,0])>0.8)|(np.abs(t[...,1])>0.8)
malo=malo|np.roll(malo,1,0)|np.roll(malo,-1,0)|np.roll(malo,1,1)|np.roll(malo,-1,1)
print('texeles corregidos',int(malo.sum()))
bueno=(~malo).astype(float); acc=t*bueno[...,None]
k=lambda a: (np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))
for _ in range(60):
    if not malo.any(): break
    sacc=k(acc); sb=k(bueno); nv=(sb>0)&malo
    acc[nv]=sacc[nv]/sb[nv][:,None]; bueno[nv]=1; malo[nv]=False
t=acc/np.maximum(np.linalg.norm(acc,axis=-1,keepdims=True),1e-6)
px[...,:3]=t*0.5+0.5; img.pixels[:]=px.ravel()
img.filepath_raw='/opt/work/anat/normal_anatomia.png'; img.file_format='PNG'; img.save(); img.pack()
nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx.outputs['Color'],nm.inputs['Color']); nt.links.new(nm.outputs['Normal'],b.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/anat/horneado.blend")
print('HORNEADO')
