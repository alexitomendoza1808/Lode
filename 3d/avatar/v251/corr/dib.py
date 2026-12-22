import numpy as np
from PIL import Image,ImageDraw
def normales(X,F,sold):   # normales suaves soldando vértices de costura (sold: índice de grupo)
    n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]); N=np.zeros((sold.max()+1,3)); [np.add.at(N,sold[F[:,k]],n) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; return N[sold]
def soldar(P): return np.unique(np.round(P,5),axis=0,return_inverse=True)[1].ravel()
_B={}
def bar(k):
    if k not in _B: _B[k]=np.array([[(i+1/3)/k,(j+1/3)/k,1-(i+j+2/3)/k] for i in range(k) for j in range(k-i)])
    return _B[k]
def dibujar(partes,centro,az,el,esc,W=330,H=360):   # partes: [(X,F,N,color)], esc: metros a lo alto
    A,E=np.radians(az),np.radians(el); d=np.array([np.cos(E)*np.sin(A),np.sin(E),np.cos(E)*np.cos(A)]); r=np.cross([0,1,0],d); r/=np.linalg.norm(r); u=np.cross(d,r); R=np.array([r,u,d]); s=H/esc
    zb=np.full(W*H,-9.); im=np.zeros((W*H,3))+[.10,.11,.13]; L1=np.array([-.45,.75,.5]); L1/=np.linalg.norm(L1); L2=np.array([.9,.1,.3]); L2/=np.linalg.norm(L2)
    for X,F,N,c in partes:
        Q=(X-centro)@R.T; n=N@R.T; T=Q[F]; P2=T[:,:,:2]*s; a_=P2[:,1]-P2[:,0]; b_=P2[:,2]-P2[:,0]; ar=abs(a_[:,0]*b_[:,1]-a_[:,1]*b_[:,0])/2; ok=(abs(P2.mean(1))<[W*.6,H*.6]).all(1); k=np.clip(np.ceil(np.sqrt(ar*2))+2,3,40).astype(int)
        for kk in np.unique(k[ok]):
            i=np.flatnonzero(ok&(k==kk)); b=bar(kk); q=np.einsum('bk,tkj->tbj',b,T[i]).reshape(-1,3); m=np.einsum('bk,tkj->tbj',b,n[F[i]]).reshape(-1,3)
            px=np.floor(q[:,0]*s+W/2).astype(int); py=np.floor(H/2-q[:,1]*s).astype(int); g=(px>=0)&(px<W)&(py>=0)&(py<H); p=py[g]*W+px[g]; z=q[g,2]; m=m[g]
            o=np.argsort(z); p,z,m=p[o],z[o],m[o]; g=z>zb[p]; p,z,m=p[g],z[g],m[g]; m=m/(np.linalg.norm(m,axis=1)[:,None]+1e-9); sh=.16+.75*np.clip(m@L1,0,1)+.22*np.clip(m@L2,0,1); zb[p]=z; im[p]=np.clip(sh,0,1)[:,None]*c
    return Image.fromarray((np.clip(im,0,1)**.8*255).astype(np.uint8).reshape(H,W,3))
def hoja(filas,out,cols):
    w,h=filas[0][0].size; o=Image.new('RGB',(w*cols,h*((len(filas)+cols-1)//cols))); d=ImageDraw.Draw(o)
    for i,(im,t) in enumerate(filas): o.paste(im,((i%cols)*w,(i//cols)*h)); d.text(((i%cols)*w+5,(i//cols)*h+4),t,fill=(255,255,90))
    o.save(out,quality=88)
