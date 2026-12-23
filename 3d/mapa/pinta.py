# pinta.py <cuerpo.npz> <zonas_x> <salida.npz> <vista.png> : reparte los 21 músculos sobre la malla; los límites caen en los surcos
import sys,importlib,json,numpy as np,cv2,trimesh,scipy.sparse as sp; from scipy.sparse.csgraph import dijkstra; from scipy import ndimage as nd; from orto import *
D=dict(np.load(sys.argv[1])); v=D['v'].astype(float); f=D['f'].astype(int); M=importlib.import_module(sys.argv[2])
N='pecho_sup pecho_med pecho_inf delt_ant delt_lat delt_post trap_sup trap_med dorsal romboides biceps triceps antebrazo abs_sup abs_inf oblicuos gluteos cuadriceps isquios aductores pantorrillas'.split()
V={k:vista(v,f,a) for k,a in (('f',0),('e',180),('l',90))}; Vd=vista(v,f,-90); n=len(v)
nor=trimesh.Trimesh(v,f,process=False).vertex_normals
E=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0); le=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1); W=sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)); W=(W+W.T).tocsr(); W=sp.diags(1/np.asarray(W.sum(1)).ravel())@W
def difunde(x,k):
    for _ in range(k): x=W@x
    return x
for (x0,x1,y0,y1,z0,k_) in getattr(M,'ALISA',[]):
    m=np.clip(np.minimum.reduce([(v[:,0]-x0),(x1-v[:,0]),(v[:,1]-y0),(y1-v[:,1])])/.02,0,1)*(v[:,2]>z0); vs=difunde(v,k_); v=v*(1-m[:,None])+vs*m[:,None]
D['v']=v.astype(np.float32)
cur=((difunde(v,10)-v)*nor).sum(1); cur=difunde(cur,2); c0=np.percentile(cur,96); conc=np.clip(cur/c0,0,1)
costo=le*(1+14*(conc[E[:,0]]+conc[E[:,1]])/2)
def mascara(vista_,pol):
    ok,_,vi,_z=V[vista_]; H,Wd=ok.shape; m=np.zeros((H,Wd),np.uint8)
    for s in ((1,-1) if vista_!='l' else (1,)):
        p=np.array([px(s*x/100,y/100) for x,y in pol]); cv2.fillPoly(m,[np.round(p).astype(np.int32)],1)
    return m>0
def semillas(lista,ero,fmin=.12):
    r=[]
    for vi_,pol in lista:
        m=mascara(vi_,pol); e=nd.binary_erosion(m,iterations=ero) if ero else m
        if e.sum()<200: e=nd.binary_erosion(m,iterations=max(1,ero//3))
        ok,NN,vi,_=V[vi_]; q=vi[e&ok&(NN[...,2]>fmin)]; r.append(np.unique(q))
        if vi_=='l': # el mismo polígono en el otro costado
            ok,NN,vi,_=Vd; q=vi[e[:,::-1]&ok&(NN[...,2]>fmin)]; r.append(np.unique(q))
    return np.unique(np.concatenate(r))
def reparte(grupos,coste): # Dijkstra multifuente: cada vértice se queda con la semilla más barata
    A=sp.coo_matrix((coste,(E[:,0],E[:,1])),shape=(n+len(grupos),n+len(grupos))); r=[];c=[]
    for i,g in enumerate(grupos): r.append(np.full(len(g),n+i)); c.append(g)
    r=np.concatenate(r);c=np.concatenate(c); A=(A+sp.coo_matrix((np.full(len(r),1e-7),(r,c)),shape=A.shape)).tocsr(); d=dijkstra(A,directed=False,indices=np.arange(n,n+len(grupos)),limit=.25)[:,:n]
    return d
lim=lambda s:np.setdiff1d
gt=semillas(M.TELA,4,.05); gp=semillas(M.PIEL,2,.05); cu=np.zeros(n,int); cu[gt]+=1; cu[gp]+=1; gt=gt[cu[gt]==1]; gp=gp[cu[gp]==1]; dt=reparte([gt,gp],costo); tela=(dt[0]<dt[1]).astype(float); tela=difunde((difunde((difunde(tela,40)>.5).astype(float),25)>.5).astype(float),2).astype(np.float32)
# brazo: qué parte acompaña el balanceo (0 en el hombro, 1 desde medio brazo)
x=np.abs(v[:,0]); brz=np.zeros(n); g=[np.where((x>.26)&(v[:,1]<.30)&(v[:,1]>-.2))[0],np.where((x<.17)|(v[:,1]<-.2))[0]]; da=reparte(g,le+costo*.3); arm=(da[0]<da[1]).astype(float); arm*=(v[:,1]>-.2); arm=difunde(arm,8); brazo=arm*np.clip((.60-v[:,1])/.16,0,1); brazo=difunde(brazo,14)
tela[arm>.4]=0; tela0=tela; arm0=arm
G=[semillas(M.Z[k],7) for k in N]; G0=semillas(M.NO,3)
# un vértice con dos dueños queda sin semilla
cu=np.zeros(n,int); [np.add.at(cu,g,1) for g in G+[G0]]; G=[g[cu[g]==1] for g in G]; G0=G0[cu[G0]==1]
d=reparte(G+[G0],costo); lab=d.argmin(0)+1; lab[lab==len(N)+1]=0; lab[~np.isfinite(d.min(0))]=0
# nada se aleja demasiado de su dibujo
dis=reparte([semillas(M.Z[k],0) for k in N],le); de=np.where(lab>0,dis[np.maximum(lab-1,0),np.arange(n)],0); lab[de>getattr(M,'MARGEN',.022)]=0
def alisa(lab,k): # bordes limpios (mayoría entre vecinos)
    H=sp.coo_matrix((np.ones(n),(np.arange(n),lab)),shape=(n,len(N)+1)).toarray(); H=difunde(H,k); return H
for q in (4,14,10): lab=alisa(lab,q).argmax(1).astype(np.uint8)
from scipy.sparse.csgraph import connected_components
for _ in range(2):
    k=lab[E[:,0]]==lab[E[:,1]]; nc,cc=connected_components(sp.coo_matrix((np.ones(k.sum()),(E[k,0],E[k,1])),shape=(n,n)),directed=False); tam=np.bincount(cc); mx=np.zeros(len(N)+1); np.maximum.at(mx,lab,tam[cc]); malo=tam[cc]<np.where(lab==0,600,np.minimum(.12*mx[lab],1500))
    if not malo.any(): break
    H=sp.coo_matrix((np.ones((~malo).sum()),(np.where(~malo)[0],lab[~malo])),shape=(n,len(N)+1)).toarray()
    for _ in range(60): H=W@H; H[~malo]=0; H[np.where(~malo)[0],lab[~malo]]=1
    lab=np.where(malo,H.argmax(1),lab).astype(np.uint8)
print('islas quitadas',int(malo.sum()))
# huecos de piel pegados al borde de la tela: pasan al músculo de al lado
for (y0,y1,xm,ids) in getattr(M,'RELLENA',[]):
    q=(lab==0)&(v[:,1]>y0)&(v[:,1]<y1)&(np.abs(v[:,0])>xm)&(tela0<.5)&(arm0<.5)
    if q.any(): dd=reparte([np.where(lab==i)[0] for i in ids],le)[:,q]; r=np.array(ids)[dd.argmin(0)]; r[dd.min(0)>.05]=0; lab[q]=r
HS=alisa(lab,5).astype(np.float16)
# centro del músculo: 0 en el borde, 1 hacia dentro
b=np.zeros(n,bool); k=lab[E[:,0]]!=lab[E[:,1]]; b[E[k].ravel()]=True
A=sp.coo_matrix((le,(E[:,0],E[:,1])),shape=(n+1,n+1)); bi=np.where(b)[0]; A=(A+sp.coo_matrix((np.full(len(bi),1e-7),(np.full(len(bi),n),bi)),shape=A.shape)).tocsr(); db=dijkstra(A,directed=False,indices=n,limit=.2)[:n]; db[~np.isfinite(db)]=.2
cen=np.zeros(n)
for i in range(1,len(N)+1):
    q=lab==i
    if q.any(): r=max(.018,np.percentile(db[q],93)); cen[q]=np.clip(db[q]/r,0,1)
cen=difunde(cen**.8,3)
tela[arm>.4]=0; o={k:D[k] for k in D}; o.update(zona=lab,HS=HS,cen=cen.astype(np.float32),tela=tela,brazo=brazo.astype(np.float32),k=json.dumps(M.K),liso=getattr(M,'LISO',.70)); np.savez(sys.argv[3],**o)
rng=np.random.default_rng(3); C=(rng.random((32,3))*200+55); C[0]=(170,170,170); im=[]
for q in ('f','e','l'):
    ok,NN,vi,_=V[q]; s=luz(NN,ok)[...,None]; c=C[lab[vi]]*(1-.72*tela[vi][...,None]*(lab[vi]==0)[...,None]); im.append(np.clip(c*s*ok[...,None],0,255).astype('uint8'))
o=np.hstack(im); cv2.imwrite(sys.argv[4],cv2.resize(o,None,fx=1.35,fy=1.35)); print({N[i-1]:int((lab==i).sum()) for i in range(1,22)},'tela',tela.mean().round(3),'brazo',brazo.max().round(2))
