# partir.py <h|m>: reparte la superficie entre las cabezas (crecimiento geodésico que se frena en los surcos esculpidos) → mus/<f>_partes.npz
exec(open('mus/nube.py').read()); exec(open('mus/cabezas.py').read()); import scipy.sparse as sp; import scipy.sparse.csgraph; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree
def fina(o,veces=2):
    k=np.round(o.P,5); _,ii,iv=np.unique(k,axis=0,return_index=True,return_inverse=True); iv=iv.ravel(); P=o.P[ii]; N=np.zeros_like(P); np.add.at(N,iv,o.N); L=o.luz[ii]; F=iv[o.F]; T=np.arange(len(F)); br=o.br[ii]
    B=np.tile(np.eye(3)[None],(len(F),1,1))      # baricéntricas de cada esquina en su triángulo original
    ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F,T,B=F[ok],T[ok],B[ok]; T0=np.arange(len(F)); A=np.c_[P,N,L,br]
    for _ in range(veces):
        E=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); u,q=np.unique(E,axis=0,return_inverse=True); q=q.ravel()+len(A); n=len(F); a,b,c=q[:n],q[n:2*n],q[2*n:]; A=np.r_[A,(A[u[:,0]]+A[u[:,1]])/2]
        ab,bc,ca=(B[:,0]+B[:,1])/2,(B[:,1]+B[:,2])/2,(B[:,2]+B[:,0])/2; F2=np.r_[np.c_[F[:,0],a,c],np.c_[a,F[:,1],b],np.c_[c,b,F[:,2]],np.c_[a,b,c]]; B=np.r_[np.stack([B[:,0],ab,ca],1),np.stack([ab,B[:,1],bc],1),np.stack([ca,bc,B[:,2]],1),np.stack([ab,bc,ca],1)]; T=np.tile(T,4); T0=np.tile(T0,4); F=F2
    uvd=np.linalg.norm(o.uv[o.F]-o.uv[o.F][:,:1],axis=2).max(1)<1e-6; lisa=np.zeros(len(A),bool); lisa[F[uvd[np.arange(len(o.F))[ok]][T0]].ravel()]=True
    # piezas sueltas (cabeza): se cosen por el borde a la pieza vecina
    nv=len(A); e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); ue,ce=np.unique(e,axis=0,return_counts=True); g=sp.coo_matrix((np.ones(len(ue)),(ue[:,0],ue[:,1])),shape=(nv,nv)); comp=sp.csgraph.connected_components(g,directed=False)[1]; bo=np.unique(ue[ce==1]); X=[]
    for c_ in np.unique(comp[bo]):
        q=bo[comp[bo]==c_]; r=np.where(comp!=c_)[0]
        if len(r)==0: continue
        d_,j=cKDTree(A[r,:3]).query(A[q,:3],distance_upper_bound=.012); m=np.isfinite(d_); X.append(np.c_[q[m],r[j[m]]])
    X=np.concatenate(X) if X else np.zeros((0,2),int)
    N=A[:,3:6]/(np.linalg.norm(A[:,3:6],axis=1)[:,None]+1e-9); return dict(P=A[:,:3],N=N,L=A[:,6:9],br=A[:,9],F=F,T=T,B=B,X=X,lisa=lisa)
NV=dict(f='frente',e='espalda',l='fuera',d='dentro',a='arriba',b='abajo')
def region(f,P,br): # t torso, b brazo, p pierna, h hombro (torso + brazo)
    x=P[:,0]>-.012; y=P[:,1]; b=br>.35; lim=-.02; return {'t':x&(br<.85)&(y>lim-.05),'b':x&(br>.12),'h':x&(y>.4),'p':x&(y<.06)&(br<.1)}
def trazo(G,reg,seg,paso=.004):
    """puntos de un trazo sobre la malla fina: lo más cercano a la cámara de esa vista dentro de su región"""
    R=[]
    for v,pts in seg:
        a,_,b,_,c,sc=VISTAS[NV[v]]; pts=np.array(pts,float); s=[pts[:1]]
        for p,q in zip(pts[:-1],pts[1:]): n=max(2,int(np.linalg.norm(q-p)/paso)); s.append(p+(q-p)*np.linspace(0,1,n+1)[1:,None])
        s=np.concatenate(s); m=np.where(reg&(G['N'][:,c]*sc>.02))[0]; Q=G['P'][m]; t=cKDTree(Q[:,[a,b]]); 
        for h in s:
            k=t.query_ball_point(h,.006); k=np.array(k) if len(k) else np.array([t.query(h)[1]]); z=Q[k,c]*sc; k=k[z>z.max()-.012]; k=k[np.argmin(np.linalg.norm(Q[k][:,[a,b]]-h,axis=1))]; R.append(m[k])
    return np.array(R)
K1,K2=9.,2.6
def reparte(f,cab,G):
    P,F,L=G['P'],G['F'],G['L']; n=len(P); hon=np.clip(L[:,1]*1.9+L[:,2]*1.5+.05,0,1); E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]],G['X']],1),axis=0); l=np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1)+1e-6
    c=l*(1+K1*((hon[E[:,0]]+hon[E[:,1]])/2)**1.3*K2); A=sp.coo_matrix((np.r_[c,c],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); R=region(f,P,G['br']); esp=cKDTree(P)
    et=[]; D=[]; sem=[]
    def pon(nom,i,s,o):
        d=dijkstra(A,indices=np.unique(s),min_only=True,limit=.35); et.append((nom,i,o)); D.append((d/o.get('w',1.)).astype(np.float32)); sem.append(s)
    for nom,i,r,seg,o in cab:
        s=trazo(G,R[r],seg); e=esp.query(P[s]*[-1,1,1])[1]
        if o.get('eje'): pon(nom,i,np.r_[s,e],o)
        else: pon(nom+'·L',i,s,o); pon(nom+'·R',i,e,o)
    s=trazo(G,(P[:,0]>-.012)&(G['br']<.1)&(P[:,1]>.6),PIEL[f]); q=FIN[f]; ex=np.where(((np.abs(P[:,0])>q['muneca'][1]+.012)&(G['br']>.5))|((P[:,1]<q['tobillo'][1]-.012)&(G['br']<.1)))[0]; pon('piel','',np.r_[s,esp.query(P[s]*[-1,1,1])[1],ex],dict(w=1.15))
    D=np.array(D); D[-1][~np.isfinite(D.min(0))]=0      # lo que ningún trazo alcanza es piel
    return et,D,sem,E
if __name__=='__main__':
    f=sys.argv[1]; o=carga(f); G=fina(o); print(f,'malla fina',len(G['P']),len(G['F'])); t0=__import__('time').time(); et,D,sem,E=reparte(f,HOMBRE if f=='h' else MUJER,G); lab=D.argmin(0); print(len(et),'zonas',round(__import__('time').time()-t0,1),'s')
    np.savez_compressed(f'mus/{f}_partes.npz',D=D.astype(np.float16),lab=lab.astype(np.int16),E=E); import pickle; pickle.dump((et,sem),open(f'mus/{f}_partes.pkl','wb'))
