# cadera_sim.py <h|m> <clave,…> : glúteo, cadera y muslo izquierdos (mitad del cuerpo, simétrica en x=0) desde el muslo un poco abierto hasta cada clave
exec(open('corr/hombro_sim.py').read().split("\nif __name__")[0])
CK={'fx45':[.08,-.7,.7],'fx45ab':[.5,-.6,.6],'fx90':[.1,0,1],'fx90ab':[.55,0,.83],'fx120':[.15,.5,.85],'fx120ab':[.5,.42,.75],'ab45':[.7,-.7,.05],'ext25':[.06,-.91,-.42]}
B0=[.38,-1,.0]
class Cad(Sim):
    def __init__(s,f):
        super().__init__(f); s.preparar_lado()
    def preparar_lado(s): o=s.o; s.hM=hijos(o,'LeftUpLeg')|{'LeftUpLegSinGiro'}; s.d0=s.J['LeftLeg']-s.J['LeftUpLeg']; s.d0/=np.linalg.norm(s.d0)
    def giros(s,u,e=None):
        u=np.array(u,float); u/=np.linalg.norm(u); B=en(s.J['LeftUpLeg'],swing(s.d0,u)); return {h:B for h in s.hM},np.eye(4),B
    def armar(s,h=.0165):
        G,_,B=s.giros(B0); s.B0=B; s.X=[piel(o,G) for o in s.av.mallas]; X=s.X[0]; J=s.Ja=s.J['LeftUpLeg']; K=s.Ea=(B@np.r_[s.J['LeftLeg'],1])[:3]
        sup=[(s.X[0],s.av.mallas[0].F)]
        sup.append((s.X[1],s.av.mallas[1].F))
        g=s.g=Rejilla(sup,[0,J[1]-.36,-.24],[.36,J[1]+.24,.22],h); N=g.X0; dp=g.profundidad(); n=len(N)
        XT=np.concatenate(s.X); med=XT[(abs(XT[:,0])<.012)&(XT[:,1]<J[1]+.02)&(XT[:,1]>J[1]-.25)]; s.yc=np.sort(med[:,1])[:6].mean()   # entrepierna
        seg=lambda P,a,b:(lambda t:(np.linalg.norm(P-(a+t[:,None]*(b-a)),axis=1),t))(np.clip((P-a)@(b-a)/((b-a)@(b-a)),0,1))
        L=np.linalg.norm(K-J); e=(K-J)/L; dh,_=seg(N,J+.02*e,K); t=(N-J)@e; tro=J+np.array([.038,-.012,-.006])
        fem=(dh<.021)|(np.linalg.norm(N-J,axis=1)<.026)|(seg(N,J+[.01,0,0],tro)[0]<.017)|((t>.31))
        zb=XT[(abs(XT[:,1]-J[1]-.03)<.02)&(abs(XT[:,0])<.02),2]; za,zf=zb.min(),zb.max(); s.zz=(za,zf); isq=np.array([.052,J[1]-.075,za*.45+zf*.0]); y=N[:,1]-J[1]
        ili=(((N[:,0]-.0)/.112)**2+((N[:,2]-(za+zf)/2)/.075)**2<1)&(dp>.036)&(y>.035)&(y<.2)
        sac=(N[:,0]<.045)&(y>.015)&(y<.17)&(N[:,2]<za+.05)&(dp>.018)
        pub=(N[:,0]<.04)&(abs(y+.02)<.03)&(N[:,2]>.0)&(dp>.026)
        isc=(np.linalg.norm(N-isq-[0,.018,.006],axis=1)<.022)&(dp>.03)
        arr=(y>.215)
        s.q=np.zeros(n,int); s.q[(ili|sac|pub|isc|arr)]=1; s.q[fem]=2; s.q[(np.linalg.norm(N-J,axis=1)<.055)&(s.q==1)]=0
        s.sx=(N[:,0]<1e-6)&(N[:,1]>s.yc-.004)&(s.q==0)
        q=s.q[g.E]; w=np.ones(len(g.E)); w[(q==1).any(1)]=.15; w[(q==2).any(1)&(q!=2).any(1)]=.4
        g.preparar(s.q>0,wa=1.,wv=2.,rig=w); fx=s.q>0; lx=~(fx|s.sx); A=sp.bmat([[g.All]]) ; s.nx=lx
        I=np.repeat(g.E,8,1).ravel(); Jj=np.tile(g.E,(1,8)).ravel(); A=sp.csc_matrix(((g.w[:,None,None]*(g.wa+g.wv)*(np.eye(8)-1/8)).ravel(),(I,Jj)),shape=(n,n)); s.lx=lx; s.lux=sl.splu(A[lx][:,lx].tocsc()); s.Axf=A[lx][:,~lx]
        print('nodos',n,np.bincount(s.q),'entrepierna',round(s.yc,3),'simetría',s.sx.sum()); return s
    def paso(s,xf,it):
        g=s.g; x=g.x; x[g.f]=xf; x[s.sx,0]=0; h=g.h; n=len(x)
        for _ in range(it):
            P=x[g.E]; P=P-P.mean(1,keepdims=True); F=np.einsum('eki,kj->eij',P,g.pc)/(2*h*h); U,S,V=np.linalg.svd(F); d=np.linalg.det(U)*np.linalg.det(V); U[:,:,2]*=np.sign(d)[:,None]; S[:,2]*=np.sign(d); R=U@V; D=np.clip(S,.15,None)
            for _j in range(4): pr=D.prod(1); q=pr[:,None]/D; D=np.clip(D-((pr-1)/(q*q).sum(1))[:,None]*q,.15,None)
            T=(g.wa*R+g.wv*np.einsum('eij,ej,ejk->eik',U,D,V))*g.w[:,None,None]; T=np.einsum('eij,kj->eki',T,g.pc); b=np.zeros((n,3)); [np.add.at(b,g.E[:,k],T[:,k]) for k in range(8)]
            x[g.l,1:]=g.lu.solve(b[g.l,1:]-g.Alf@x[g.f,1:]); x[s.lx,0]=s.lux.solve(b[s.lx,0]-s.Axf@x[~s.lx,0]); x[:,0]=np.where(g.f,x[:,0],np.maximum(x[:,0],0))
        g.x=x
    def ir(s,u,pasos=9,it=24):
        u=np.array(u,float); u/=np.linalg.norm(u); a=np.array(B0,float); a/=np.linalg.norm(a); s.g.x=s.g.X0.copy(); w=np.arccos(np.clip(a@u,-1,1)); f=s.q>0; P=np.c_[s.g.X0[f],np.ones(f.sum())]; m=s.q[f]==2
        for i in range(1,pasos+1):
            t=i/pasos; v=(np.sin((1-t)*w)*a+np.sin(t*w)*u)/np.sin(w); M=s.giros(v)[2]@np.linalg.inv(s.B0); r=P[:,:3].copy(); r[m]=(P[m]@M.T)[:,:3]; s.paso(r,it if i<pasos else it*4)
        return s.g.x
    def masc(s,X,o):
        J,E=s.Ja,s.Ea; e=E-J; L=np.linalg.norm(e); e=e/L; t=(X-J)@e
        pe=lambda l:sum((o.W*(o.I==o.h.index(h))).sum(1) for h in (l+'UpLeg',l+'UpLegSinGiro',l+'Leg')); a,b=pe('Left'),pe('Right'); q=suav(.2,.6,a+b)      # en el muslo manda el hueso de su lado, en la pelvis la línea media
        return (1-suav(.13,.27,t))*(1-suav(J[1]+.10,J[1]+.19,X[:,1]))*(suav(-.035,.035,X[:,0])*(1-q)+q*a/(a+b+1e-6))
    def metas(s,k,u,xs):   # piel de siempre → simulación (parte) + volumen del glúteo tenso y redondo
        G,_,B=s.giros(u); r=[]; v=np.array(u,float); v/=np.linalg.norm(v); fl=np.degrees(np.arctan2(v[2],-v[1])); kf=suav(15,95,fl)*(fl<175); za=s.zz[0]; am,rad,hen=(.0125,.080,.0) if s.f=='m' else (.016,.072,.007)
        for o,XA in zip(s.av.mallas,s.X):
            s._malla(o); X,Lm=piel(o,G,lineal=True); m=s.masc(XA,o); Q=XA.copy(); sg=np.where(Q[:,0]<0,-1.,1.); Q[:,0]=abs(Q[:,0]); D=s.g.llevar(Q,xs-s.g.X0); D[:,0]*=sg
            dd=XA+D-X
            Y=X+dd*(m*KS)[:,None]; g=np.stack([np.bincount(o.so,Y[:,j],o.n)/o.cu for j in range(3)],1); S2=g.copy()
            for _ in range(20): S2=S2+.6*(o.A@S2-S2)
            N=s.normales(o,S2)[o.so]; c=np.array([.088,s.Ja[1]-.05,za+.01]); d=np.linalg.norm((Q-c)*[1,.85,.8],axis=1); w=np.exp(-(d/rad)**2)*suav(.004,.05,Q[:,0])-hen/am*np.exp(-(Q[:,0]/.018)**2)*np.exp(-((Q[:,1]-c[1])/.09)**2)*(Q[:,2]<0)
            Y=Y+N*(am*kf*w*m)[:,None]; r.append([X,Lm,Y,m])
        return r
KS=.75

if __name__=='__main__':
    f=sys.argv[1]; s=Cad(f).armar()
    for k in sys.argv[2].split(','):
        t=time.time(); x=s.ir(CK[k]); np.savez(f'corr/res/{f}_{k}.npz',X0=s.g.X0,x=x,q=s.q); X=x[s.g.E]; P=X-X.mean(1,keepdims=True); d=np.linalg.det(np.einsum('eki,kj->eij',P,s.g.pc)/(2*s.g.h**2)); print(f,k,round(time.time()-t,1),'s det',np.percentile(d,[0,1,50,99,100]).round(2),flush=True)
