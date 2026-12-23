# hornea.py <cuerpo.npz, ya pasado por forma.py y ropa.py> <salida.bin> [ref_f.png ref_b.png] : malla ligera + texturas -> archivo del visor
import sys,json,struct,io,numpy as np,trimesh,pyfqmr,xatlas,cv2
from embreex.mesh_construction import TriangleMesh; from embreex import rtcore_scene as rs
from scipy.spatial import cKDTree; from scipy import ndimage as nd
from PIL import Image
import time; t0=time.time(); L=lambda *a:print(round(time.time()-t0,1),*a,flush=True)
ent,sal=sys.argv[1:3]; D=np.load(ent); V=D['v'].astype(np.float32); F=D['f'].astype(np.int32); R=1024; NT=int(sys.argv[3]) if len(sys.argv)>3 else 30000
def normales(v,f):
    a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); n=np.zeros_like(v); [np.add.at(n,f[:,k],a) for k in range(3)]; return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
N=normales(V,F)
s=pyfqmr.Simplify(); s.setMesh(V,F); s.simplify_mesh(target_count=NT,aggressiveness=4,preserve_border=True,verbose=False); v,f,_=s.getMesh(); v=v.astype(np.float32); f=f.astype(np.uint32); L('ligera',len(v),len(f))
# se despliega en pocas piezas grandes
at=xatlas.Atlas(); at.add_mesh(v,f,normales(v,f.astype(int)).astype(np.float32)); co=xatlas.ChartOptions(); co.max_iterations=3; co.normal_deviation_weight=1.2; co.normal_seam_weight=1.; co.max_cost=6.; co.roundness_weight=.05; co.straightness_weight=2.
po=xatlas.PackOptions(); po.resolution=R; po.padding=3; po.bilinear=True; at.generate(co,po); vm,fi,uv=at[0]; L('uv',len(vm),'vértices',at.chart_count,'piezas',at.utilization)
# orden de triángulos y vértices que comprime bien
v2=v[vm]; fi=fi.astype(int)
def orden(f,nv):
    # recorrido por vecindad (greedy sencillo tipo «tipsify»)
    from collections import deque
    inc=[[] for _ in range(nv)]
    for i,t in enumerate(f):
        for x in t: inc[x].append(i)
    ya=np.zeros(len(f),bool); o=[]; cola=deque(); sig=0
    while len(o)<len(f):
        if not cola:
            while ya[sig]: sig+=1
            cola.append(sig); ya[sig]=True
        i=cola.popleft(); o.append(i)
        for x in f[i]:
            for j in inc[x]:
                if not ya[j]: ya[j]=True; cola.append(j)
    return f[np.array(o)]
fi=orden(fi,len(v2)); nuevo=np.full(len(v2),-1); c=0
for x in fi.ravel():
    if nuevo[x]<0: nuevo[x]=c; c+=1
ant=np.argsort(nuevo); v2=v2[ant]; uv=uv[ant]; fi=nuevo[fi]
# --- texturas: punto del cuerpo detallado para cada píxel del desplegado
def raster(uv,f,R):
    im=np.full((R,R),-1,np.int32); ba=np.zeros((R,R,3),np.float32); p=uv*R-.5
    for i,t in enumerate(f):
        a,b,c=p[t]; x0,y0=np.floor(p[t].min(0)).astype(int); x1,y1=np.ceil(p[t].max(0)).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,R-1),min(y1,R-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; l2=1-l0-l1; e=-.02
        k=(l0>=e)&(l1>=e)&(l2>=e); im[Y[k],X[k]]=i; ba[Y[k],X[k]]=np.stack([l0[k],l1[k],l2[k]],1)
    return im,ba
im,ba=raster(uv,fi,R); ok=im>=0; T=fi[im[ok]]; bb=ba[ok]; Pp=(v2[T]*bb[...,None]).sum(1); nl=normales(v2,fi)
# normales de la malla ligera sin costuras
_,inv=np.unique(np.round(v2,6),axis=0,return_inverse=True); inv=inv.ravel(); acc=np.zeros((inv.max()+1,3)); np.add.at(acc,inv,nl); nl=acc[inv]; nl/=np.linalg.norm(nl,axis=1,keepdims=True); Np=(nl[T]*bb[...,None]).sum(1); Np/=np.linalg.norm(Np,axis=1,keepdims=True); L('raster',ok.mean())
sc=rs.EmbreeScene(); TriangleMesh(sc,V[F].astype(np.float32))
def rayo(o,d,dist=None):
    r=sc.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT',output=True,dists=(np.full(len(o),1e6,np.float32) if dist is None else dist.astype(np.float32))); return r
r1=rayo(Pp+Np*.012,-Np); g=(r1['primID']>=0)&(r1['tfar']<.03); pid=np.where(g,r1['primID'],0); u_,v_=r1['u'],r1['v']
tk=cKDTree(V); _,near=tk.query(Pp,workers=-1)
W3=np.stack([1-u_-v_,u_,v_],1)
def en(att):
    a=att.astype(np.float32); q=a[F[pid]]; q=(q*(W3[...,None] if q.ndim==3 else W3)).sum(1); return np.where(g[:,None] if q.ndim==2 else g,q,a[near])
nn=en(N); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; pp=en(V); V0=D['v0'].astype(np.float32) if 'v0' in D else V; p0=en(V0); n0=en(normales(V0,F)) if 'v0' in D else nn; n0=n0/(np.linalg.norm(n0,axis=1,keepdims=True)+1e-9); L('normales',g.mean())
# oclusión (en los vértices del cuerpo detallado) y sombra de la luz principal
def ocl(p,n,k,alc):
    rng=np.random.default_rng(1); o=np.zeros(len(p),np.float32)
    for i in range(k):
        z=np.sqrt((i+.5)/k); ph=i*2.399963+rng.random(len(p))*6.283; r=np.sqrt(1-z*z); t=np.cross(n,np.where(np.abs(n[:,:1])>.8,[[0,1,0]],[[1,0,0]])); t/=np.linalg.norm(t,axis=1,keepdims=True); b=np.cross(n,t)
        d=t*(r*np.cos(ph))[:,None]+b*(r*np.sin(ph))[:,None]+n*z; q=rayo(p+n*.002,d); h=(q['primID']>=0); o+=np.where(h,np.clip(1-q['tfar']/alc,0,1),0)
    return 1-o/k
ao=ocl(V,N,40,.45); L('oclusión',ao.min(),ao.mean())
def sombra(p,n,d):
    d=np.array(d,float); d/=np.linalg.norm(d); s=0; rng=np.random.default_rng(2); m=10
    for i in range(m):
        e=d+rng.normal(size=(len(p),3))*.075; e/=np.linalg.norm(e,axis=1,keepdims=True); s=s+(rayo(p+n*.003,e)['primID']<0)
    return s/m
s1=sombra(V,N,[.42,.82,.72]); s2=sombra(V,N,[-.42,.82,-.72]); sm=lambda x:np.clip(x/.55,0,1)**2*(3-2*np.clip(x/.55,0,1)); wa,wb=sm(N[:,2]),sm(-N[:,2]); som=(s1*wa+s2*wb+.8*(1-wa-wb)).astype(np.float32); L('sombra')
det=D['det'] if 'det' in D else np.full(len(V),.5,np.float32); zona=D['zona'] if 'zona' in D else D['HS'].argmax(1).astype(np.uint8) if 'HS' in D else np.zeros(len(V),np.uint8); tela=D['tela'] if 'tela' in D else np.zeros(len(V),np.float32); brazo=D['brazo'] if 'brazo' in D else np.zeros(len(V),np.float32); cen=D['cen'] if 'cen' in D else np.ones(len(V),np.float32)
# relieve fino sacado de la referencia (detalle.py): altura vista de frente y de espalda -> inclina la normal y matiza el tono
detT=np.full(len(pp),.5,np.float32)
import os
fd=ent.replace('.npz','d.npz')
telaS=D['telaS'] if 'telaS' in D else None; borde=lambda x:(lambda t:t*t*(3-2*t))(np.clip((x-.42)/.16,0,1)) # borde nítido de la tela
rel=en(D['rel']) if 'rel' in D else np.ones(len(pp),np.float32) # cuánto relieve de la foto se usa en cada parte
if os.path.exists(fd):
    from orto import px; Q=np.load(fd); FN=float(os.environ.get('RELIEVE','1.6')); acum=np.zeros((len(pp),3),np.float32)
    for c,s in (('f',1),('b',-1)):
        alt,med,zz=Q[c+'_alt'],Q[c+'_med'],Q[c+'_z']; alt=cv2.GaussianBlur(alt,(0,0),.6); gx=cv2.Sobel(alt,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(alt,cv2.CV_32F,0,1,ksize=3)/8
        X,Y=px(p0[:,0]*s,p0[:,1]); mpx=(X-.5).astype(np.float32),(Y-.5).astype(np.float32)
        def m(I): return np.concatenate([cv2.remap(I,mpx[0][i:i+30000][None],mpx[1][i:i+30000][None],cv2.INTER_LINEAR,borderValue=0)[0] for i in range(0,len(X),30000)])
        vis=np.clip(1-(m(zz)-p0[:,2]*s-.004)/.012,0,1)*(m(zz)>-1); w=rel*np.clip((n0[:,2]*s-.18)/.35,0,1)*vis*np.clip((float(D['liso'])-p0[:,1])/.03 if 'liso' in D else 1,0,1)
        acum+=np.stack([-m(gx)*s,m(gy),np.zeros(len(X))],1)*(w*FN)[:,None]; detT+=np.clip(m(med)*.34+m(alt)*.16,-.32,.26)*w*np.clip((n0[:,2]*s-.25)/.5,0,1)
    acum-=nn*(acum*nn).sum(1,keepdims=True); nn=nn+acum; nn/=np.linalg.norm(nn,axis=1,keepdims=True)
if 'bordeT' in D: # costura del dobladillo y de la cinturilla: surco fino a distancia fija del borde
    B=D['bordeT'].astype(np.float32); a_,b_,c_=V[F[:,0]],V[F[:,1]],V[F[:,2]]; nf=np.cross(b_-a_,c_-a_); A2=(nf**2).sum(1,keepdims=True)+1e-14; gf=(np.cross(nf,c_-b_)*B[F[:,0],None]+np.cross(nf,a_-c_)*B[F[:,1],None]+np.cross(nf,b_-a_)*B[F[:,2],None])/A2; gv=np.zeros_like(V); [np.add.at(gv,F[:,k],gf*np.sqrt(A2)) for k in range(3)]; gv/=np.linalg.norm(gv,axis=1,keepdims=True)+1e-9; gt=en(gv); d_=en(B); tp=en((D['tipoT']==1).astype(np.float32))
    c0=np.where(tp>.5,.034,.013); q_=(d_-c0)/.0026; pr=np.exp(-q_*q_)*(d_>0); nn=nn-gt*(-2*q_*pr*-.38)[:,None]*1.; nn/=np.linalg.norm(nn,axis=1,keepdims=True); detT=np.clip(detT-.17*pr+.05*((d_>0)&(d_<c0)),0,1)
if 'dn' in D: # relieve fino añadido a la normal
    nn=nn+en(D['dn']); nn/=np.linalg.norm(nn,axis=1,keepdims=True)
zp=(np.concatenate([en(D['HS'][:,i]).reshape(-1,1) for i in range(D['HS'].shape[1])],1).argmax(1).astype(np.uint8) if 'HS' in D else None) if 'HS' in D else np.where(g,zona[F[pid][np.arange(len(pid)),W3.argmax(1)]],zona[near])
def lienzo(vals,ch):
    a=np.zeros((R,R,ch),np.float32); a[ok]=vals.reshape(len(vals),ch); i=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); return a[i[0],i[1]]
tN=(np.clip(lienzo(nn,3)*.5+.5,0,1)*255+.5).astype('uint8'); tD=(np.clip(np.stack([lienzo(detT,1)[...,0],lienzo(en(ao),1)[...,0],lienzo(en(som),1)[...,0]],-1),0,1)*255+.5).astype('uint8')
# centro del grupo (las tres partes del pecho, los tres deltoides y las dos del abdomen cuentan como un solo músculo): 0 en su borde, 1 dentro
import scipy.sparse as sp; from scipy.sparse.csgraph import dijkstra
GR=np.array([0,1,1,1,4,4,4,7,8,9,10,11,12,13,14,14,16,17,18,19,20,21])[zona]; E_=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); le=np.linalg.norm(V[E_[:,0]]-V[E_[:,1]],axis=1); nV=len(V)
bb_=np.unique(E_[GR[E_[:,0]]!=GR[E_[:,1]]]); A_=sp.coo_matrix((np.r_[le,np.full(len(bb_),1e-7)],(np.r_[E_[:,0],np.full(len(bb_),nV)],np.r_[E_[:,1],bb_])),shape=(nV+1,nV+1)).tocsr(); dG=dijkstra(A_,directed=False,indices=nV,limit=.25)[:nV]; dG[~np.isfinite(dG)]=.25; cG=np.zeros(nV)
for i in np.unique(GR[GR>0]): k=GR==i; cG[k]=np.clip(dG[k]/max(.02,np.percentile(dG[k],94)),0,1)
Wv=sp.coo_matrix((np.ones(len(E_)*2),(np.r_[E_[:,0],E_[:,1]],np.r_[E_[:,1],E_[:,0]])),shape=(nV,nV)).tocsr(); Wv=sp.diags(1/np.asarray(Wv.sum(1)).ravel())@Wv
for _ in range(8): cG=Wv@cG
zz_=lienzo(zp.astype(np.float32),1)[...,0].round().astype(int); cc=np.round(np.clip(lienzo(en(cen),1)[...,0]/.30,0,1)*6)*32+np.round(np.clip(lienzo(en(cG),1)[...,0],0,1)*31); te=np.round(np.clip(lienzo(borde(en(telaS)) if telaS is not None else en(tela),1)[...,0],0,1)*5)*51; tZ=np.stack([zz_*8,np.where(zz_>0,cc,0),te],-1).astype('uint8')
def webp(a,q): b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',quality=q,method=6,use_sharp_yuv=True); return b.getvalue()
def png(a): b=io.BytesIO(); Image.fromarray(a).save(b,'PNG',optimize=True); return b.getvalue()
im3=[webp(tN,88),webp(tD,82),png(tZ)]
# --- compresión
def var(a):
    o=bytearray()
    for x in a:
        x=int(x)
        while x>127: o.append(x&127|128); x>>=7
        o.append(x)
    return bytes(o)
zig=lambda d:np.where(d>=0,d*2,-d*2-1)
mn=v2.min(0); esc=float((v2.max(0)-mn).max()/8191); q=np.round((v2-mn)/esc).astype(int); qu=np.round(uv*4095).astype(int)
lp=var(np.concatenate([zig(np.diff(q[:,k],prepend=0)) for k in range(3)])); lu=var(np.concatenate([zig(np.diff(qu[:,k],prepend=0)) for k in range(2)]))
al=0; di=[]
for x in fi.ravel():
    di.append(al-x)
    if x==al: al+=1
li=var(di); _,nv_=tk.query(v2); br=(np.clip(brazo[nv_],0,1)*255).astype('uint8').tobytes(); zv=zona[nv_].astype('uint8').tobytes()
k=json.loads(str(D['k'])) if 'k' in D else dict(pecho=.45,hombroY=.55,hombroX=.2,cuello=.66)
cab=json.dumps(dict(nv=len(v2),nt=len(fi),min=[round(float(x),6) for x in mn],esc=esc,lp=len(lp),lu=len(lu),li=len(li),t=[len(x) for x in im3],k=k,cy=0),separators=(',',':')).encode(); cab+=b' '*(-len(cab)%4)
open(sal,'wb').write(struct.pack('<II',0x4d33444c,len(cab))+cab+lp+lu+li+br+zv+b''.join(im3)); import os
L(sal,os.path.getsize(sal),'malla',len(lp),len(lu),len(li),'texturas',[len(x) for x in im3])
np.savez(sal.replace('.bin','_baja.npz'),v=v2,f=fi,uv=uv); Image.fromarray(tN).save(sal.replace('.bin','_n.png')); Image.fromarray(tD).save(sal.replace('.bin','_d.png')); Image.fromarray(tZ).save(sal.replace('.bin','_z.png'))
