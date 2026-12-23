# forma.py <pintado.npz> <forma_h|forma_m> [vista.png] : endereza la postura y da forma al cuerpo ya pintado.
# Guarda la posición original en v0: hornea.py busca ahí el relieve de la foto, así zonas, tela y relieve siguen a la forma nueva.
import sys,importlib,json,numpy as np,cv2,scipy.sparse as sp; from scipy.interpolate import PchipInterpolator as Pc; from orto import *
D=dict(np.load(sys.argv[1])); v0=(D['v0'] if 'v0' in D else D['v']).astype(float); f=D['f'].astype(int); M=importlib.import_module(sys.argv[2]); n=len(v0)
def c(pts): # curva suave por alturas (sin quiebros)
    g=np.linspace(-1.3,1.3,2601); q=Pc(*zip(*pts))(np.clip(g,pts[0][0],pts[-1][0])); k=np.exp(-.5*(np.arange(-60,61)/16)**2); q=np.convolve(np.pad(q,60,mode='edge'),k/k.sum(),'valid'); return lambda y:np.interp(y,g,q)
def pesos(v,f): # vecinos con peso por cotangentes: alisa sin mover los puntos a lo largo de la superficie (no deja ondas)
    r=[];c=[];w=[]
    for i,j,k in ((0,1,2),(1,2,0),(2,0,1)):
        a,b=v[f[:,i]]-v[f[:,k]],v[f[:,j]]-v[f[:,k]]; q=np.clip((a*b).sum(1)/(np.linalg.norm(np.cross(a,b),axis=1)+1e-12),.02,8); r+=[f[:,i],f[:,j]]; c+=[f[:,j],f[:,i]]; w+=[q,q]
    W=sp.coo_matrix((np.concatenate(w),(np.concatenate(r),np.concatenate(c))),shape=(len(v),len(v))).tocsr(); return sp.diags(1/np.asarray(W.sum(1)).ravel())@W
W=pesos(v0,f)
def difunde(x,k):
    for _ in range(k): x=W@x
    return x
v=v0.copy(); b=difunde(D['brazo'].astype(float),20); t=1-b; s=np.sign(v0[:,0])
# zonas que se suavizan (rodillas…): (|x| centro, y, z, radios, vueltas, fuerza)
for (cx,cy,cz,rx,ry,rz,k,fu) in getattr(M,'SUAVE',[]):
    d=((np.abs(v0[:,0])-cx)/rx)**2+((v0[:,1]-cy)/ry)**2+((v0[:,2]-cz)/rz)**2; m=fu*np.exp(-d**2)[:,None]; v=v*(1-m)+difunde(v,k)*m
x,y,z=v.T.copy(); ax=np.abs(x)
pierna=np.clip((M.INGLE-y)/.10,0,1); pierna=pierna*pierna*(3-2*pierna)
# --- piernas: grosor alrededor de su eje y ángulo hacia dentro
if hasattr(M,'EJE'):
    ex,ez=c(M.EJE)(y),c(M.EJEZ)(y); g,gz=c(M.GRUESO)(y),c(M.GRUESOZ)(y); dx=ax-ex; dz=z-ez
    fuera=np.where(dx>0,c(M.FUERA)(y),0.) # curva de la cara externa (cadera → muslo)
    x=x+s*t*pierna*(dx*(g-1)+c(M.CIERRA)(y)+fuera*np.clip(dx/.09,0,1)); z=z+t*pierna*(dz*(gz-1)); ax=np.abs(x)
# --- tronco: ancho, y fondo por delante y por detrás de su eje
q=t*(1-pierna); ez=M.CENTRO; de=z-ez; esc=np.where(de>0,c(M.DELANTE)(y),c(M.DETRAS)(y)); esc=1+(esc-1)*np.clip(np.abs(de)/.03,0,1)
an=c(M.ANCHO)(y); hx=M.HOMBROX; x=x+q*x*(an-1)+b*s*hx*(c(M.ANCHO)(M.HOMBROY)-1); z=z+q*de*(esc-1)
# --- bultos suaves (pecho, glúteos): empuje en una dirección con caída gaussiana
for (cx,cy,cz,rx,ry,rz,px_,py_,pz_) in getattr(M,'BULTOS',[]):
    d=((ax-cx)/rx)**2+((v0[:,1]-cy)/ry)**2+((z-cz)/rz)**2; m=np.exp(-d)*t; x=x+s*m*px_; y=y+m*py_; z=z+m*pz_
# --- columna: cada altura se desplaza y se inclina con la curva nueva (la cabeza va rígida)
Z=c(M.COLUMNA); h=1e-3; yy=y.copy(); inc=(Z(np.minimum(yy,M.CABEZA)+h)-Z(np.minimum(yy,M.CABEZA)-h))/(2*h); inc=np.where(yy>M.CABEZA,0,inc)
dz=Z(yy); z=z+t*dz+b*Z(M.HOMBROY); y=y-t*inc*(z-M.CENTRO)*M.INCLINA
g=getattr(M,'CABECEO',0)*np.clip((v0[:,1]-M.CUELLO)/.08,0,1); cz_=v0[v0[:,1]>.8,2].mean()+Z(1.); y1=y-M.CUELLO; z1=z-cz_; y=M.CUELLO+np.cos(g)*y1-np.sin(g)*z1; z=cz_+np.sin(g)*y1+np.cos(g)*z1
y=y+t*c(M.ALTO)(v0[:,1]) if hasattr(M,'ALTO') else y
if getattr(M,'BRAZO_G',1)!=1: # grosor alrededor del eje del brazo
    m_=(b>.5)&(v0[:,0]>0); ys=np.arange(v0[m_,1].min()+.01,.46,.02); ej=np.array([[(lambda p:[(p[:,0].min()+p[:,0].max())/2,(p[:,2].min()+p[:,2].max())/2])(np.c_[np.abs(x),y,z][m_&(np.abs(v0[:,1]-q_)<.012)]) for q_ in ys]])[0]; ex=np.interp(v0[:,1],ys,cv2.GaussianBlur(ej[:,:1].astype(np.float32),(1,5),1.2)[:,0]); ez=np.interp(v0[:,1],ys,cv2.GaussianBlur(ej[:,1:].astype(np.float32),(1,5),1.2)[:,0])
    k_=b*(c(M.BRAZO_G)(v0[:,1])-1); x=x+s*k_*(np.abs(x)-ex); z=z+k_*(z-ez)
# --- brazos: giran en el hombro (hacia atrás/adelante y hacia fuera) y adelgazan
a=np.radians(M.BRAZO_Z)*b; hy=M.HOMBROY; hz=M.HOMBROZ+Z(hy); y1=y-hy; z1=z-hz; y=hy+np.cos(a)*y1+np.sin(a)*z1; z=hz+np.sin(a)*y1+np.cos(a)*z1
a=np.radians(M.BRAZO_X)*b*s; hx2=s*hx*float(c(M.ANCHO)(hy)); y1=y-hy; x1=x-hx2; y=hy+np.cos(a)*y1+np.sin(a)*x1; x=hx2-np.sin(a)*y1+np.cos(a)*x1
v=np.stack([x,y,z],1)
v[:,1]-=(v[:,1].max()+v[:,1].min())/2; k=.95/v[:,1].max(); v*=k
D['rel']=c(M.RELIEVE)(v0[:,1]).astype(np.float32)*(1-b*(1-getattr(M,'RELIEVE_BRAZO',1))) if hasattr(M,'RELIEVE') else np.ones(n,np.float32); D['v0']=v0.astype(np.float32); D['v']=v.astype(np.float32); D['b_']=b.astype(np.float32); K=json.loads(str(D['k'])); K['hombroX']=round(hx*float(c(M.ANCHO)(hy)),3); D['k']=json.dumps(K); np.savez(sys.argv[1],**D); print('forma: desplazamiento máx',np.abs(v-v0).max(0).round(3),K)
if len(sys.argv)>3:
    F=[]
    for w in ([v0,v] if '2' in sys.argv[4:] else [v]):
        for az in (0,40,90,180): ok,N,vi,_=vista(w,f,az); te=D['tela'][vi]>.5; F.append(luz(N,ok)*np.where(te,.45,1))
    o=np.hstack([i[:,40:-40] for i in F]); o=np.clip(o*255,0,255).astype('uint8')
    if '2' in sys.argv[4:]: h_=o.shape[1]//2; o=np.vstack([o[:,:h_],o[:,h_:]])
    cv2.imwrite(sys.argv[3],o)
