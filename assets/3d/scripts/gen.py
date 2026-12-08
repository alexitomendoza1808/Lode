# Genera 4 animaciones nuevas sobre el esqueleto Mixamo con poses base + IK, y las hornea a keyframes.
import bpy, sys, math
sys.path.insert(0,'/opt/work/scripts')
from common import *
from mathutils import Vector, Matrix, Quaternion
bpy.ops.wm.open_mainfile(filepath="/opt/work/base.blend")
sc=bpy.context.scene; sc.render.fps=30
av=bpy.data.objects['Avatar']; P='mixamorig:'
MW=av.matrix_world.copy(); MW3=MW.to_3x3().normalized(); MWi=MW.inverted()
PB=av.pose.bones
for pb in PB: pb.rotation_mode='QUATERNION'
order=[pb for pb in PB]  # bpy da orden padre->hijo
def upd(): bpy.context.view_layer.update()
def grab(act, frame):
    setact(av, act); sc.frame_set(frame)
    d={pb.name:(pb.location.copy(), pb.rotation_quaternion.copy() if pb.rotation_mode=='QUATERNION' else pb.rotation_euler.to_quaternion(), pb.scale.copy()) for pb in PB}
    av.animation_data.action=None
    return d
def apply(d, only=None):
    for n,(l,q,s) in d.items():
        if only and not any(k in n for k in only): continue
        pb=PB[n]; pb.location=l; pb.rotation_quaternion=q; pb.scale=s
def W(b, tail=False):
    pb=PB[P+b]; return MW @ (pb.tail if tail else pb.head)
def rotw(b, axis, deg):
    upd(); pb=PB[P+b]
    ax=(MW3.inverted() @ Vector(axis)).normalized()
    R=Quaternion(ax, math.radians(deg)).to_matrix()
    M3=pb.matrix.to_3x3()
    Q=(M3.inverted() @ R @ M3).to_quaternion()
    pb.rotation_quaternion=pb.rotation_quaternion @ Q
def aim(b, dirw):
    upd(); pb=PB[P+b]
    cur=(MW3 @ (pb.tail-pb.head)).normalized(); d=Vector(dirw).normalized()
    q=cur.rotation_difference(d); ax,ang=q.to_axis_angle()
    if ang>1e-6: rotw(b, ax, math.degrees(ang))
def movew(b, delta):
    pb=PB[P+b]; dl=MWi.to_3x3() @ Vector(delta)
    pb.location=pb.location + pb.bone.matrix_local.to_3x3().inverted() @ dl
def lerp(a,b,t): return a+(b-a)*t
def ss(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def ease(t): t=max(0,min(1,t)); return t*t*t*(t*(6*t-15)+10)
def phase(f, keys):
    """keys: lista (frame, valor 0..1). Interpola con suavizado entre keys."""
    for (f0,v0),(f1,v1) in zip(keys, keys[1:]):
        if f0<=f<=f1: return lerp(v0,v1,ease((f-f0)/(f1-f0)) if f1>f0 else 1)
    return keys[-1][1]
def empty(name):
    e=bpy.data.objects.get(name) or bpy.data.objects.new(name,None)
    if name not in sc.collection.objects: sc.collection.objects.link(e)
    return e
def add_ik(bone, chain=2):
    t=empty('T_'+bone); p=empty('P_'+bone)
    c=PB[P+bone].constraints.new('IK'); c.target=t; c.pole_target=p; c.chain_count=chain; c.use_tail=True
    return c,t,p
def clear_ik():
    for pb in PB:
        for c in list(pb.constraints): pb.constraints.remove(c)
def calib(c, mid_bone, p):
    best=None
    for ang in (-90,0,90,180):
        c.pole_angle=math.radians(ang); upd()
        dist=(W(mid_bone)-p.location).length
        if best is None or dist<best[0]: best=(dist,ang)
    c.pole_angle=math.radians(best[1]); return best[1]
def swing_twist(q, axis=Vector((0,1,0))):
    p=Vector((q.x,q.y,q.z)).project(axis)
    tw=Quaternion((q.w,p.x,p.y,p.z)); 
    if tw.magnitude<1e-8: return q, Quaternion()
    tw.normalize(); return q @ tw.inverted(), tw
def basis_from_pose(name, Mpose, Pfinal):
    b=PB[name].bone
    if b.parent:
        rel=b.parent.matrix_local.inverted() @ b.matrix_local
        return (Pfinal[b.parent.name] @ rel).inverted() @ Mpose
    return b.matrix_local.inverted() @ Mpose

class Clip:
    def __init__(s, name, n, setup, frame, limbs, hand_lock=None, foot_lock=None):
        s.name, s.n, s.setup, s.frame, s.limbs = name, n, setup, frame, limbs
        s.hand_lock=hand_lock or {}; s.foot_lock=foot_lock or {}
def build(clip):
    clear_ik(); mk_iks(clip, clip.limbs)
    for pb in PB: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.scale=(1,1,1)
    av.animation_data.action=None
    iks={}
    for f in range(clip.n+1):
        clip.frame(f)   # fija la pose base FK del fotograma y posiciona objetivos IK (en espacio mundo)
        upd()
        if f==0:
            for limb,(c,mid,p) in clip._iks.items(): print(clip.name, limb,'pole',calib(c,mid,p))
            upd()
        dg=bpy.context.evaluated_depsgraph_get(); ev=av.evaluated_get(dg)
        final={pb.name: ev.pose.bones[pb.name].matrix.copy() for pb in PB}
        chain=set()
        for limb,(c,mid,p) in clip._iks.items():
            # brazo/pierna: limb = 'Left|Arm' etc
            side,kind=limb
            if kind=='Arm': chain|={P+side+'Arm',P+side+'ForeArm'}
            else: chain|={P+side+'UpLeg',P+side+'Leg'}
        # bloqueo de orientación mundial de manos/pies (con giro del antebrazo para no torcer la muñeca)
        locks={}
        for side,H in clip.hand_lock.items():
            fa=P+side+'ForeArm'; hn=P+side+'Hand'
            H3=MW3.inverted() @ (H(f) if callable(H) else H)
            F=final[fa]; loc=(F.to_3x3().inverted() @ H3).to_quaternion()
            sw,tw=swing_twist(loc)
            F3=F.to_3x3() @ tw.to_matrix()
            final[fa]=Matrix.Translation(F.translation) @ F3.to_4x4()
            final[hn]=Matrix.Translation(final[hn].translation) @ H3.to_4x4()
            chain|={fa,hn}
        for side,H3 in clip.foot_lock.items():
            fn=P+side+'Foot'; final[fn]=Matrix.Translation(final[fn].translation) @ H3.to_4x4(); chain.add(fn)
        clip._keys.append({n:basis_from_pose(n, final[n], final) for n in chain})
        clip._fk.append({pb.name:(pb.location.copy(),pb.rotation_quaternion.copy()) for pb in PB})
    clear_ik()
    act=bpy.data.actions.new(clip.name); act.use_fake_user=True
    setact(av, act)
    for f in range(clip.n+1):
        fk=clip._fk[f]; kk=clip._keys[f]
        for pb in PB:
            if pb.name in kk:
                l,q,sx=kk[pb.name].decompose(); pb.location=l; pb.rotation_quaternion=q
            else:
                pb.location,pb.rotation_quaternion=fk[pb.name]
            if f>0:
                pq=prev[pb.name]
                if pq.dot(pb.rotation_quaternion)<0: pb.rotation_quaternion=-pb.rotation_quaternion
        prev={pb.name:pb.rotation_quaternion.copy() for pb in PB}
        for pb in PB:
            if pb.name==P+'Hips' or pb.name in kk: pb.keyframe_insert('location', frame=f+1)
            pb.keyframe_insert('rotation_quaternion', frame=f+1)
    av.animation_data.action=None
    print('BUILT',clip.name,clip.n+1,'frames')
    return act

# ---------- poses de referencia ----------
IDLE=grab(bpy.data.actions['avatar inactivo'],1)
OHS=grab(bpy.data.actions['Overhead Squat'],169)
SUMO=grab(bpy.data.actions['Sumo Pull'],76)
GRIP=['HandThumb','HandIndex','HandMiddle','HandRing','HandPinky']
def hand_world(src, side):
    apply(src); upd(); M=MW3 @ PB[P+side+'Hand'].matrix.to_3x3(); return M
OHS_H={s:hand_world(OHS,s) for s in ('Left','Right')}
def base_standing(grip=OHS):
    apply(IDLE); apply(grip, only=GRIP)
SX={'Left':1,'Right':-1}
def mk_iks(clip, limbs):
    clip._iks={}; clip._keys=[]; clip._fk=[]
    for side,kind in limbs:
        bone=side+('ForeArm' if kind=='Arm' else 'Leg'); mid=side+('ForeArm' if kind=='Arm' else 'Leg')
        c,t,p=add_ik(bone); clip._iks[(side,kind)]=(c,mid,bpy.data.objects['P_'+bone])

# ---------- 1. Press de hombros ----------
def press_frame(f):
    N=75; base_standing()
    u=phase(f,[(0,0),(8,0),(30,1),(38,1),(70,0),(N,0)])
    rotw('Spine2',(1,0,0), -3*u)   # leve extensión al bloquear arriba
    rotw('Head',(1,0,0), -6*(1-abs(2*u-1)))  # la cabeza se aparta al pasar la barra
    upd()
    for side,s in SX.items():
        sh=W(side+'Arm')
        bot=sh+Vector((0.07*s,-0.13,0.03)); top=sh+Vector((0.03*s,-0.03,0.485))
        bpy.data.objects['T_'+side+'ForeArm'].location=bot.lerp(top,u)
        pb_=sh+Vector((0.30*s,-0.25,-0.35)); pt=sh+Vector((0.55*s,0.0,0.05))
        bpy.data.objects['P_'+side+'ForeArm'].location=pb_.lerp(pt,u)
# ---------- 2. Dominada ----------
PU={}
def pull_frame(f):
    N=90; base_standing()
    u=phase(f,[(0,0),(10,0),(35,1),(42,1),(80,0),(N,0)])
    for side in SX: rotw(side+'UpLeg',(0,1,0),-5*SX[side]); rotw(side+'UpLeg',(1,0,0),-18); rotw(side+'Leg',(1,0,0),35); rotw(side+'Foot',(1,0,0),25)
    rotw('Spine',(1,0,0),-4*u); rotw('Head',(1,0,0),-8*u)
    for side,s in SX.items(): rotw(side+'Shoulder',(0,1,0), 10*s*(1-u))  # hombros elevados colgando
    movew('Hips',(0,0,lerp(0.24,0.62,u)))
    upd()
    for side,s in SX.items():
        sh=W(side+'Arm')
        bpy.data.objects['T_'+side+'ForeArm'].location=Vector((0.33*s, -0.04, PU['bar0']))
        bpy.data.objects['P_'+side+'ForeArm'].location=sh+Vector((0.5*s,-0.15,-0.25))
# ---------- 3. Remo inclinado ----------
RW={}
def row_frame(f):
    N=66; apply(IDLE); apply(SUMO, only=GRIP+['Hand'])
    for side in SX: PB[P+side+'Hand'].rotation_quaternion=SUMO[P+side+'Hand'][1]
    upd()
    if 'feet' not in RW:
        RW['feet']={s:W(s+'Foot') for s in SX}; RW['footrot']={s:PB[P+s+'Foot'].matrix.to_3x3() for s in SX}
    u=phase(f,[(0,0),(6,0),(24,1),(32,1),(60,0),(N,0)])
    movew('Hips',(0,0.13,-0.09)); rotw('Hips',(1,0,0),48)
    rotw('Spine1',(1,0,0),-4); rotw('Spine2',(1,0,0),-3*u)
    rotw('Neck',(1,0,0),-14); rotw('Head',(1,0,0),-8)
    upd()
    for side,s in SX.items():
        bpy.data.objects['T_'+side+'Leg'].location=RW['feet'][side]
        knee=W(side+'Leg'); bpy.data.objects['P_'+side+'Leg'].location=knee+Vector((0.05*s,-0.6,0))
        sh=W(side+'Arm'); hips=W('Hips')
        up=(W('Neck')-hips).normalized(); front=up.cross(Vector((1,0,0))).normalized()
        if front.z>0: front=-front
        bot=sh+Vector((0.02*s,-0.03,-0.47))
        top=hips+up*0.20+front*0.13+Vector((0.17*s,0,0))
        bpy.data.objects['T_'+side+'ForeArm'].location=bot.lerp(top,u)
        bpy.data.objects['P_'+side+'ForeArm'].location=sh+Vector((0.25*s,0.45,0.35))
# ---------- 4. Tríceps (extensión por encima de la cabeza, solo codos) ----------
def tri_frame(f):
    N=72; base_standing()
    for side in SX: PB[P+side+'Shoulder'].rotation_quaternion=OHS[P+side+'Shoulder'][1]
    u=phase(f,[(0,0),(6,0),(36,1),(42,1),(66,0),(N,0)])  # 0 = brazos extendidos, 1 = codos flexionados
    for side,s in SX.items():
        ua=Vector((-0.17*s,-0.04,1)).normalized()
        aim(side+'Arm', ua)
        back=(Vector((0,1,0)) - ua*ua.dot(Vector((0,1,0)))).normalized()
        phi=math.radians(lerp(6,140,u))
        fa=(ua*math.cos(phi)+back*math.sin(phi)) ; fa=(fa+Vector((-0.12*s,0,0))*(1-u)).normalized()
        aim(side+'ForeArm', fa)
    rotw('Head',(1,0,0),5*u)

print('NAME',__name__)
if True:
    which=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['press','pull','row','tri']
    out=[]
    if 'press' in which:
        c=Clip('Press de hombros',75,None,press_frame,[('Left','Arm'),('Right','Arm')], hand_lock=OHS_H)
        out.append(build(c))
    if 'pull' in which:
        # altura de barra: hombro en cuelgue + largo de brazo casi extendido
        base_standing(); 
        for side in SX: rotw(side+'Shoulder',(0,1,0),10*SX[side])
        movew('Hips',(0,0,0.24)); upd(); PU['bar0']=W('LeftArm').z+0.46
        c=Clip('Dominada',90,None,pull_frame,[('Left','Arm'),('Right','Arm')], hand_lock=OHS_H)
        out.append(build(c))
    if 'row' in which:
        c=Clip('Remo inclinado',66,None,row_frame,[('Left','Arm'),('Right','Arm'),('Left','Leg'),('Right','Leg')])
        apply(IDLE); upd(); c.foot_lock={s:PB[P+s+'Foot'].matrix.to_3x3() for s in SX}
        out.append(build(c))
    if 'tri' in which:
        c=Clip('Triceps',72,None,tri_frame,[])
        out.append(build(c))
    for o in [o for o in bpy.data.objects if o.type=='EMPTY']: bpy.data.objects.remove(o)
    for pb in PB: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
    bpy.ops.wm.save_as_mainfile(filepath="/opt/work/full.blend")
