# v2: agarre real de barra (objetivo = centro del puño), dominada con piernas cruzadas, tríceps con bisagra real del codo.
import bpy, sys, math, json
sys.path.insert(0,'/opt/work/scripts')
bpy.ops.wm.open_mainfile(filepath="/opt/work/base.blend")
from lib import *
import numpy as np
SX={'Left':1,'Right':-1}
XA=(MW3.inverted() @ Vector((1,0,0))).normalized()   # eje X mundial en espacio armadura
BAR_R=0.0145
IDLE=grab(bpy.data.actions['avatar inactivo'],1)
OHS=grab(bpy.data.actions['Overhead Squat'],169)
FING=['HandThumb','HandIndex','HandMiddle','HandRing','HandPinky']
def circum(p1,p2,p3):
    a=p2-p1; b=p3-p1; ab=a.cross(b)
    return p1+(ab.cross(a)*b.length_squared + b.cross(ab)*a.length_squared)/(2*ab.length_squared)
# --- geometría del puño (de Overhead Squat, que sujeta una barra) en el marco local de la mano ---
apply(OHS); upd()
GR={}
for side in SX:
    Hm=PB[P+side+'Hand'].matrix; Hi=Hm.inverted()
    cs=[]
    for fn in ('Index','Middle','Ring'):
        pts=[PB[P+side+'Hand'+fn+'1'].head, PB[P+side+'Hand'+fn+'3'].head, PB[P+side+'Hand'+fn+'4'].tail]
        cs.append(circum(*pts))
    g=sum(cs,Vector())/3
    k=(PB[P+side+'HandIndex1'].head-PB[P+side+'HandPinky1'].head)
    GR[side]=(Hi@g, (Hi.to_3x3()@k).normalized())
    print('grip',side,'centro local',tuple(round(x,2) for x in GR[side][0]))
def grip_H3(side, fdir):
    g,k=GR[side]; y=Vector((0,1,0)); kp=(k-y*k.dot(y)).normalized(); z=y.cross(kp)
    K=(-SX[side]*XA).normalized(); Y=(fdir-K*fdir.dot(K)).normalized(); Z=Y.cross(K)
    return Matrix((Y,K,Z)).transposed() @ Matrix((y,kp,z))
# --- bisagra real del codo medida en BicepCurl ---
BC=bpy.data.actions['BicepCurl']; HINGE={}
for side,(fa,fb) in {'Left':(165,120),'Right':(94,35)}.items():
    setact(av,BC); sc.frame_set(fa); upd()
    UA=PB[P+side+'Arm'].matrix.to_3x3(); FA=PB[P+side+'ForeArm'].matrix.to_3x3(); HA=PB[P+side+'Hand'].matrix.to_3x3()
    relA=UA.inverted()@FA; handA=FA.inverted()@HA
    fingA={n:(PB[n].location.copy(),PB[n].rotation_quaternion.copy()) for n in [pb.name for pb in PB] if side+'Hand' in n and n!=P+side+'Hand'}
    sc.frame_set(fb); upd()
    relB=PB[P+side+'Arm'].matrix.to_3x3().inverted()@PB[P+side+'ForeArm'].matrix.to_3x3()
    ax,ang=(relB@relA.inverted()).to_quaternion().to_axis_angle()
    HINGE[side]=(ax.normalized(), relA, handA, fingA)
    print('bisagra',side,tuple(round(x,2) for x in ax),'ang',round(math.degrees(ang)))
av.animation_data.action=None

class Clip:
    def __init__(s, name, n, frame, limbs, grips=(), override=None, bar=None):
        s.name,s.n,s.frame,s.limbs,s.grips,s.override,s.bar=name,n,frame,limbs,grips,override,bar
        s.gt={}
def mk_iks(clip):
    clip._iks={}
    for side,kind in clip.limbs:
        bone=side+('ForeArm' if kind=='Arm' else 'Leg')
        c,t,p=add_ik(bone); clip._iks[(side,kind)]=(c,bone,p)
def evalpose():
    dg=bpy.context.evaluated_depsgraph_get(); ev=av.evaluated_get(dg)
    return {pb.name: ev.pose.bones[pb.name].matrix.copy() for pb in PB}
def grip_fix(final, side):
    fa=P+side+'ForeArm'; hn=P+side+'Hand'
    F=final[fa]; fdir=F.to_3x3().col[1].normalized()
    H3=grip_H3(side, fdir)
    loc=(F.to_3x3().inverted()@H3).to_quaternion(); sw,tw=swing_twist(loc)
    final[fa]=Matrix.Translation(F.translation)@(F.to_3x3()@tw.to_matrix()).to_4x4()
    Hm=Matrix.Translation(final[hn].translation)@H3.to_4x4(); final[hn]=Hm
    return MW@(Hm@GR[side][0])
def build(clip):
    clear_ik(); mk_iks(clip)
    for pb in PB: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.scale=(1,1,1)
    av.animation_data.action=None
    keys=[]; fks=[]; grips=[]
    for f in range(clip.n+1):
        clip.frame(f, clip); upd()
        if f==0:
            for limb,(c,mid,p) in clip._iks.items(): calib(c,mid,p)
        for side in clip.grips:   # el objetivo IK de la muñeca se corrige hasta que el centro del puño cae en la barra
            bpy.data.objects['T_'+side+'ForeArm'].location=clip.gt[side].copy()
        for it in range(6 if clip.grips else 1):
            upd(); final=evalpose(); gw={}
            for side in clip.grips:
                gw[side]=grip_fix(final, side)
                e=clip.gt[side]-gw[side]; bpy.data.objects['T_'+side+'ForeArm'].location+=e
        upd(); final=evalpose(); gw={side:grip_fix(final,side) for side in clip.grips}
        chain=set()
        for (side,kind) in clip._iks:
            chain|=({P+side+'Arm',P+side+'ForeArm'} if kind=='Arm' else {P+side+'UpLeg',P+side+'Leg'})
        for side in clip.grips: chain.add(P+side+'Hand')
        if clip.override: chain|=clip.override(f, final)
        keys.append({n:basis_from_pose(n, final[n], final) for n in chain})
        fks.append({pb.name:(pb.location.copy(),pb.rotation_quaternion.copy()) for pb in PB})
        grips.append({s:list(v) for s,v in gw.items()})
    err=max([(Vector(g[s])-clip.gt_hist[i][s]).length for i,g in enumerate(grips) for s in g] or [0])
    clear_ik()
    act=bpy.data.actions.get(clip.name)
    if act: bpy.data.actions.remove(act)
    act=bpy.data.actions.new(clip.name); act.use_fake_user=True; setact(av,act); prev=None
    for f in range(clip.n+1):
        for pb in PB:
            if pb.name in keys[f]:
                l,q,_=keys[f][pb.name].decompose(); pb.location=l; pb.rotation_quaternion=q
            else: pb.location,pb.rotation_quaternion=fks[f][pb.name]
            if prev and prev[pb.name].dot(pb.rotation_quaternion)<0: pb.rotation_quaternion=-pb.rotation_quaternion
        prev={pb.name:pb.rotation_quaternion.copy() for pb in PB}
        for pb in PB:
            if pb.name==P+'Hips' or pb.name in keys[f]: pb.keyframe_insert('location', frame=f+1)
            pb.keyframe_insert('rotation_quaternion', frame=f+1)
    av.animation_data.action=None
    print('BUILT',clip.name,clip.n+1,'error agarre max (m)',round(err,4))
    return grips
def settarget(clip, side, v):
    clip.gt[side]=Vector(v); clip.gt_hist.setdefault(clip._f,{})[side]=Vector(v)

# ---------------- PRESS DE HOMBROS ----------------
def press_frame(f, c):
    c._f=f; apply(IDLE); apply(OHS, only=FING)
    u=phase(f,[(0,0),(8,0),(30,1),(38,1),(70,0),(75,0)])
    mid=1-abs(2*u-1)  # máximo cuando la barra pasa por la cara
    rotw('Spine1',(1,0,0),-3); rotw('Spine2',(1,0,0),-2*u)
    rotw('Neck',(1,0,0),-10*mid-3*(1-u)); rotw('Head',(1,0,0),-10*mid)
    upd()
    for side,s in SX.items():
        sh=W(side+'Arm')
        bot=sh+Vector((0.04*s,-0.21,0.07)); top=sh+Vector((0.02*s,-0.04,0.52))
        p=bot.lerp(top,u); p.y-=0.09*mid   # la barra rodea la barbilla
        settarget(c,side,p)
        bpy.data.objects['P_'+side+'ForeArm'].location=(sh+Vector((0.30*s,-0.25,-0.35))).lerp(sh+Vector((0.55*s,0.0,0.05)),u)
# ---------------- DOMINADA ----------------
PU={}
def pull_frame(f, c):
    c._f=f; apply(IDLE); apply(OHS, only=FING)
    u=phase(f,[(0,0),(10,0),(35,1),(42,1),(80,0),(90,0)])
    sw=math.sin(2*math.pi*f/90)
    movew('Hips',(0,PU['dy']+0.05*u,PU['z0']+PU['lift']*u))
    rotw('Hips',(1,0,0),-PU['lean']*u-2)       # se inclina un poco hacia atrás al subir
    rotw('Spine1',(1,0,0),-4*u); rotw('Spine2',(1,0,0),-5*u)
    rotw('Neck',(1,0,0),-8*u); rotw('Head',(1,0,0),-10*u)
    for side,s in SX.items(): rotw(side+'Shoulder',(0,1,0), 12*s*(1-u))
    for side in SX: rotw(side+'Foot',(1,0,0),30)
    upd()
    hip=(W('LeftUpLeg')+W('RightUpLeg'))/2
    down=(hip-W('Spine2')).normalized(); back=Vector((0,1,0))
    for side,s in SX.items():
        # tobillos cruzados: el izquierdo descansa sobre el derecho
        a=hip+Vector((0,0.27+0.01*sw,-0.58))+ (Vector((-0.035,0.03,0.07)) if side=='Left' else Vector((0.035,0,0)))
        bpy.data.objects['T_'+side+'Leg'].location=a
        bpy.data.objects['P_'+side+'Leg'].location=hip+Vector((0.06*s,-0.9,-0.4))
        settarget(c,side,Vector((0.34*s,PU['ybar'],PU['zbar'])))
        bpy.data.objects['P_'+side+'ForeArm'].location=W(side+'Arm')+Vector((0.55*s,-0.1,-0.3))
# ---------------- REMO INCLINADO ----------------
RW={}
def row_frame(f, c):
    c._f=f; apply(IDLE); apply(OHS, only=FING); upd()
    if 'feet' not in RW: RW['feet']={s:W(s+'Foot') for s in SX}
    u=phase(f,[(0,0),(6,0),(24,1),(32,1),(60,0),(66,0)])
    movew('Hips',(0,0.13,-0.09)); rotw('Hips',(1,0,0),48)
    rotw('Spine1',(1,0,0),-4); rotw('Spine2',(1,0,0),-3*u)
    rotw('Neck',(1,0,0),-14); rotw('Head',(1,0,0),-8)
    upd()
    hips=W('Hips'); up=(W('Neck')-hips).normalized(); front=up.cross(Vector((1,0,0))).normalized()
    if front.z>0: front=-front
    for side,s in SX.items():
        bpy.data.objects['T_'+side+'Leg'].location=RW['feet'][side]
        bpy.data.objects['P_'+side+'Leg'].location=W(side+'Leg')+Vector((0.05*s,-0.6,0))
        sh=W(side+'Arm')
        bot=sh+Vector((0.0*s,-0.05,-0.50)); top=hips+up*0.17+front*0.25+Vector((0.21*s,0,0))
        settarget(c,side,bot.lerp(top,u))
        bpy.data.objects['P_'+side+'ForeArm'].location=sh+Vector((0.25*s,0.45,0.35))
# ---------------- TRÍCEPS ----------------
def tri_frame(f, c):
    c._f=f; apply(IDLE)
    for side in SX:
        PB[P+side+'Shoulder'].rotation_quaternion=OHS[P+side+'Shoulder'][1]
        for n,(l,q) in HINGE[side][3].items(): PB[n].location=l; PB[n].rotation_quaternion=q
    c._u=phase(f,[(0,0),(6,0),(36,1),(42,1),(66,0),(72,0)])
    rotw('Spine2',(1,0,0),-3); rotw('Head',(1,0,0),4*c._u)
def tri_override(f, final):
    u=TRI['u'](f); out=set()
    for side,s in SX.items():
        h,relA,handA,_=HINGE[side]
        uw=Vector((-0.12*s,-0.22,1)).normalized()
        ua=(MW3.inverted()@uw).normalized()
        back=(MW3.inverted()@Vector((0,1,0))); back=(back-ua*back.dot(ua)).normalized()
        Hd=ua.cross(back).normalized()
        y=Vector((0,1,0)); hp=(h-y*h.dot(y)).normalized(); z=y.cross(hp)
        R=Matrix((ua,Hd,ua.cross(Hd))).transposed()@Matrix((y,hp,z))
        n=P+side+'Arm'; A=final[n]; final[n]=Matrix.Translation(A.translation)@R.to_4x4()
        flex=math.radians(lerp(-6,120,u))     # relA ya trae ~15° de flexión: rango total ~9°→137°
        FA3=R@Quaternion(h,flex).to_matrix()@relA
        L=PB[n].bone.length
        el=A.translation+R.col[1]*L
        final[P+side+'ForeArm']=Matrix.Translation(el)@FA3.to_4x4()
        Lf=PB[P+side+'ForeArm'].bone.length
        final[P+side+'Hand']=Matrix.Translation(el+FA3.col[1]*Lf)@(FA3@handA).to_4x4()
        out|={n,P+side+'ForeArm',P+side+'Hand'}
    return out
TRI={}

def collisions(name, grips, fixed_bar=None, every=3):
    """Distancia mínima entre la barra y la malla (sin contar manos)."""
    mesh=bpy.data.objects['Cuerpo']; me=mesh.data
    names=[g.name for g in mesh.vertex_groups]
    dom=np.array([max(v.groups,key=lambda g:g.weight).group if len(v.groups) else -1 for v in me.vertices])
    handg=[i for i,n in enumerate(names) if 'Hand' in n]
    keep=~np.isin(dom,handg)
    setact(av,bpy.data.actions[name]); worst=(9,None,None)
    for f in range(0,len(grips),every):
        sc.frame_set(f+1); dg=bpy.context.evaluated_depsgraph_get()
        em=mesh.evaluated_get(dg); m2=em.to_mesh()
        co=np.empty(len(m2.vertices)*3); m2.vertices.foreach_get('co',co); co=co.reshape(-1,3)
        M=np.array(em.matrix_world); co=co@M[:3,:3].T+M[:3,3]
        em.to_mesh_clear()
        if fixed_bar: a=np.array(fixed_bar[0]); b=np.array(fixed_bar[1])
        else:
            gl=np.array(grips[f]['Left']); gr=np.array(grips[f]['Right']); d=(gl-gr)/np.linalg.norm(gl-gr)
            a=gl+d*0.6; b=gr-d*0.6
        ab=b-a; t=np.clip(((co-a)@ab)/(ab@ab),0,1); dist=np.linalg.norm(co-(a+np.outer(t,ab)),axis=1)
        dist=dist[keep]; i=int(np.argmin(dist))
        if dist[i]<worst[0]: worst=(float(dist[i]),f,names[dom[keep][i]] if dom[keep][i]>=0 else '?')
    av.animation_data.action=None
    print('COLISION',name,'dist min %.3f m en fotograma %d (%s) %s'%(worst[0],worst[1],worst[2],'OK' if worst[0]>BAR_R+0.004 else 'CHOCA'))
    return worst

if __name__=='__main__':
    which=sys.argv[1:] or ['press','pull','row','tri']
    bars={}
    try: bars=json.load(open('/opt/work/bars.json'))
    except: pass
    if 'press' in which:
        c=Clip('Press de hombros',75,press_frame,[('Left','Arm'),('Right','Arm')],grips=('Left','Right')); c.gt_hist={}
        g=build(c); collisions(c.name,g); bars[c.name]={'grips':g}
    if 'pull' in which:
        PU.update(dy=0.06,z0=0.22,lift=0.46,lean=8)
        apply(IDLE); upd(); sh=W('LeftArm'); PU['zbar']=sh.z+PU['z0']+0.50; PU['ybar']=sh.y+PU['dy']-0.13
        c=Clip('Dominada',90,pull_frame,[('Left','Arm'),('Right','Arm'),('Left','Leg'),('Right','Leg')],grips=('Left','Right')); c.gt_hist={}
        g=build(c); fb=((-0.7,PU['ybar'],PU['zbar']),(0.7,PU['ybar'],PU['zbar'])); collisions(c.name,g,fixed_bar=fb,every=2); bars[c.name]={'grips':g,'fixed':fb}
        print('PU',PU); setact(av,bpy.data.actions['Dominada']); sc.frame_set(39); upd(); print('CHIN top: Head z %.3f  barra z %.3f'%(W('Head').z,PU['zbar'])); av.animation_data.action=None
    if 'row' in which:
        clear_ik(); RW.clear(); apply(IDLE); upd(); RW['feet']={s_:W(s_+'Foot') for s_ in SX}
        c=Clip('Remo inclinado',66,row_frame,[('Left','Arm'),('Right','Arm'),('Left','Leg'),('Right','Leg')],grips=('Left','Right')); c.gt_hist={}
        g=build(c); collisions(c.name,g); bars[c.name]={'grips':g}
    if 'tri' in which:
        c=Clip('Triceps',72,tri_frame,[],override=tri_override); c.gt_hist={}
        TRI['u']=lambda f: phase(f,[(0,0),(6,0),(36,1),(42,1),(66,0),(72,0)])
        build(c)
    json.dump(bars,open('/opt/work/bars.json','w'))
    for o in [o for o in bpy.data.objects if o.type=='EMPTY']: bpy.data.objects.remove(o)
    for pb in PB: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
    bpy.ops.wm.save_as_mainfile(filepath="/opt/work/full.blend")
