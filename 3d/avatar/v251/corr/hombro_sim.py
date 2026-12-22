# hombro_sim.py <h|m> <clave,clave…> : simula el hombro izquierdo desde la postura buena (brazo a 45°) hasta cada clave → corr/res/<av>_<clave>.npz
exec(open('corr/hombro.py').read())
import os; os.makedirs('corr/res',exist_ok=True)
CL={'lat90':[1,0,.1],'lat135':[.7,.7,.05],'arriba':[.22,.97,.05],'fre90':[.15,0,1],'fre135':[.15,.7,.7],'dia90':[.7,0,.7],'atr90':[.87,0,-.5],'ext':[.3,-.8,-.6],'cruz':[-.45,-.1,.9],'fre45':[.15,-.7,.7],'abajo':[.08,-1,0]}
A0=[1,-1,.05]
def escapula(H,u,pA):   # giro hacia arriba y deslizamiento de la escápula para el brazo hacia u, alrededor del acromion pA
    e,th=ritmo(u); up=np.interp(th,[30,90,170],[0,24,40])*RAD; hu=np.hypot(u[0],u[2]); psi=np.degrees(np.arctan2(u[2],u[0]))*hu/np.linalg.norm(u); fr=np.clip(psi/90,-.5,1.3); return up,fr
class Sim(Hombro):
    def armar(s,h=.0165):
        G,C,B=s.giros(A0); s.G0,s.C0,s.B0=G,C,B; s.X=[piel(o,G) for o in s.av.mallas]; X=s.X[0]; ap=lambda M,p:(M@np.r_[p,1])[:3]
        J=ap(B,s.J['LeftArm']); E=ap(B,s.J['LeftForeArm']); K=s.J['LeftShoulder']; s.Ja=J; s.Ea=E
        g=s.g=Rejilla([(x,o.F) for x,o in zip(s.X,s.av.mallas)],[-.0165*1.5,.12,-.24],[.5,.8,.2],h); N=g.X0; dp=g.profundidad(); s.dp=dp
        seg=lambda P,a,b:(lambda t:(np.linalg.norm(P-(a+t[:,None]*(b-a)),axis=1),t))(np.clip((P-a)@(b-a)/((b-a)@(b-a)),0,1))
        dh,t=seg(N,J,E); lar=np.linalg.norm(E-J); tt=(N-J)@(E-J)/lar**2; brazoN=(N-J)@((E-J)/lar)
        s.ac=J+[-.008,.036,-.008]
        zb=lambda x,y:X[(abs(X[:,0]-x)<.018)&(abs(X[:,1]-y)<.018),2].min()
        ym=J[1]; med=np.array([.075,ym-.005,0]); inf=np.array([.09,ym-(.115 if s.f=='h' else .085),0]); med[2]=zb(*med[:2])+.026; inf[2]=zb(*inf[:2])+(.03 if s.f=='h' else .032); sup=np.array([.08,ym+.03,0]); sup[2]=zb(*sup[:2])+.03; acE=s.ac+[-.01,-.008,-.018]
        s.pl=[acE,med,inf]
        hum=(dh<.019)|(np.linalg.norm(N-J,axis=1)<.024)|(tt>.86)
        cla=seg(N,K+[0,.008,.012],s.ac)[0]<.0125
        def tri(P,a,b,c):   # distancia a un triángulo por muestreo
            q=[a+(b-a)*i/8+(c-a)*j/8 for i in range(9) for j in range(9-i)]; return cKDTree(np.array(q)).query(P)[0]
        esc=(tri(N,acE,med,inf)<.0135)
        yc=np.clip((ym+.05-N[:,1])/.16,0,1); ax=.055+.075*np.sin(yc*np.pi/2)
        zf=np.array([.0]) ; zc=-.02
        cos=((N[:,0]/ax)**2+((N[:,2]-zc)/.085)**2<1)&(dp>.028)&(N[:,1]<ym+.05)
        cue=(N[:,0]<.045)&(N[:,1]>ym+.03)&(dp>.018)
        bor=(N[:,0]<.004)|(N[:,1]<.16)|(N[:,1]>.77)
        lejos=np.linalg.norm(N-s.ac,axis=1)
        s.q=np.zeros(len(N),int); s.q[cos|cue|bor]=1; s.q[esc&~bor]=4; s.q[cla&~bor]=2; s.q[hum]=3
        # blandas: entre la escápula y las costillas, y la primera capa sobre las costillas (la carne resbala sobre ellas)
        q=s.q[g.E]; w=np.ones(len(g.E)); w[(q==1).any(1)]=.12; cen=g.X0[g.E].mean(1); de=tri(cen,acE,med,inf); w[(de<.03)&(cen[:,2]>np.interp(cen[:,1],[inf[1],med[1]],[inf[2],med[2]]))&~(q==3).any(1)]=.03
        g.preparar(s.q>0,wa=1.,wv=3.,rig=w); print('nodos',len(N),'fijos',np.bincount(s.q)); return s
    def masc(s,X):   # cuánto manda la simulación en cada punto (postura de partida)
        J,E=s.Ja,s.Ea; e=E-J; L=np.linalg.norm(e); e=e/L; V=X-J; t=V@e/L; per=np.linalg.norm(V-(V@e)[:,None]*e,axis=1); d=np.linalg.norm(V,axis=1); br=(t>.15)*(1-suav(.075,.10,per))
        return (br*(1-suav(.45,.78,t))+(1-br)*(1-suav(.15,.29,d)))*suav(.0,.05,X[:,0])*(1-suav(J[1]+.10,J[1]+.17,X[:,1]))
    def _malla(s,o):
        if hasattr(o,'so'): return
        import scipy.sparse as sp; o.so=np.unique(np.round(o.P,5),axis=0,return_inverse=True)[1].ravel(); n=o.so.max()+1; E=np.concatenate([o.so[o.F[:,[0,1]]],o.so[o.F[:,[1,2]]],o.so[o.F[:,[2,0]]]]); E=E[E[:,0]!=E[:,1]]
        A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)); A=((A+A.T)>0).astype(float); o.A=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A; o.cu=np.maximum(np.bincount(o.so,minlength=n),1); o.n=n
    def normales(s,o,Yg):
        Fg=o.so[o.F]; n=np.cross(Yg[Fg[:,1]]-Yg[Fg[:,0]],Yg[Fg[:,2]]-Yg[Fg[:,0]]); N=np.zeros((o.n,3)); [np.add.at(N,Fg[:,k],n) for k in range(3)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
    def rellenar(s,o,Y,m,vueltas=4,it=22,k=.85,tope=.0):   # pliegues hondos: la piel hundida sale hacia fuera hasta quedar a ras; lo que sobresale no se toca
        s._malla(o); g=lambda V:np.stack([np.bincount(o.so,V[:,j],o.n)/o.cu for j in range(V.shape[1])],1); Yg=g(Y); mg=g(m[:,None]); Y0=Yg.copy()
        for _ in range(vueltas):
            Q=Yg.copy()
            for _i in range(it): Q=Q+.6*(o.A@Q-Q)
            N=s.normales(o,Q); d=((Q-Yg)*N).sum(1,keepdims=True); d=np.maximum(0,d-tope); 
            for _i in range(3): d=d+.5*(o.A@d-d)
            Yg=Yg+k*mg*d*N
        z=np.clip(np.linalg.norm(Yg-Y0,axis=1,keepdims=True)/.006,0,1)     # donde se rellenó, los triángulos se reparten (sin dobleces)
        for _i in range(12): z=np.maximum(z*.98,z+.5*(o.A@z-z))
        for _i in range(18): Yg=Yg+.6*np.minimum(1,1.6*z)*np.minimum(1,2*mg)*(o.A@Yg-Yg)
        return Y+(Yg-Y0)[o.so]
    def metas(s,k,u,xs):   # forma final de cada malla en la clave: piel de siempre → simulación + contracción del deltoides + pliegues rellenos
        G,C,B=s.giros(u); ap=lambda M,p:(M@np.r_[p,1])[:3]; J=ap(B,s.J['LeftArm']); E=ap(B,s.J['LeftForeArm']); e=(E-J)/np.linalg.norm(E-J); up=C[:3,:3]@swing(np.array([1.,0,0]),C[:3,:3].T@e)@np.array([0,1.,0]); fr=np.cross(e,up); th=ritmo(np.array(u,float))[1]; r=[]
        for o,XA in zip(s.av.mallas,s.X):
            X,L=piel(o,G,lineal=True); m=s.masc(XA); Y=X+(XA+s.g.llevar(XA,xs-s.g.X0)-X)*m[:,None]; Y=Y+deltoides(Y,J,E,[(a,b*suav(40,88,th)) for a,b in CONT[s.f]],1.,fr); r.append([X,L,Y,m])
        o=s.av.mallas[0]; XA=s.X[0]; mr=(1-suav(.09,.15,np.linalg.norm(XA-s.Ja,axis=1)))*suav(60,110,th)*suav(.05,.09,XA[:,0])
        e0=(s.Ea-s.Ja)/np.linalg.norm(s.Ea-s.Ja); alto=(XA-s.Ja)@np.array([-e0[1],e0[0],0])   # por encima del eje del brazo (hombro) o por debajo (axila)
        Y=r[0][2]; Y2=s.rellenar(o,Y,mr*(1-.55*(1-suav(-.02,.015,alto))),4,22) if mr.max()>0 else Y
        if s.f=='m' and mr.max()>0: Y2=s.rellenar(o,Y2,mr*suav(-.01,.02,alto),7,45)
        d=Y2-Y; r[0][2]=Y2
        t=cKDTree(XA); q,i=t.query(s.X[1],k=4); w=1/(q+1e-4); w/=w.sum(1,keepdims=True); r[1][2]=r[1][2]+(d[i]*w[...,None]).sum(1)*(1-suav(.01,.03,q[:,0]))[:,None]
        return r
    def objetivo(s,u):
        e,th=ritmo(u); G,C,B=s.giros(u); rel=lambda M,M0:M@np.linalg.inv(M0); ac2=(rel(C,s.C0)@np.r_[s.ac,1])[:3]
        up,fr=escapula(s,np.array(u,float),s.ac); up0,fr0=escapula(s,np.array(A0,float),s.ac)
        Es=T4(np.eye(3),ac2+np.array([.02,0,.0])*max(0,fr-fr0)*0)@T4(rodr([0,1,0],-(fr-fr0)*18*RAD)@rodr([0,0,1],up-up0),np.zeros(3))@T4(np.eye(3),-s.ac)
        M=[np.eye(4),np.eye(4),rel(C,s.C0),rel(B,s.B0),Es]; N=s.g.X0; f=s.q>0; r=np.zeros((f.sum(),3)); qf=s.q[f]
        for k in range(1,5): P=N[f][qf==k]; r[qf==k]=(np.c_[P,np.ones(len(P))]@M[k].T)[:,:3]
        return r
    def ir(s,u,pasos=9,it=26):
        u=np.array(u,float); u/=np.linalg.norm(u); a=np.array(A0,float); a/=np.linalg.norm(a); s.g.x=s.g.X0.copy(); w=np.arccos(np.clip(a@u,-1,1))
        for i in range(1,pasos+1):
            t=i/pasos; v=(np.sin((1-t)*w)*a+np.sin(t*w)*u)/np.sin(w); s.g.paso(s.objetivo(v),it if i<pasos else it*4)
        return s.g.x
if __name__=='__main__':
    f=sys.argv[1]; s=Sim(f).armar()
    for k in sys.argv[2].split(','):
        t=time.time(); x=s.ir(CL[k]); np.savez(f'corr/res/{f}_{k}.npz',X0=s.g.X0,x=x,q=s.q); X=s.g.x[s.g.E]; P=X-X.mean(1,keepdims=True); F=np.einsum('eki,kj->eij',P,s.g.pc)/(2*s.g.h**2); d=np.linalg.det(F); print(f,k,round(time.time()-t,1),'s det',np.percentile(d,[0,1,50,99,100]).round(2),flush=True)
