# simulador: tejido blando en una rejilla de cubos (volumen casi constante) con huesos rígidos dentro. Proyectivo (PD) con ARAP por cubo + volumen
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
from scipy import ndimage
def gwn(q,X,F):
    a,b,c=X[F[:,0]]-q,X[F[:,1]]-q,X[F[:,2]]-q; la,lb,lc=[np.linalg.norm(x,axis=1) for x in (a,b,c)]
    n=(a*np.cross(b,c)).sum(1); d=la*lb*lc+(a*b).sum(1)*lc+(b*c).sum(1)*la+(c*a).sum(1)*lb; return 2*np.arctan2(n,d).sum()/(4*np.pi)
class Rejilla:
    def __init__(s,mallas,lo,hi,h):   # mallas: [(X,F)…] en la postura de partida
        s.h=h; s.lo=np.array(lo,float); s.n=np.ceil((np.array(hi)-lo)/h).astype(int); sur=[]
        for X,F in mallas:
            T=X[F]; sur+=[X[np.unique(F)],T.mean(1)]+[(T[:,i]+T[:,(i+1)%3])/2 for i in range(3)]
        sur=np.concatenate(sur); i=np.floor((sur-s.lo)/h).astype(int); ok=((i>=0)&(i<s.n)).all(1); oc=np.zeros(s.n,bool); oc[tuple(i[ok].T)]=True; s.sup=oc.copy()
        lab,k=ndimage.label(~oc)
        for j in range(1,k+1):
            L=np.argwhere(lab==j); c=s.lo+(L[len(L)//2]+.5)*h
            dt=ndimage.distance_transform_edt(lab==j); c=s.lo+(np.array(np.unravel_index(dt.argmax(),dt.shape))+.5)*h
            if sum(gwn(c,X,F) for X,F in mallas)>.5: oc|=lab==j
        s.oc=oc; C=np.argwhere(oc); of=np.array([[x,y,z] for x in (0,1) for y in (0,1) for z in (0,1)]); s.of=of; nn=s.n+1; idx=lambda I:(I[...,0]*nn[1]+I[...,1])*nn[2]+I[...,2]
        E=idx(C[:,None]+of); u,inv=np.unique(E,return_inverse=True); s.E=inv.reshape(E.shape); s.mapa=np.full(nn.prod(),-1); s.mapa[u]=np.arange(len(u)); s.idx=idx; s.C=C
        s.X0=s.lo+np.stack(np.unravel_index(u,nn),1)*h; s.pc=(of-.5)*h
    def profundidad(s):   # distancia de cada nodo a la superficie (m), positiva dentro
        v=ndimage.distance_transform_edt(s.oc&~s.sup)*s.h; nn=s.n+1; p=np.zeros(nn); w=np.zeros(nn)
        for o in s.of: sl_=tuple(slice(o[i],o[i]+s.n[i]) for i in range(3)); p[sl_]+=v; w[sl_]+=1
        g=(p/np.maximum(w,1)).ravel(); return g[np.flatnonzero(s.mapa>=0)]
    def preparar(s,fijos,wv=2.,wa=1.,rig=None):
        n=len(s.X0); m=len(s.E); s.w=(np.ones(m) if rig is None else rig); L=np.eye(8)-1/8; I=np.repeat(s.E,8,1).ravel(); J=np.tile(s.E,(1,8)).ravel(); A=sp.csc_matrix(((s.w[:,None,None]*(wa+wv)*L).ravel(),(I,J)),shape=(n,n))
        s.wa,s.wv=wa,wv; s.f=fijos; s.l=~fijos; s.All=A[s.l][:,s.l].tocsc(); s.Alf=A[s.l][:,s.f]; s.lu=sl.splu(s.All); s.x=s.X0.copy()
    def paso(s,xf,it=30,relaja=1.):
        x=s.x; x[s.f]=xf; h=s.h; n=len(x)
        for _ in range(it):
            P=x[s.E]; P=P-P.mean(1,keepdims=True); F=np.einsum('eki,kj->eij',P,s.pc)/(2*h*h)
            U,S,V=np.linalg.svd(F); d=np.linalg.det(U)*np.linalg.det(V); U[:,:,2]*=np.sign(d)[:,None]; S[:,2]*=np.sign(d); R=U@V
            D=np.clip(S,.15,None)                           # volumen: el S' más cercano con producto 1
            for _j in range(4): pr=D.prod(1); g=pr[:,None]/D; D=np.clip(D-((pr-1)/(g*g).sum(1))[:,None]*g,.15,None)
            T=(s.wa*R+s.wv*np.einsum('eij,ej,ejk->eik',U,D,V))*s.w[:,None,None]; T=np.einsum('eij,kj->eki',T,s.pc)
            b=np.zeros((n,3)); [np.add.at(b,s.E[:,k],T[:,k]) for k in range(8)]
            y=s.lu.solve(b[s.l]-s.Alf@x[s.f]); x[s.l]=x[s.l]+relaja*(y-x[s.l])
        s.x=x; return x
    def llevar(s,Q,campo):   # interpola un campo de nodos (n,3) en puntos Q (postura de partida); fuera de la rejilla, el cubo más cercano
        g=(Q-s.lo)/s.h; i=np.floor(g).astype(int); i=np.clip(i,0,s.n-1); mal=~s.oc[tuple(i.T)]
        if mal.any(): t=cKDTree(s.C+.5); i[mal]=s.C[t.query(g[mal])[1]]
        f=np.clip(g-i,-.5,1.5); r=np.zeros((len(Q),campo.shape[1]))
        for o in s.of: w=np.prod(np.where(o,f,1-f),1); r+=w[:,None]*campo[s.mapa[s.idx(i+o)]]
        return r
