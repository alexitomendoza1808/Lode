# ropa.py <pintado.npz> <...d.npz> [vista.png] : bordes de la ropa como curvas limpias (cintura, bajos y contorno del top), tela lisa con grosor y distancia al borde para el dobladillo
import sys,numpy as np,cv2,scipy.sparse as sp; from scipy.sparse.csgraph import dijkstra; from orto import *
D=dict(np.load(sys.argv[1])); Q=np.load(sys.argv[2]); v0=D['v0'].astype(float); v=D['v'].astype(float); f=D['f'].astype(int); n=len(v); S=Q['telaS'].astype(float); br=D['b_']
E=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0)
def pesos(v,f): # vecinos con peso por cotangentes: alisa sin mover los puntos a lo largo de la superficie (no deja ondas)
    r=[];c=[];w=[]
    for i,j,k in ((0,1,2),(1,2,0),(2,0,1)):
        a,b=v[f[:,i]]-v[f[:,k]],v[f[:,j]]-v[f[:,k]]; q=np.clip((a*b).sum(1)/(np.linalg.norm(np.cross(a,b),axis=1)+1e-12),.02,8); r+=[f[:,i],f[:,j]]; c+=[f[:,j],f[:,i]]; w+=[q,q]
    W=sp.coo_matrix((np.concatenate(w),(np.concatenate(r),np.concatenate(c))),shape=(len(v),len(v))).tocsr(); return sp.diags(1/np.asarray(W.sum(1)).ravel())@W
W=pesos(v0,f)
def difunde(x,k):
    for _ in range(k): x=W@x
    return x
def borde(S): # puntos donde el campo cruza 0,5
    a,b=S[E[:,0]],S[E[:,1]]; k=(a-.5)*(b-.5)<0; t=((.5-a)/(b-a+1e-12))[k][:,None]; return v0[E[k,0]]*(1-t)+v0[E[k,1]]*t
from scipy.spatial import cKDTree; tk=cKDTree(v0); _,esp=tk.query(v0*[-1,1,1],workers=-1); S=(S+S[esp])/2 # los dos lados, iguales
ax=np.abs(v0[:,0]); dl=v0[:,2]>-.075; TOP=(S[(v0[:,1]>.36)&(v0[:,1]<.42)&(br<.1)]>.5).mean()>.5; tir=TOP&(ax>.086)&(ax<.121)&(v0[:,1]<.70)&(v0[:,1]>np.where(dl,.55,.63)); fue=((ax<.078)|(ax>.130))&(v0[:,1]>.60)&dl # los tirantes pasan enteros por encima del hombro
for _ in range(4): S=(S>.5).astype(float); S[tir]=1; S[fue]=0; S=difunde(S,60)
S=(S>.5).astype(float); S[tir]=1; S=difunde(S,30); P=borde(S)
def curva(ang,y,o): # y(ángulo) con pocas ondas, sin puntos sueltos
    A=np.stack([np.cos(i*ang) for i in range(o+1)]+[np.sin(i*ang) for i in range(1,o+1)],1); w=np.ones(len(y))
    for _ in range(12): c=np.linalg.lstsq(A*w[:,None],y*w,rcond=None)[0]; r=np.abs(y-A@c); w=1/np.maximum(r,.004)**.5
    print('  curva: desvío medio',np.abs(r).mean().round(4),'máx',np.abs(r).max().round(3)); return lambda a:np.stack([np.cos(i*a) for i in range(o+1)]+[np.sin(i*a) for i in range(1,o+1)],1)@c
ax=np.abs(v0[:,0]); sim=lambda p:np.abs(p[:,0])
an=lambda x,z,cx,cz:np.arctan2(x-cx,z-cz)
q=P[(P[:,1]>.06)&(P[:,1]<.26)]; cin=curva(np.r_[an(q[:,0],q[:,2],0,0),an(-q[:,0],q[:,2],0,0)],np.r_[q[:,1],q[:,1]],4 if TOP else 2)
q=P[P[:,1]<.0]; LX=.115; baj=curva(an(sim(q),q[:,2],LX,0),q[:,1],7)
arriba=cin(an(v0[:,0],v0[:,2],0,0))-v0[:,1]; abajo=v0[:,1]-baj(an(ax,v0[:,2],LX,0)); short=np.minimum(arriba,abajo)
le=np.linalg.norm(v0[E[:,0]]-v0[E[:,1]],axis=1); sd=np.where(v0[:,1]<.255,short,-1.)
tipo=np.where((v0[:,1]<.255)&(arriba<abajo),1,2) # 1 = cinturilla, 2 = dobladillo
q=P[P[:,1]>.26]
if TOP: # top: el bajo es una curva; escote, tirantes y sisas salen del campo alisado
    lo=q[(q[:,1]<.36)]; hem=curva(np.r_[an(lo[:,0],lo[:,2],0,0),an(-lo[:,0],lo[:,2],0,0)],np.r_[lo[:,1],lo[:,1]],3); y_=v0[:,1]-hem(an(v0[:,0],v0[:,2],0,0))
    k=((S[E[:,0]]>.5)!=(S[E[:,1]]>.5))&(v0[E[:,0],1]>.34); a,b=E[k].T; ta=np.abs(S[a]-.5)/(np.abs(S[a]-.5)+np.abs(S[b]-.5)+1e-9); le_=le[k]
    g=np.full(n,9.); np.minimum.at(g,a,ta*le_); np.minimum.at(g,b,(1-ta)*le_); i=np.where(g<9)[0]; A=sp.coo_matrix((np.r_[le,g[i]+1e-7],(np.r_[E[:,0],np.full(len(i),n)],np.r_[E[:,1],i])),shape=(n+1,n+1)).tocsr(); d=dijkstra(A,directed=False,indices=n,limit=.08)[:n]; d[~np.isfinite(d)]=.08
    d=difunde(d*np.where(S>.5,1,-1)*.93,4)
    ES=.63; F_=((ax/.088)**2.3+(np.clip(ES-v0[:,1],0,1)/(ES-.478))**2.3)**(1/2.3); esc=(F_-1)*.11; fr=(v0[:,2]>-.06)&(ax<.105)&(v0[:,1]>.40); q_=np.clip((.615-v0[:,1])/.03,0,1) # escote redondo
    d=np.where(fr,np.minimum(np.where(ax<.094,9.,d),esc)*q_+d*(1-q_),d)
    top=np.minimum(np.where(v0[:,1]>.345,d,9.),y_); sd=np.where(v0[:,1]>=.255,top,sd); tipo=np.where((v0[:,1]>=.255)&(y_<np.where(v0[:,1]>.345,d,9.)),1,np.where(v0[:,1]>=.255,2,tipo))
sd=np.where(br>.35,-1.,sd); sd=np.clip(sd,-.08,.08)
D['telaS']=np.clip(.5+sd/.04,0,1).astype(np.float32); D['bordeT']=sd.astype(np.float32); D['tipoT']=tipo.astype(np.uint8); D['tela']=(sd>0).astype(np.float32)
# tela: más lisa que la piel, con un poco de grosor y el bajo ligeramente enrollado
nor=np.zeros_like(v); a_=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(nor,f[:,k],a_) for k in range(3)]; nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-12
w=np.where(v0[:,1]<.255,np.clip((sd+np.where(tipo==2,.055,.03))/.02,0,1)*(br<.1),np.clip(sd/.03,0,1)*.55); w=difunde(w,6)[:,None]; v=v*(1-w)+difunde(v,60)*w
g=np.clip(sd/.003,0,1); g=g*g*(3-2*g); roll=np.exp(-((sd-.006)/.005)**2)*(sd>0)
v=v+nor*(.0030*g+.0012*roll)[:,None]; D['v']=v.astype(np.float32); z_=np.clip((np.abs(sd)-.006)/.016,0,1); D['rel']=(D['rel']*np.where(sd<=-.0799,1,z_*z_*(3-2*z_))).astype(np.float32); np.savez(sys.argv[1],**D); print('tela',(sd>0).mean().round(3))
if len(sys.argv)>3:
    F=[]
    for az in (0,40,90,180): ok,N,vi,_=vista(v,f,az); te=np.clip(D['telaS'][vi]*5-2,0,1); F.append((luz(N,ok)*(1-.55*te))[:,40:-40])
    cv2.imwrite(sys.argv[3],np.clip(np.hstack(F)*255,0,255).astype('uint8'))
