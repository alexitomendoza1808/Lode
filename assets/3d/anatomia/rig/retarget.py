# Pasa las 18 animaciones del avatar anterior (Mixamo, 65 huesos) al avatar nuevo (Mixamo, 33 huesos).
# Rotaciones como deltas en espacio mundo respecto al reposo de cada esqueleto; la cadera se escala por altura.
import bpy, time
from mathutils import Matrix, Quaternion, Vector
bpy.ops.wm.open_mainfile(filepath="/opt/work/final.blend")
src=bpy.data.objects['Avatar']
bpy.ops.import_scene.fbx(filepath='/mnt/user-data/uploads/c7e110eb-T-Pose.fbx', automatic_bone_orientation=False)
dst=[o for o in bpy.data.objects if o.type=='ARMATURE' and o is not src][0]; dst.name='Nuevo'
malla=[o for o in bpy.data.objects if o.type=='MESH' and o.parent is dst][0]; malla.name='CuerpoNuevo'
for a in list(bpy.data.actions):
    if 'mixamo.com' in a.name: bpy.data.actions.remove(a)
if dst.animation_data: dst.animation_data.action=None
print('dst mw',[tuple(round(v,3) for v in r) for r in dst.matrix_world])
SW=src.matrix_world; DW=dst.matrix_world
import os; AMORT=float(os.environ.get('AMORT','0.5'))
orden=[]
def rec(b):
    orden.append(b.name); [rec(c) for c in b.children]
rec(dst.data.bones['mixamorig:Hips'])
nombres=[n for n in orden if n in src.data.bones]
print('huesos comunes',len(nombres),'de',len(orden))
Rs={n:(SW@src.data.bones[n].matrix_local).to_quaternion() for n in nombres}
Rd={n:(DW@dst.data.bones[n].matrix_local).to_quaternion() for n in orden}
DWq=DW.to_quaternion()
# escala de la cadera: altura de la cadera en reposo
hs=(SW@src.data.bones['mixamorig:Hips'].head_local).z; hd=(DW@dst.data.bones['mixamorig:Hips'].head_local).z
k=hd/hs; print('altura cadera src',round(hs,3),'dst',round(hd,3),'k',round(k,3))
hs0=SW@src.data.bones['mixamorig:Hips'].head_local; hd0=DW@dst.data.bones['mixamorig:Hips'].head_local
acciones=[a for a in bpy.data.actions if a.users and a.name!='']
src_acts=[a for a in bpy.data.actions]
db=dst.data.bones
for pb in dst.pose.bones: pb.rotation_mode='QUATERNION'
t0=time.time()
for act in src_acts:
    if act.name.startswith('Nuevo|'): continue
    src.animation_data.action=act
    f0,f1=[int(x) for x in act.frame_range]
    nueva=bpy.data.actions.new(act.name+'__n')
    dst.animation_data_create(); dst.animation_data.action=nueva
    for f in range(f0,f1+1):
        bpy.context.scene.frame_set(f)
        Mw={}   # matriz mundo deseada de cada hueso destino (rotación + posición resultante)
        for n in orden:
            b=db[n]
            if n in nombres:
                Wsrc=(SW@src.pose.bones[n].matrix).to_quaternion()
                dq=Wsrc@Rs[n].inverted()
                if 'Shoulder' in n:   # clavícula: menos encogimiento (la piel del trapecio se estira mucho)
                    qp=Mw[b.parent.name].to_quaternion()@Rd[b.parent.name].inverted()
                    dq=qp.slerp(dq,AMORT)
                q=dq@Rd[n]
            else:   # huesos finales sin pareja: siguen al padre con su reposo relativo
                qp=Mw[b.parent.name].to_quaternion(); q=qp@Rd[b.parent.name].inverted()@Rd[n]
            if b.parent is None:
                hp=SW@src.pose.bones[n].head
                pos=hd0+(hp-hs0)*k
            else:
                Mp=Mw[b.parent.name]
                rel=(db[b.parent.name].matrix_local.inverted()@b.matrix_local)
                pos=(DW@ (DW.inverted()@Mp @ rel)).translation if False else (Mp@rel).translation
            Mw[n]=Matrix.LocRotScale(pos,q,Vector((1,1,1)))
        for n in orden:
            b=db[n]; pb=dst.pose.bones[n]
            Ma=DW.inverted()@Mw[n]                     # espacio armadura
            if b.parent is None: base=b.matrix_local
            else: base=(DW.inverted()@Mw[b.parent.name])@(db[b.parent.name].matrix_local.inverted()@b.matrix_local)
            # quitar la escala de DW en el espacio armadura
            basis=base.normalized().inverted()@Ma.normalized() if False else None
            pb.matrix=Ma
        # matrix= recalcula basis desde el padre YA evaluado: hay que actualizar en orden
        bpy.context.view_layer.update()
        for n in orden:
            pb=dst.pose.bones[n]
            pb.matrix=DW.inverted()@Mw[n]
            bpy.context.view_layer.update() if dst.data.bones[n].children else None
        for n in orden:
            pb=dst.pose.bones[n]
            pb.keyframe_insert('rotation_quaternion',frame=f,group=n)
            if db[n].parent is None: pb.keyframe_insert('location',frame=f,group=n)
    nueva.name=act.name+'__n'
    print(act.name, f1-f0+1, 'cuadros', round(time.time()-t0,1),'s')
# renombrar: las acciones nuevas toman el nombre original
for a in list(bpy.data.actions):
    if not a.name.endswith('__n'): bpy.data.actions.remove(a)
for a in bpy.data.actions: a.name=a.name[:-3]; a.use_fake_user=True
dst.animation_data.action=None
bpy.data.objects.remove(src, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type=='MESH' and o is not malla: bpy.data.objects.remove(o)
# pesos: el cuello y la cabeza no siguen a las clavículas; suavizado general de pesos
vg={g.name:g.index for g in malla.vertex_groups}
cab=[vg[n] for n in vg if any(k in n for k in ('Neck','Head'))]; hom=[vg[n] for n in vg if 'Shoulder' in n]
for v in malla.data.vertices:
    ws={g.group:g.weight for g in v.groups}
    dom=max(ws,key=ws.get) if ws else None
    if dom in cab:
        for h in hom:
            if h in ws: malla.vertex_groups[h].remove([v.index])
bpy.ops.object.select_all(action='DESELECT'); malla.select_set(True); bpy.context.view_layer.objects.active=malla
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=int(os.environ.get('SMW','3')))
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/nuevo/nuevo.blend")
print('LISTO')
