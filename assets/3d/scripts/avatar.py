# Fase 1: avatar de estudio. Malla reducida, máscaras de músculo (_MUSCULO), coordenada de fibra (_FIBRA),
# borde del short (_SHORT) y huesos de agarre GripL/GripR en el centro del puño.
import bpy, sys, math, bmesh, numpy as np
sys.path.insert(0,'/opt/work/scripts')
from mathutils import Vector, Matrix
import os
bpy.ops.wm.open_mainfile(filepath=os.environ.get("FUENTE","/opt/work/final.blend"))
av=bpy.data.objects['Avatar']; me=bpy.data.objects['Cuerpo']; P='mixamorig:'
av.animation_data.action=None
for pb in av.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.rotation_euler=(0,0,0); pb.scale=(1,1,1)
bpy.context.view_layer.update()
# 1) reducir malla
TARGET=int(sys.argv[1]) if len(sys.argv)>1 else 34000
tris=sum(len(p.vertices)-2 for p in me.data.polygons)
mod=me.modifiers.new('Dec','DECIMATE'); mod.ratio=TARGET/tris; mod.use_collapse_triangulate=True
# el modificador Armature debe ir después del decimate
arm=[m for m in me.modifiers if m.type=='ARMATURE'][0]
bpy.context.view_layer.objects.active=me
with bpy.context.temp_override(object=me, active_object=me):
    bpy.ops.object.modifier_move_to_index(modifier='Dec', index=0)
    bpy.ops.object.modifier_apply(modifier='Dec')
md=me.data
print('tris tras reducir', sum(len(p.vertices)-2 for p in md.polygons), 'verts', len(md.vertices))
from musculos import etiquetar, IDS
co,dom,mus,fib,sho=etiquetar(av,me)
md=me.data
def add_attr(name, arr):
    a=md.attributes.get(name) or md.attributes.new(name,'FLOAT','POINT')
    a.data.foreach_set('value', arr.astype(np.float32))
add_attr('_MUSCULO',mus); add_attr('_FIBRA',fib); add_attr('_SHORT',sho)
# 3) huesos de agarre en el centro del puño (medido en la pose de Overhead Squat)
G={'Left':Vector((-1.06,7.99,-0.88)),'Right':Vector((0.84,8.35,-0.43))}
bpy.context.view_layer.objects.active=av
bpy.ops.object.mode_set(mode='EDIT')
eb=av.data.edit_bones
for side,g in G.items():
    h=eb[P+side+'Hand']; M=h.matrix.copy()
    b=eb.new('Grip'+side[0]); b.parent=h; b.use_deform=False
    hp=M@g; b.head=hp; b.tail=hp+M.to_3x3()@Vector((0,4,0)); b.roll=h.roll
    b.matrix=Matrix.Translation(hp)@M.to_3x3().to_4x4()
bpy.ops.object.mode_set(mode='OBJECT')
# 4) un material neutro: solo se conserva el mapa normal (el resto lo pone el motor)
for m in md.materials:
    nt=m.node_tree; b=nt.nodes['Principled BSDF']
    for l in list(nt.links):
        if l.to_node==b and l.to_socket.name not in ('Normal',): nt.links.remove(l)
    for n in list(nt.nodes):
        if n.type=='TEX_IMAGE' and ('Normal' not in (n.image.name+n.image.filepath) or os.environ.get('SINNORMAL')): nt.nodes.remove(n)
    b.inputs['Base Color'].default_value=(0.75,0.76,0.78,1); b.inputs['Roughness'].default_value=0.5; b.inputs['Metallic'].default_value=0
    b.inputs['Emission Strength'].default_value=0
for img in list(bpy.data.images):
    if img.users==0: bpy.data.images.remove(img)
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/estudio.blend")
