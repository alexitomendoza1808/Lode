# detalle.py <pintado.npz> <ref.png> <salida.npz> <vista.png> : casa la foto de referencia con el cuerpo (frente y espalda) y saca de ella
# el relieve fino que la malla no tiene (venas, estrías, arrugas de la tela)
import sys,importlib,numpy as np,cv2; from orto import *; from scipy.interpolate import RBFInterpolator; import scipy.sparse as sp
D=np.load(sys.argv[1]); v=D['v'].astype(float); f=D['f'].astype(int); tela=D['tela']; g=cv2.imread(sys.argv[2],0).astype(np.float32)/255; M=importlib.import_module(sys.argv[5])
o={}; hojas=[]
def casa(c,H,W): # de píxel de la vista a píxel de la foto (puntos marcados a mano + deformación suave)
    C=np.array(M.CASA[c],float); src=np.stack(px(C[:,2]/100,C[:,3]/100),1); lin=np.c_[src,np.ones(len(src))]; T,*_=np.linalg.lstsq(lin,C[:,:2],rcond=None)
    yy,xx=np.mgrid[0:H,0:W]; g4=np.stack([xx[::4,::4].ravel(),yy[::4,::4].ravel()],1).astype(float)
    res=C[:,:2]-lin@T; rb=RBFInterpolator(src,res,kernel='thin_plate_spline',smoothing=60,degree=1); m0=(np.c_[g4,np.ones(len(g4))]@T+rb(g4)).reshape(xx[::4,::4].shape+(2,)).astype(np.float32)
    mp=cv2.resize(m0,(m0.shape[1]*4,m0.shape[0]*4),interpolation=cv2.INTER_LINEAR)[:H,:W]; mp+=np.float32([1.5*T[0,0],1.5*T[1,1]]); print(c,'resto afín',np.abs(res).mean().round(1)); return mp # centros de píxel
# borde de la tela: cerca del límite de la malla manda la foto (tela oscura / piel clara) en las cajas FOTO (vista, |x| máximo, y mínima, y máxima); queda como campo suave (0,5 = borde)
E_=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0); n_=len(v); W_=sp.coo_matrix((np.ones(len(E_)),(E_[:,0],E_[:,1])),shape=(n_,n_)); W_=(W_+W_.T).tocsr(); W_=sp.diags(1/np.asarray(W_.sum(1)).ravel())@W_
def difunde(x,k):
    for _ in range(k): x=W_@x
    return x
t0=(tela>.5).astype(float); banda=difunde(t0,90); banda=(banda>.012)&(banda<.988); voto=np.zeros(n_); peso=np.zeros(n_); VI={}
for c,az,(x0,x1) in (('f',0,(0,430)),('b',180,(434,864))):
    ok,N,vi,z=vista(v,f,az); H,W=ok.shape; mp=casa(c,H,W); VI[c]=(ok,N,vi,z,mp); r=cv2.remap(cv2.GaussianBlur(g[:,x0:x1],(0,0),.7),mp[...,0],mp[...,1],cv2.INTER_LINEAR)
    s_=1 if az==0 else -1; X,Y=px(s_*v[:,0],v[:,1]); Z=s_*v[:,2]; Xi,Yi=np.clip(X.astype(int),0,W-1),np.clip(Y.astype(int),0,H-1); ve=ok[Yi,Xi]&(np.abs(z[Yi,Xi]-Z)<.012); w=np.clip((N[Yi,Xi,2]-.3)/.3,0,1)*ve
    w=w*np.max([np.clip(np.minimum.reduce([a1-np.abs(v[:,0])*100,v[:,1]*100-b0,b1-v[:,1]*100])/1.5,0,1) for c_,a1,b0,b1 in getattr(M,'FOTO',[]) if c_==c]+[np.zeros(n_)],axis=0) # solo donde se pide
    oscuro=1/(1+np.exp((r[Yi,Xi]-getattr(M,'UMBRAL',.17))/.02)); voto+=w*oscuro; peso+=w
k_=np.clip(peso,0,1)*banda*(D['brazo']<.02); t1=t0*(1-k_)+k_*voto/np.maximum(peso,1e-6); S=difunde(t1,14); S=difunde((S>.5).astype(float),16); o['telaS']=S.astype(np.float32); tela=(S>.5).astype(np.float32)
for c,az,(x0,x1) in (('f',0,(0,430)),('b',180,(434,864))):
    ok,N,vi,z,_=VI[c]; H,W=ok.shape; a=g[:,x0:x1]; m=cv2.imread(sys.argv[2].replace('ref_','mask_').replace('.png',c+'.png'),0)>127
    
    q=np.clip(luz(N,ok),0,1.2)**.8; q=q*np.where(tela[vi]>.5,.35,.9)*ok
    mp=flujo=VI[c][4]
    r=lambda u:cv2.remap(u,mp[...,0],mp[...,1],cv2.INTER_CUBIC)
    rw=np.clip(r(a),0,1); mw=np.clip(r(m.astype(np.float32)),0,1)
    val=np.clip(cv2.GaussianBlur((mw>.9).astype(np.float32)*ok,(0,0),1.2)*2-1,0,1)
    L=np.log(np.clip(rw,0,1)+.02); 
    def paso_alto(I,s,masc):
        w=cv2.GaussianBlur(masc,(0,0),s)+1e-4; return (I-cv2.GaussianBlur(I*masc,(0,0),s)/w)*masc
    piel=((tela[vi]<.5)&ok&(rw>.03)).astype(np.float32); piel=cv2.erode(piel,np.ones((3,3)))*val
    fino=paso_alto(L,3.2,piel); medio=paso_alto(L,20,piel)
    te=((tela[vi]>.5)&ok&(rw<.25)).astype(np.float32); te=cv2.erode(te,np.ones((3,3))); ftela=paso_alto(L,6,te)
    # el sombreado que la malla ya tiene no se repite: se resta su propio paso alto
    Lm=np.log(np.clip(q,0,2)+.05); medio_m=paso_alto(Lm,20,piel); med=np.clip(medio-.55*medio_m,-.9,.7)
    alt=np.clip(fino,-.35,.35)*1.+np.clip(paso_alto(L,9,piel)-.8*paso_alto(Lm,9,piel),-.5,.5)*.35+np.clip(ftela,-.3,.3)*.6
    o[c+'_alt']=alt.astype(np.float32); o[c+'_med']=(med*piel+np.clip(ftela,-.4,.4)*te).astype(np.float32); o[c+'_z']=np.where(ok,z,-9).astype(np.float32); o[c+'_flujo']=flujo; o[c+'_ref']=rw.astype(np.float32); print(c,'iou',(ok&(mw>.5)).sum()/(ok|(mw>.5)).sum())
    hojas+= [np.clip(rw**.5,0,1),np.clip(q,0,1),np.clip(alt*1.2+.5,0,1)*ok,np.clip(.6*rw**.5+.4*q,0,1)]
np.savez(sys.argv[3],**o); print('tela',S.mean().round(3)); cv2.imwrite(sys.argv[4],(np.hstack(hojas)*255).astype('uint8'))
