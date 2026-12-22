# ver_c.py <h|m> <claves> <salida> : cadera en postura simétrica, antes y después (atrás, lado, atrás-abajo)
exec(open('corr/cadera_sim.py').read().split("\nif __name__")[0]); from dib import *
import copy
h_=open('corr/hornear.py').read(); exec(h_[h_.index('Sx=np.diag'):h_.index('def normalSuave')])
f=sys.argv[1]; s=Cad(f).armar(); fil=[]; e=Cad(f); e.av=espejo(s.av); e.o=e.av.mallas[0]; e.J={h:np.linalg.inv(i)[:3,3] for h,i in zip(e.o.h,e.o.inv)}; e.preparar_lado(); G=e.giros(B0); e.B0=G[2]; e.X=[piel(o,G[0]) for o in e.av.mallas]; e.g=s.g; e.zz=s.zz; e.Ja=e.J['LeftUpLeg']; e.Ea=(e.B0@np.r_[e.J['LeftLeg'],1])[:3]
for k in sys.argv[2].split(','):
    x=np.load(f'corr/res/{f}_{k}.npz')['x']; par=[[],[]]; a=s.metas(k,CK[k],x); b=e.metas(k,CK[k],x); GL=s.giros(CK[k])[0]; Gm=e.giros(CK[k])[0]; GG=dict(GL)
    for h,M in Gm.items(): GG['Right'+h[4:]]=Sx@M@Sx
    for i,o in enumerate(s.av.mallas):
        X=piel(o,GG); d=np.linalg.inv(a[i][1]); D=np.einsum('nij,nj->ni',d,a[i][2]-a[i][0])+np.einsum('nij,nj->ni',np.linalg.inv(b[i][1]),b[i][2]-b[i][0])*[-1,1,1]
        P0=o.P; o.P=P0+D; Y=piel(o,GG); o.P=P0; so=soldar(o.P); c=np.array([.93,.92,.9] if i==0 else [.45,.47,.52])
        F=o.F
        if '_ropa' in o.at: F=F[(o.at['_ropa'][F,0]<=.015).any(1)]
        for j,q in enumerate((X,Y)): par[j].append((q,F,normales(q,o.F,so),c))
    ce=np.array([0,s.Ja[1]-.03,0])
    for az,el in ((180,3),(100,5),(155,-30)):
        for j in (0,1): fil.append((dibujar(par[j],ce,az,el,.62),f'{k} {["antes","despues"][j]}'))
hoja(fil,sys.argv[3],6)
