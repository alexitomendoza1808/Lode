# Fase 1: avatar de estudio. Malla reducida, máscaras de músculo (_MUSCULO), coordenada de fibra (_FIBRA),
# borde del short (_SHORT) y huesos de agarre GripL/GripR en el centro del puño.
import bpy, sys, math, bmesh, numpy as np
sys.path.insert(0,'/opt/work/scripts')
from mathutils import Vector, Matrix
bpy.ops.wm.open_mainfile(filepath="/opt/work/final.blend")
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
# 2) posiciones de reposo en mundo y hueso dominante
MW=me.matrix_world
co=np.array([tuple(MW@v.co) for v in md.vertices])
gn=[g.name for g in me.vertex_groups]
dom=[]
for v in md.vertices:
    gs=[g for g in v.groups if g.weight>0]
    dom.append(gn[max(gs,key=lambda g:g.weight).group].replace(P,'') if gs else '')
def bh(n): return av.matrix_world@av.data.bones[P+n].head_local
L={n:bh(n) for n in ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot']}
# centro antero-posterior del torso por altura
tor=[i for i,d in enumerate(dom) if d in ('Hips','Spine','Spine1','Spine2','Neck','LeftShoulder','RightShoulder')]
zb=np.linspace(0.9,1.7,33); yc=[]
for a,b in zip(zb,zb[1:]):
    s=[co[i,1] for i in tor if a<=co[i,2]<b and abs(co[i,0])<0.12]
    yc.append(np.median(s) if s else 0.0)
def ycen(z): return float(np.interp(z,(zb[:-1]+zb[1:])/2,yc))
IDS=['','pecho_sup','pecho_med','pecho_inf','delt_ant','delt_lat','delt_post','trap_sup','trap_med','dorsal','romboides','biceps','triceps','antebrazo','abs_sup','abs_inf','oblicuos','gluteos','cuadriceps','isquios','aductores','pantorrillas']
I={k:i for i,k in enumerate(IDS)}
mus=np.zeros(len(co)); fib=np.zeros(len(co)); sho=np.full(len(co),-1.0)
sh=L['LeftArm']; el=L['LeftForeArm']
for i,(p,d) in enumerate(zip(co,dom)):
    x,y,z=p; ax=abs(x); s=1 if x>=0 else -1
    front = y < ycen(z)
    m=''; fa=Vector((0,0,1))
    side=d.replace('Left','').replace('Right','')
    if side in ('Arm','Shoulder') and ax>0.17:
        t=(ax-sh.x)/(el.x-sh.x); dy=y-sh.y; dz=z-sh.z; ang=math.degrees(math.atan2(dz,-dy))  # 0=delante, 90=arriba, 180=detrás
        if t<0.42:
            m='delt_ant' if ang<55 and ang>-60 else 'delt_lat' if 55<=ang<=125 else 'delt_post' if (ang>125 or ang<-150) else ('biceps' if dy<0 else 'triceps')
            fa=Vector((1,0,0))
        else:
            m='biceps' if dy<0 else 'triceps'; fa=Vector((1,0,0))
    elif side=='ForeArm': m='antebrazo'; fa=Vector((1,0,0))
    elif side in ('Hand',) or 'Hand' in side: m=''
    elif side in ('Head','HeadTop_End'): m=''
    elif side=='Neck' or (side in ('Shoulder','Spine2') and z>1.50):
        m='' if front else ('trap_sup' if ax<0.2 else '')
        if front and side!='Neck' and z<1.56 and ax<0.17: m='pecho_sup'
        fa=Vector((s*1,0,-0.6))
    elif side in ('Spine','Spine1','Spine2','Shoulder') or (side=='Hips' and z>1.05):
        if front:
            if z>1.30 and ax<0.20:
                m='pecho_sup' if z>1.44 else 'pecho_med' if z>1.37 else 'pecho_inf'; fa=Vector((s*1,0,0.25*(z-1.40)*10))
            elif z>1.30: m='dorsal'; fa=Vector((0,0,1))
            elif ax<0.085: m='abs_sup' if z>1.17 else 'abs_inf'; fa=Vector((0,0,1))
            else: m='oblicuos'; fa=Vector((s*0.5,0,1))
        else:
            if z>1.47 and ax<0.20: m='trap_sup'; fa=Vector((s,0,-0.5))
            elif 1.32<z<=1.50 and ax<0.05: m='trap_med'; fa=Vector((1,0,0))
            elif 1.30<z<=1.47 and ax<0.12: m='romboides'; fa=Vector((s,0,-0.6))
            elif 1.12<z<=1.47 and ax>=0.08: m='dorsal'; fa=Vector((s*0.5,0,1))
            else: m=''
    elif side=='Hips':
        m='gluteos' if not front and z<1.05 else ('abs_inf' if front and z>0.95 and ax<0.09 else '')
        fa=Vector((s,0,-1))
    elif side=='UpLeg':
        hip=Vector((s*L['LeftUpLeg'].x,L['LeftUpLeg'].y,L['LeftUpLeg'].z)); kn=Vector((s*L['LeftLeg'].x,L['LeftLeg'].y,L['LeftLeg'].z))
        if not front and z>0.86: m='gluteos'; fa=Vector((s,0,-1))
        else:
            a=(kn-hip).normalized(); pv=Vector(p)-hip; q=pv-a*pv.dot(a)
            ang=math.degrees(math.atan2(-q.y, -s*q.x))  # 0=hacia dentro, 90=delante
            m='aductores' if -50<ang<45 and z>0.6 else ('cuadriceps' if q.y<0 or abs(ang)>135 else 'isquios')
            fa=a
    elif side=='Leg':
        kz=L['LeftLeg'].z; fz=L['LeftFoot'].z; t=(kz-z)/(kz-fz); axy=L['LeftLeg'].y+(L['LeftFoot'].y-L['LeftLeg'].y)*t
        m='pantorrillas' if y>axy+0.005 and t<0.8 else ''; fa=Vector((0,0,1))
    mus[i]=I[m]
    # fibra: coordenada perpendicular a la dirección de las fibras (las estrías corren a lo largo de ellas)
    fa=fa.normalized(); perp=fa.cross(Vector((0,1,0)))
    if perp.length<1e-3: perp=fa.cross(Vector((1,0,0)))
    fib[i]=Vector(p).dot(perp.normalized())
    # short: distancia con signo al borde (positivo = dentro del short)
    if side in ('Hips','UpLeg','Spine') or (side=='Spine' and z<1.10):
        sho[i]=min(z-0.80, 1.075-z)
print('vertices por músculo', {IDS[k]:int((mus==k).sum()) for k in range(len(IDS))})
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
        if n.type=='TEX_IMAGE' and 'Normal' not in (n.image.name+n.image.filepath): nt.nodes.remove(n)
    b.inputs['Base Color'].default_value=(0.75,0.76,0.78,1); b.inputs['Roughness'].default_value=0.5; b.inputs['Metallic'].default_value=0
    b.inputs['Emission Strength'].default_value=0
for img in list(bpy.data.images):
    if img.users==0: bpy.data.images.remove(img)
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/estudio.blend")
