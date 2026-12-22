# hornear.py <h|m> : correcciones de cada clave → corr/<av>.npz (índices, deltas de posición y de normal por región)
exec(open('corr/hombro_sim.py').read().split("\nif __name__")[0])
import copy
NUL={'abajo':[.08,-1,0],'lat45':[1,-1,.05],'fre45':[.15,-.7,.7],'ext':[.3,-.8,-.6],'atras':[.1,-.35,-.93],'cruzb':[-.5,-.65,.55]}
CLAVES=['lat90','lat135','arriba','fre90','fre135','dia90','atr90','cruz']
Sx=np.diag([-1.,1,1,1])
def espejo(av):   # el mismo cuerpo visto en un espejo: el lado derecho se calcula como si fuera el izquierdo
    b=copy.copy(av); b.mallas=[]
    for o in av.mallas:
        m=copy.copy(o); m.P=o.P*[-1,1,1]; m.N=o.N*[-1,1,1]; m.F=o.F[:,[0,2,1]]; m.mw,m.b,m.bi=[Sx@M@Sx for M in (o.mw,o.b,o.bi)]; m.inv=[Sx@M@Sx for M in o.inv]; sw=lambda h:('Right'+h[4:] if h.startswith('Left') else 'Left'+h[5:] if h.startswith('Right') else h); m.h=[sw(h) for h in o.h]; m.padre=[sw(h) for h in o.padre]
        for q in ('so','A','cu','n'): m.__dict__.pop(q,None)
        b.mallas.append(m)
    return b
def normalSuave(o,Y,so):
    n=np.cross(Y[o.F[:,1]]-Y[o.F[:,0]],Y[o.F[:,2]]-Y[o.F[:,0]]); N=np.zeros((so.max()+1,3)); [np.add.at(N,so[o.F[:,k]],n) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; return N[so]
def giroA(a,b):   # matrices que llevan cada a (n,3) a b
    c=np.cross(a,b); d=(a*b).sum(1); K=np.zeros((len(a),3,3)); K[:,0,1],K[:,0,2],K[:,1,0],K[:,1,2],K[:,2,0],K[:,2,1]=-c[:,2],c[:,1],c[:,2],-c[:,0],-c[:,1],c[:,0]; return np.eye(3)+K+K@K/np.maximum(1+d,.05)[:,None,None]
def deltas(o,X,L,Y):   # posición y normal en reposo que, con la piel de siempre, dan la forma Y
    Li=np.linalg.inv(L); dp=np.einsum('nij,nj->ni',Li,Y-X); so=np.unique(np.round(o.P,5),axis=0,return_inverse=True)[1].ravel(); ga=normalSuave(o,X,so); gb=normalSuave(o,Y,so)
    n0=np.einsum('nij,nj->ni',L,o.N); n0/=np.linalg.norm(n0,axis=1)[:,None]; n1=np.einsum('nij,nj->ni',giroA(ga,gb),n0)   # la normal guardada gira lo mismo que la de la superficie
    m=np.einsum('nij,nj->ni',np.linalg.inv(L),n1); m/=np.linalg.norm(m,axis=1)[:,None]; return dp,m-o.N/np.linalg.norm(o.N,axis=1)[:,None]
def hombros(f,claves=CLAVES):
    s=Sim(f).armar(); av=s.av; out=[]; Z={k:np.load(f'corr/res/{f}_{k}.npz')['x'] for k in claves}
    for lado in (0,1):
        if lado: s.av=espejo(av); s.o=s.av.mallas[0]; s.J={h:(np.linalg.inv(i))[:3,3] for h,i in zip(s.o.h,s.o.inv)}; s.hC=hijos(s.o,'LeftShoulder'); s.hB=hijos(s.o,'LeftArm')|{'LeftArmSinGiro'}; G=s.giros(A0)[0]; s.X=[piel(o,G) for o in s.av.mallas]
        reg=[[] for _ in s.av.mallas]
        for k in claves:
            for i,(o,(X,L,Y,m)) in enumerate(zip(s.av.mallas,s.metas(k,CL[k],Z[k]))):
                dp,dn=deltas(o,X,L,Y); sg=np.array([-1,1,1]) if lado else 1; reg[i].append((dp*sg,dn*sg))
        out.append(reg)
    return av,out
if __name__=='__main__':
    f=sys.argv[1]; av,H=hombros(f); r={}
    for i,o in enumerate(av.mallas):
        for l in (0,1): r[f'hombro_{i}_{l}_p']=np.stack([a for a,_ in H[l][i]],1).astype(np.float32); r[f'hombro_{i}_{l}_n']=np.stack([b for _,b in H[l][i]],1).astype(np.float32)
        r[f'base_{i}']=o.d0.astype(np.float32); P1=o.P; P0=o.P-o.d0; so=np.unique(np.round(P0,5),axis=0,return_inverse=True)[1].ravel(); n=np.einsum('nij,nj->ni',giroA(normalSuave(o,P0,so),normalSuave(o,P1,so)),o.N); r[f'baseN_{i}']=(n-o.N).astype(np.float32)
    np.savez(f'corr/{f}_hombro.npz',**r)
    for l in (0,1): d=np.linalg.norm(r[f'hombro_0_{l}_p'],axis=2); print(f,'lado',l,'vértices',(d.max(1)>3e-4).sum(),'máx cm por clave',(100*d.max(0)).round(1), 'simetría ok')
