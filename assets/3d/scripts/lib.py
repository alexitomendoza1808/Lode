# Genera 4 animaciones nuevas sobre el esqueleto Mixamo con poses base + IK, y las hornea a keyframes.
import bpy, sys, math
sys.path.insert(0,'/opt/work/scripts')
from common import *
from mathutils import Vector, Matrix, Quaternion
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

