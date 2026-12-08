# A-pose → T-pose: esqueleto auxiliar simple, pesos automáticos, se giran los brazos a horizontal y se aplica.
import bpy, numpy as np, os
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="/opt/work/anat/horneado.blend")
lo=bpy.data.objects['Baja']; md=lo.data
bpy.data.objects.remove(bpy.data.objects['Alta'])
co=np.zeros(len(md.vertices)*3); md.vertices.foreach_get('co',co); co=co.reshape(-1,3)
def brazo(z):   # centro del segmento más externo (x>0) a la altura z
    s=co[(np.abs(co[:,2]-z)<0.008)&(co[:,0]>0)]
    xs=np.sort(s[:,0]); g=np.where(np.diff(xs)>0.012)[0]; lo_=xs[g[-1]+1] if len(g) else xs[0]
    a=s[s[:,0]>=lo_]; return Vector(a.mean(0))
def pierna(z):
    s=co[(np.abs(co[:,2]-z)<0.008)&(co[:,0]>0.02)&(co[:,0]<0.2)]; return Vector(s.mean(0))
ZH=float(os.environ.get('ZH','1.42'))
codo=brazo(1.07); muneca=brazo(0.87); punta=brazo(0.73)
torso=co[(np.abs(co[:,2]-ZH)<0.01)]; yh=float(torso[:,1].mean())
hombro=Vector((0.19, yh, ZH))
cad=pierna(0.90); rod=pierna(0.50); tob=pierna(0.10)
print('hombro',tuple(round(v,3) for v in hombro),'codo',tuple(round(v,3) for v in codo),'muñeca',tuple(round(v,3) for v in muneca),'punta',tuple(round(v,3) for v in punta))
arm=bpy.data.armatures.new('Rig'); ao=bpy.data.objects.new('Rig',arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
E=arm.edit_bones
def hueso(n,h,t,p=None):
    b=E.new(n); b.head=h; b.tail=t
    if p: b.parent=E[p]; 
    return b
yc=float(co[np.abs(co[:,2]-1.0)<0.01][:,1].mean())
hueso('Cadera',(0,yc,0.92),(0,yc,1.10)); hueso('Columna',(0,yc,1.10),(0,yc,1.32),'Cadera'); hueso('Pecho',(0,yc,1.32),(0,yh,1.50),'Columna')
hueso('Cuello',(0,yh,1.50),(0,yh,1.63),'Pecho'); hueso('Cabeza',(0,yh,1.63),(0,yh,1.85),'Cuello')
for s,lado in ((1,'L'),(-1,'R')):
    m=lambda v: Vector((v.x*s,v.y,v.z))
    hueso('Clav'+lado,(0.03*s,yh,1.45),m(hombro),'Pecho'); E['Clav'+lado].use_connect=False
    hueso('Brazo'+lado,m(hombro),m(codo),'Clav'+lado); hueso('Ante'+lado,m(codo),m(muneca),'Brazo'+lado); hueso('Mano'+lado,m(muneca),m(punta),'Ante'+lado)
    hueso('Muslo'+lado,m(cad),m(rod),'Cadera'); hueso('Pierna'+lado,m(rod),m(tob),'Muslo'+lado)
    hueso('Pie'+lado,m(tob),m(tob)+Vector((0,-0.14,-0.06)),'Pierna'+lado)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active=ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
sin=sum(1 for v in md.vertices if len(v.groups)==0); print('vértices sin peso',sin)
# pose: brazo, antebrazo y mano alineados en horizontal
bpy.ops.object.mode_set(mode='POSE')
for s,lado in ((1,'L'),(-1,'R')):
    for n in ('Brazo','Ante','Mano'):
        pb=ao.pose.bones[n+lado]; bpy.context.view_layer.update()
        M=ao.matrix_world.inverted()@ (ao.matrix_world@pb.matrix)
        actual=(pb.tail-pb.head).normalized(); meta=Vector((s,0,0))
        q=actual.rotation_difference(meta)
        mat=pb.matrix.copy(); loc=mat.to_translation()
        nueva=(q.to_matrix().to_4x4()@mat.to_3x3().to_4x4()); nueva.translation=loc
        pb.matrix=nueva
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.objects.active=lo; lo.select_set(True)
mod=[m for m in lo.modifiers if m.type=='ARMATURE'][0]
bpy.ops.object.modifier_apply(modifier=mod.name)
lo.parent=None; bpy.data.objects.remove(ao)
for g in list(lo.vertex_groups): lo.vertex_groups.remove(g)
lo.name='LodeAvatar'; md.name='LodeAvatar'
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/anat/tpose.blend")
co=np.zeros(len(md.vertices)*3); md.vertices.foreach_get('co',co); co=co.reshape(-1,3)
print('ancho T',co[:,0].min().round(3),co[:,0].max().round(3),'alto',co[:,2].max().round(3))
