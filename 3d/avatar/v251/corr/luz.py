# luz.py <h|m> : sombra propia por vértice (oclusión del entorno cercano + surcos) → corr/<av>_luz.npz  [ao, cavidad fina, cavidad media]
import bpy,sys,numpy as np; sys.path.insert(0,'corr')
exec(open('corr/hombro.py').read()); from mathutils.bvhtree import BVHTree; from mathutils import Vector
from scipy.spatial import cKDTree
f=sys.argv[1]; H_=Hombro(f); av=H_.av; J=H_.J; r={}
# postura para calcularla: piernas algo abiertas y brazos a 45° (como casi siempre se ven)
def pose(o):
    G={}
    for l,s in (('Left',1),('Right',-1)):
        d=J[l+'Leg']-J[l+'UpLeg']; B=en(J[l+'UpLeg'],swing(d/np.linalg.norm(d),np.array([s*.32,-1,0])/np.hypot(.32,1)))
        for h in hijos(o,l+'UpLeg')|{l+'UpLegSinGiro'}: G[h]=B
        d=J[l+'ForeArm']-J[l+'Arm']; B=en(J[l+'Arm'],swing(d/np.linalg.norm(d),np.array([s,-.7,0])/np.hypot(1,.7)))
        for h in hijos(o,l+'Arm')|{l+'ArmSinGiro'}: G[h]=B
    return piel(o,G)
o=av.mallas[0]; X=pose(o); F=o.F; so=np.unique(np.round(o.P,5),axis=0,return_inverse=True)[1].ravel(); n=so.max()+1
def normales(X):
    c=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]); N=np.zeros((n,3)); [np.add.at(N,so[F[:,k]],c) for k in range(3)]; return (N/(np.linalg.norm(N,axis=1)[:,None]+1e-12))
N=normales(X); P=np.zeros((n,3)); P[so]=X; bv=BVHTree.FromPolygons([Vector(p) for p in X],F.tolist())
rng=np.random.default_rng(1); K=72; u=(np.arange(K)+.5)/K; fi=np.pi*(1+5**.5)*np.arange(K); z=np.sqrt(1-u); ra=np.sqrt(u); D=np.c_[ra*np.cos(fi),ra*np.sin(fi),z]   # coseno
ao=np.zeros(n); R=.16
for i in range(n):
    N_=N[i]; a=np.array([1.,0,0]) if abs(N_[0])<.7 else np.array([0,1.,0]); t=np.cross(N_,a); t/=np.linalg.norm(t); b=np.cross(N_,t); W=D[:,:1]*t+D[:,1:2]*b+D[:,2:]*N_; p=Vector(P[i]+N_*.0015); s=0
    for w in W:
        h=bv.ray_cast(p,Vector(w),R)
        if h[0] is not None: s+=(1-h[3]/R)**.7
    ao[i]=1-s/K
A=None
def cav(rad):   # >0 = hundido respecto de lo que lo rodea, <0 = sobresale (sin unidades: altura / radio)
    t=cKDTree(P); q=t.query_ball_point(P,rad); return np.array([((P[j]-P[i])@N[i]).mean()/rad if len(j)>3 else 0 for i,j in enumerate(q)])
c1,c2=cav(.014),cav(.034)
sm=lambda v,k:(lambda t:v[t[1]].mean(1))(cKDTree(P).query(P,k=k)); ao=sm(ao,7); c1=sm(c1,5); c2=sm(c2,7)
r['c0']=np.stack([ao,c1,c2],1)[so].astype(np.float32); print(f,'ao',np.percentile(ao,[1,10,50,90]).round(2),'c1',np.percentile(c1,[2,25,50,75,98]).round(3),'c2',np.percentile(c2,[2,25,50,75,98]).round(3))
np.savez(f'corr/{f}_luz.npz',**r)
