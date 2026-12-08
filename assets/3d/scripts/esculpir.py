# Cuerpo más musculoso sin tocar el esqueleto: se mueve solo la malla en reposo (la piel sigue pesada a los mismos huesos).
# Cada músculo se infla con forma de vientre (más en el centro, nada en el borde) y la cintura se estrecha.
# La cabeza de casco se suaviza hasta una cabeza lisa de maniquí.
import sys, os, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import bpy
sys.path.insert(0,'/opt/work/scripts')
from mathutils import Vector, kdtree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from musculos import etiquetar, IDS
ESC=float(sys.argv[sys.argv.index('--esc')+1]) if '--esc' in sys.argv else 1.0
bpy.ops.wm.open_mainfile(filepath="/opt/work/final.blend")
av=bpy.data.objects['Avatar']; me=bpy.data.objects['Cuerpo']; md=me.data
av.animation_data.action=None
for pb in av.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.rotation_euler=(0,0,0); pb.scale=(1,1,1)
bpy.context.view_layer.update()
co,dom,mus,fib,sho=etiquetar(av,me)
n=len(co)
# grafo de vecindad (soldando vértices duplicados en costuras)
E=np.array([e.vertices[:] for e in md.edges])
kd=kdtree.KDTree(n)
for i,p in enumerate(co): kd.insert(p,i)
kd.balance()
extra=[]
for i,p in enumerate(co):
    for (_,j,d) in kd.find_range(p,1e-4):
        if j>i: extra.append((i,j))
print('costuras soldadas',len(extra))
if extra: E=np.vstack([E,np.array(extra)])
w=np.linalg.norm(co[E[:,0]]-co[E[:,1]],axis=1)+1e-6
G=coo_matrix((np.r_[w,w],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr()
A=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr()
deg=np.asarray(A.sum(1)).ravel()
def suavizar(f,it,fijos=None):
    f=f.copy()
    for _ in range(it):
        g=(A@f)/deg[:,None] if f.ndim==2 else (A@f)/deg
        if fijos is not None: g[fijos]=f[fijos]
        f=g
    return f
# grupos anatómicos (separados por lado): el borde entre grupos es un surco real
GR={'pecho_sup':'pecho','pecho_med':'pecho','pecho_inf':'pecho','delt_ant':'delt','delt_lat':'delt','delt_post':'delt',
    'trap_sup':'trap','trap_med':'espalda_m','romboides':'espalda_m','dorsal':'dorsal','biceps':'biceps','triceps':'triceps',
    'antebrazo':'antebrazo','abs_sup':'abs','abs_inf':'abs','oblicuos':'oblicuos','gluteos':'gluteos','cuadriceps':'cuad',
    'isquios':'isquios','aductores':'aductores','pantorrillas':'pantorrillas','':''}
# amplitud (m) y ancho del vientre (m)
AMP={'pecho':(.016,.06),'delt':(.019,.05),'trap':(.018,.05),'espalda_m':(.006,.03),
     'dorsal':(.018,.06),'biceps':(.014,.035),'triceps':(.014,.04),'antebrazo':(.007,.03),'abs':(.002,.03),'oblicuos':(-.004,.03),
     'gluteos':(.010,.05),'cuad':(.017,.06),'isquios':(.011,.05),'aductores':(.008,.04),'pantorrillas':(.012,.035),'':(0,1)}
grp=np.array([(GR[IDS[int(m)]]+('L' if co[i,0]>=0 else 'R')) if GR[IDS[int(m)]] else '' for i,m in enumerate(mus)])
borde=np.zeros(n,bool)
Ec=E
dif=grp[Ec[:,0]]!=grp[Ec[:,1]]
borde[Ec[dif,0]]=True; borde[Ec[dif,1]]=True
dist=dijkstra(G,directed=False,indices=np.where(borde)[0],min_only=True)
amp=np.array([AMP[g[:-1]][0] if g else 0 for g in grp]); anc=np.array([AMP[g[:-1]][1] if g else 1 for g in grp])
t=np.clip(dist/anc,0,1); vien=t*t*(3-2*t)
d=amp*(0.35+0.65*vien)*ESC          # el músculo entero crece algo; el vientre, más
# cuello más grueso (trapecio que sube)
cuello=np.array([x in ('Neck',) for x in dom]); d[cuello]=np.maximum(d[cuello],.007*ESC)
d=suavizar(d,4)
# quitar detalles del traje (bultos, ranuras): Taubin sobre el cuerpo, sin manos ni pies
SUAVE=int(sys.argv[sys.argv.index('--suave')+1]) if '--suave' in sys.argv else 0
libre=np.array([not any(k in x for k in ('Hand','Foot','Toe','Head')) for x in dom]).astype(float)
libre=suavizar(libre,3)
base=co.copy()
for _ in range(SUAVE):
    for lam in (0.5,-0.53):
        g=(A@base)/deg[:,None]; base+=lam*(g-base)*libre[:,None]
# zonas con bultos del traje: centro del pecho, centro de la espalda media, garganta
def caja(cx,cz,rx,rz,lado):
    q=np.exp(-((co[:,0]-cx)/rx)**2-((co[:,2]-cz)/rz)**2); return q*((co[:,1]*lado)>0)
zona=np.clip(caja(0,1.37,0.06,0.07,-1)+caja(0,1.43,0.06,0.06,1)+caja(0,1.29,0.09,0.08,1),0,1)*libre
# rodilleras y hombreras del traje: suavizado esférico alrededor de rodilla y hombro
def esfera(c,r): return np.exp(-np.sum((co-np.array(c))**2,1)/r**2)
for lado in ('Left','Right'):
    kn=av.matrix_world@av.data.bones['mixamorig:'+lado+'Leg'].head_local
    sh=av.matrix_world@av.data.bones['mixamorig:'+lado+'Arm'].head_local
    zona=np.maximum(zona, 0.9*esfera(tuple(kn),0.075)*(co[:,1]<kn.y+0.02))
    zona=np.maximum(zona, 0.6*esfera(tuple(sh),0.07))
for _ in range(int(os.environ.get('ITZ','30'))):
    g=(A@base)/deg[:,None]; base+=0.5*(g-base)*zona[:,None]
co_orig=co; co=base
# normales de vértice
nrm=np.array([tuple((me.matrix_world.to_3x3()@v.normal).normalized()) for v in md.vertices])
nrm=suavizar(nrm,2); nrm/=np.linalg.norm(nrm,axis=1)[:,None]
nuevo=co+nrm*d[:,None]
# dorsales: abre la «V» hacia afuera
dors=np.array([GR[IDS[int(m)]]=='dorsal' for m in mus]).astype(float)
dors=suavizar(dors,6)
z=co[:,2]; flare=dors*np.clip((z-1.12)/0.25,0,1)*.014*ESC
nuevo[:,0]+=np.sign(co[:,0])*flare
# cintura: estrecha el torso entre 0.98 y 1.24 m hacia su eje
torso=np.array([x in ('Hips','Spine','Spine1') for x in dom]).astype(float)
torso=suavizar(torso,4)
cz=np.exp(-((z-1.10)/0.075)**2)*torso*0.075*ESC
nuevo[:,0]-=co[:,0]*cz
# cabeza: el casco se cambia por una cabeza lisa de maniquí (huevo), sin tocar el hueso Head
import bmesh
bm=bmesh.new(); bm.from_mesh(md); bm.verts.ensure_lookup_table()
isla=np.full(n,-1); k=0
for s0 in range(n):
    if isla[s0]>=0: continue
    st=[s0]; isla[s0]=k
    while st:
        v=bm.verts[st.pop()]
        for e in v.link_edges:
            o=e.other_vert(v).index
            if isla[o]<0: isla[o]=k; st.append(o)
    k+=1
tam=np.bincount(isla); principal=int(tam.argmax())
C=np.array([0,-0.012,1.748]); R=np.array([0.082,0.098,0.113])
def huevo(p):
    q=p-C; z=q[:,2]
    esc=np.ones_like(q)
    abajo=np.clip(-z/R[2],0,1)
    esc[:,0]=1-0.22*abajo**1.5                          # mandíbula más angosta
    esc[:,1]=1-0.10*abajo**1.5
    r=R*esc
    dn=q/np.linalg.norm(q/r,axis=1)[:,None]
    dn[:,1]-= 0.012*np.clip(-q[:,1]/np.linalg.norm(q,axis=1),0,1)*abajo   # barbilla apenas marcada
    return C+dn
# pliegues finos que deja el inflado: Taubin final sobre el cuerpo
for _ in range(int(os.environ.get('POST','10'))):
    for lam in (0.5,-0.53):
        g=(A@nuevo)/deg[:,None]; nuevo+=lam*(g-nuevo)*libre[:,None]
# cuello: lo que sobresale del cuello (pieza del traje) se recoge a una elipse de cuello
zc=co[:,2]; wz=np.clip((zc-1.545)/0.08,0,1); wz=wz*wz*(3-2*wz)
qx=nuevo[:,0]; qy=nuevo[:,1]-(-0.012)
rx=0.074+0.03*(1-wz); ry=0.086+0.03*(1-wz)
rr=np.sqrt((qx/rx)**2+(qy/ry)**2)
sel=(isla==principal)&(zc>1.545)&(np.abs(co[:,0])<0.10)&(rr>1)
f=np.where(sel, 1-(1-1/np.maximum(rr,1))*wz, 1.0)
nuevo[:,0]=qx*f; nuevo[:,1]=qy*f-0.012
print('cuello recogido', int(sel.sum()))
bordecuello=np.array([bm.verts[i].is_boundary and co[i,2]>1.6 for i in range(n)])
dcu=dijkstra(G,directed=False,indices=np.where(bordecuello)[0],min_only=True)
wc=np.clip(1-dcu/0.14,0,1)*(isla==principal); wc=wc**1.5; wc[bordecuello]=0
for _ in range(80):
    for lam in (0.5,-0.53):
        g=(A@nuevo)/deg[:,None]; nuevo+=lam*(g-nuevo)*wc[:,None]
inv=me.matrix_world.inverted()
for i,v in enumerate(bm.verts): v.co=inv@Vector(nuevo[i])
borrar=[bm.verts[i] for i in range(n) if isla[i]!=principal]
print('piezas de casco quitadas', len(borrar))
# volver a espacio local
inv=me.matrix_world.inverted()
bmesh.ops.delete(bm, geom=borrar, context='VERTS')
# cabeza nueva por revolución: cuello que tapa el borde del cuerpo + huevo liso; pesada a Neck/Head
C=np.array([0,-0.010,1.800]); R=np.array([0.083,0.103,0.112])
def seccion(z):
    u=(z-C[2])/R[2]; k=np.sqrt(max(0.0,1-u*u)); dd=max(0.0,-u)
    ex=R[0]*k*(1-0.30*dd**1.4); ey=R[1]*k*(1-0.10*dd**1.4)
    tn=np.clip((z-1.665)/0.08,0,1); tn=tn*tn*(3-2*tn)
    nx=0.077-0.015*tn; ny=0.091-0.019*tn
    if z<1.665: f=np.clip((1.665-z)/0.04,0,1); nx-=0.008*f; ny-=0.008*f
    if z>1.79: f=np.clip((z-1.79)/0.05,0,1); nx*=1-f; ny*=1-f
    sm=lambda a,b: np.log(np.exp(70*a)+np.exp(70*b))/70
    eyb=R[1]*1.1*k*(1-0.25*dd**1.2)
    return sm(ex,nx), sm(ey,ny), sm(eyb,ny)
dl=bm.verts.layers.deform.verify()
gi={g.name:g.index for g in me.vertex_groups}
# anillo del borde del cuello del cuerpo (ya movido): la cabeza se cose a él
bm.verts.ensure_lookup_table()
anillo=[v for v in bm.verts if v.is_boundary and (me.matrix_world@v.co).z>1.6]
cw=np.array([tuple(me.matrix_world@v.co) for v in anillo]); cen=cw.mean(0)
orden=np.argsort(np.arctan2(cw[:,1]-cen[1],cw[:,0]-cen[0]))
anillo=[anillo[i] for i in orden]; cw=cw[orden]; NA=len(anillo)
angs=np.arctan2(cw[:,1]-cen[1],cw[:,0]-cen[0])
NZ=48; zb=cw[:,2]; z1=C[2]+R[2]
anillos=[anillo]
for i in range(1,NZ):
    t=i/(NZ-1); fila=[]
    for j in range(NA):
        zz=zb[j]+(z1-zb[j])*np.sin(t*np.pi/2)**0.85
        ex,ey,eyb=seccion(zz)
        sn=np.sin(angs[j]); lat=Vector((ex*np.cos(angs[j]), C[1]+(ey if sn<0 else eyb)*sn, zz))
        w=min(1.0,t*NZ/5.0); w=w*w*(3-2*w)                 # 5 filas para pasar del borde al perfil
        pw=Vector(cw[j])*(1-w)+lat*w
        pw.z=zz
        v=bm.verts.new(inv@pw)
        wh=float(np.clip((zz-1.70)/0.06,0,1)); wh=wh*wh*(3-2*wh)
        v[dl][gi['mixamorig:Head']]=wh
        if wh<1: v[dl][gi['mixamorig:Neck']]=1-wh
        fila.append(v)
    anillos.append(fila)
tapa=bm.verts.new(inv@Vector((0,C[1],z1+0.0005))); tapa[dl][gi['mixamorig:Head']]=1
caras=[]
for i in range(NZ-1):
    for j in range(NA):
        a1,a2=anillos[i][j],anillos[i][(j+1)%NA]; b1,b2=anillos[i+1][j],anillos[i+1][(j+1)%NA]
        caras.append(bm.faces.new((a1,a2,b2,b1)))
for j in range(NA): caras.append(bm.faces.new((anillos[-1][j],anillos[-1][(j+1)%NA],tapa)))
bm.normal_update()
# normales hacia afuera
if caras[NA*20].normal.dot(Vector((caras[NA*20].calc_center_median()-inv@Vector(C)))) < 0:
    for f in caras: f.normal_flip()
uv=bm.loops.layers.uv.active
# UV de la cabeza marcadas con u en [3,4] (hornear.py las acomoda en su franja del atlas)
pos={}
for i,fila in enumerate(anillos):
    for j,v in enumerate(fila): pos[v]=(j,i)
for f in caras:
    f.smooth=True; f.material_index=0
    js=[pos[l.vert][0] for l in f.loops if l.vert in pos]
    for l in f.loops:
        if l.vert in pos:
            j,i=pos[l.vert]
            if j==0 and max(js)==NA-1: j=NA
            l[uv].uv=(3+j/NA, i/NZ)
        else:
            l[uv].uv=(3+(min(js)+0.5)/NA, 1.0)

bm.to_mesh(md); md.update()
print('desplazamiento máx cm', round(float(np.abs(d).max())*100,2))
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/fuerte.blend")
