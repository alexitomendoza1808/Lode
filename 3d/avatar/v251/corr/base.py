import json,numpy as np
def m4(e): return np.array(e,float).reshape(4,4).T
class Av:
    def __init__(s,f):
        j=json.load(open(f)); s.M=j['M']; s.mallas=[]
        for m in j['mallas']:
            o=type('o',(),{})(); o.nombre=m['nombre']; o.P=np.array(m['P']).reshape(-1,3); o.N=np.array(m['N']).reshape(-1,3); o.I=np.array(m['I']).reshape(-1,4).astype(int); o.W=np.array(m['W']).reshape(-1,4); o.K=np.array(m['K']); o.F=np.array(m['idx']).reshape(-1,3)
            o.at={k:np.array(v['d']).reshape(-1,v['t']) for k,v in m['at'].items()}; o.mw,o.b,o.bi=m4(m['mw']),m4(m['bind']),m4(m['bindInv']); o.inv=[m4(x) for x in m['inv']]; o.h=[x.replace('mixamorig:','').replace('mixamorig','') for x in m['huesos']]; o.padre=[x.replace('mixamorig:','').replace('mixamorig','') for x in m['padre']]; s.mallas.append(o)
def quat(R):  # matrices (…,3,3) de rotación → cuaternión (…,4) xyzw
    from scipy.spatial.transform import Rotation as Ro
    s=R.shape[:-2]; return Ro.from_matrix(R.reshape(-1,3,3)).as_quat().reshape(*s,4)
def rodr(eje,a):
    eje=np.array(eje,float); eje/=np.linalg.norm(eje); K=np.array([[0,-eje[2],eje[1]],[eje[2],0,-eje[0]],[-eje[1],eje[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def swing(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); s=np.linalg.norm(c); d=a@b
    if s<1e-9: return np.eye(3)
    return rodr(c/s,np.arctan2(s,d))
def T4(R,p): M=np.eye(4); M[:3,:3]=R; M[:3,3]=p; return M
def en(p,M): return T4(M,np.zeros(3)) if p is None else T4(np.eye(3),p)@T4(M,np.zeros(3))@T4(np.eye(3),-p)   # giro M alrededor de p
def piel(o,G,mz=.75,lineal=False):
    """o: malla; G[h] = transformación del mundo (4x4) que lleva cada hueso de su reposo a la pose. Devuelve posiciones de mundo (y la parte lineal local→mundo)"""
    n=len(o.P); base=o.mw@o.bi; mats=[]
    for h,inv in zip(o.h,o.inv):
        B0=base@np.linalg.inv(inv)              # hueso en reposo (mundo de la malla)
        mats.append(np.linalg.inv(base)@G.get(h,np.eye(4))@B0@inv)   # = bone.matrixWorld·inv en el marco de bindMatrix
    mats=np.array(mats); Pb=np.c_[o.P,np.ones(n)]@o.b.T
    A=np.einsum('nk,nkij->nij',o.W,mats[o.I]); lbs=np.einsum('nij,nj->ni',A,Pb)[:,:3]; Ml=A[:,:3,:3]
    s=np.linalg.norm(mats[:,:3,0],axis=1); R=mats[:,:3,:3]/s[:,None,None]; q=quat(R); t=mats[:,:3,3]
    Q=q[o.I]; ref=Q[np.arange(n),o.W.argmax(1)]; Q=Q*np.where(np.einsum('nkj,nj->nk',Q,ref)<0,-1,1)[...,None]
    tt=t[o.I]; v,w=Q[...,:3],Q[...,3:]; D=.5*np.concatenate([w*tt+np.cross(tt,v),-(tt*v).sum(-1,keepdims=True)],-1)
    r=np.einsum('nk,nkj->nj',o.W,Q); d=np.einsum('nk,nkj->nj',o.W,D); l=np.linalg.norm(r,axis=1)[:,None]; r/=l; d/=l; e=(o.W*s[o.I]).sum(1)[:,None]
    rot=lambda r,x: x+2*np.cross(r[:,:3],np.cross(r[:,:3],x)+r[:,3:]*x)
    tr=2*(r[:,3:]*d[:,:3]-d[:,3:]*r[:,:3]+np.cross(r[:,:3],d[:,:3])); dq=rot(r,Pb[:,:3]*e)+tr; k=(mz*o.K)[:,None]
    X=lbs*(1-k)+dq*k; X=np.c_[X,np.ones(n)]@(o.mw@o.bi).T
    if not lineal: return X[:,:3]
    from scipy.spatial.transform import Rotation as Ro
    L=Ml*(1-k)[...,None]+Ro.from_quat(r).as_matrix()*(e*k)[...,None]; return X[:,:3],(o.mw@o.bi)[:3,:3]@L@o.b[:3,:3]
def hijos(o,h):
    s={h}; c=True
    while c:
        c=False
        for x,p in zip(o.h,o.padre):
            if p in s and x not in s: s.add(x); c=True
    return s
