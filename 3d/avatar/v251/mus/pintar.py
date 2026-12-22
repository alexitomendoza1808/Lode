# pintar.py <h|m> [lado=4096]: pinta la musculatura (referencia de Alejandro) sobre el atlas UV → mus/<f>_pintura.png (RGB), mus/<f>_id.png (id de músculo), mus/<f>_dist.png
exec(open('mus/partir.py').read().split("\nif __name__")[0]); import time; import scipy.sparse.csgraph; from PIL import Image; from scipy.sparse.linalg import splu
f=sys.argv[1]; TX=int(sys.argv[2]) if len(sys.argv)>2 else 4096; SOLO=sys.argv[3].split(',') if len(sys.argv)>3 else None; t0=time.time(); MM=1000/1.1 if f=='h' else 1000/1.17
dice=lambda *a:print(f'[{time.time()-t0:5.1f}s]',*a,flush=True)
IDS=['']+json.load(open('__LODE__/3d/avatar/musculos.config.json'))['ids'][1:]+['tibial','cuello']
o=carga(f); G=fina(o); P,N,F=G['P'],G['N'],G['F']; n=len(P); cab=HOMBRE if f=='h' else MUJER; et,D,sem,E=reparte(f,cab,G); nk=len(et); dice('zonas',nk)
base=[e[0].split('·')[0] for e in et]; crema=np.array([bool(e[2].get('c')) for e in et]); piel=base.index('piel')
Ad=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); W=sp.diags(1/np.maximum(np.asarray(Ad.sum(1)).ravel(),1))@Ad; W=(W*.5+sp.identity(n)*.5).tocsr().astype(np.float32)
D=np.minimum(D,.6).astype(np.float32).T
def suaviza(X,k):
    for _ in range(k): X=W@X
    return X
D=suaviza(D,22); lab=D.argmin(1)
# bloques del recto abdominal: esquinas redondeadas
for k in range(nk):
    if et[k][2].get('bloque'):
        pass
D[G['lisa']]=.6; D[G['lisa'],piel]=0; D=suaviza(D,5); lab=D.argmin(1); dice('límites')
# distancia al límite más cercano (mm), con signo por zona
a,b=E[lab[E[:,0]]!=lab[E[:,1]]].T; la,lb=lab[a],lab[b]; ga=D[a,lb]-D[a,la]; gb=D[b,la]-D[b,lb]; t=(ga/np.maximum(ga+gb,1e-9))[:,None]; Q=P[a]*(1-t)+P[b]*t; tq=cKDTree(Q); dv=tq.query(P)[0]*MM; dv=suaviza(dv.astype(np.float32),1)
# por zona: v (−1…1 de lado a lado) y u (0 origen → 1 inserción): armónicas, así las fibras siguen la forma de cada cabeza y convergen en el tendón
ii_,jj_,ww=[],[],[]
for a0,b0,c0_ in ((0,1,2),(1,2,0),(2,0,1)):
    p0,p1,p2=P[F[:,a0]],P[F[:,b0]],P[F[:,c0_]]; e1,e2=p0-p2,p1-p2; ct=(e1*e2).sum(1)/(np.linalg.norm(np.cross(e1,e2),axis=1)+1e-12); ii_.append(F[:,a0]); jj_.append(F[:,b0]); ww.append(np.clip(ct,-1.5,8)/2)
ii_,jj_,ww=map(np.concatenate,(ii_,jj_,ww)); X_=G['X']; Ws=sp.coo_matrix((np.r_[ww,ww,np.ones(2*len(X_))],(np.r_[ii_,jj_,X_[:,0],X_[:,1]],np.r_[jj_,ii_,X_[:,1],X_[:,0]])),shape=(n,n)).tocsr(); Ws.data=np.maximum(Ws.data,.02); U=np.zeros((nk,n),np.float32); V=np.zeros((nk,n),np.float32); LAR=np.zeros(nk); ANC=np.zeros(nk)
def campo(ii,dirich,val):   # ii vértices (zona + anillo); dirich máscara
    A=Ws[ii][:,ii]; L=sp.diags(np.asarray(A.sum(1)).ravel()+1e-9)-A; x=np.zeros(len(ii)); x[dirich]=val[dirich]; li=~dirich
    if li.sum()==0: return x
    x[li]=splu((L[li][:,li]+sp.identity(li.sum())*1e-9).tocsc()).solve(-(L[li][:,dirich]@x[dirich])); return x
for k in range(nk):
    if k==piel: continue
    den=np.where(lab==k)[0]
    if len(den)<4: dice('zona vacía',et[k][0]); continue
    an=np.setdiff1d(np.unique(Ad[den].indices),den); ii=np.r_[den,an]; R=P[sem[k]]
    if et[k][2].get('eje'): R=R[:len(R)//2]
    seg=[s for s in [c for c in cab if c[0]==base[k]][0][3]]; np1=0
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R,axis=0),axis=1))]; m=np.r_[True,np.diff(s)>1e-5]; R=R[m]
    if base[k] in ('dorsal','vasto_ext','gluteo_may','rotula'):    # el segundo trazo solo da superficie: la dirección es la del primero
        j=np.argmax(np.linalg.norm(np.diff(R,axis=0),axis=1)); R=R[:j+1] if j>3 else R
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R,axis=0),axis=1))]; LAR[k]=s[-1]*MM; tg=np.gradient(R,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]+1e-9; m0=max(2,len(R)//6); t0_=R[0]-R[m0]; t0_/=np.linalg.norm(t0_); t1_=R[-1]-R[-1-m0]; t1_/=np.linalg.norm(t1_)
    B=P[an]; j=cKDTree(R).query(B)[1]; r=B-R[j]; lado=np.sign((np.cross(N[an],tg[j])*r).sum(1)); rn=np.linalg.norm(r,axis=1)+1e-9
    lado=lado*(-1 if et[k][0].endswith('·R') else 1); c0=(j<=1)&((B-R[0])@t0_>.62*rn); c1=(j>=len(R)-2)&((B-R[-1])@t1_>.62*rn)
    val=np.r_[np.zeros(len(den)),lado]; di=np.r_[np.zeros(len(den),bool),~(c0|c1)]; 
    if di.sum()<4 or len(np.unique(val[di]))<2: di=np.r_[np.zeros(len(den),bool),np.ones(len(an),bool)]
    v=campo(ii,di,val); V[k,ii]=np.clip(v,-1,1)
    if c0.sum()>1 and c1.sum()>1: u=campo(ii,np.r_[np.zeros(len(den),bool),c0|c1],np.r_[np.zeros(len(den)),c1.astype(float)])
    else: u=np.clip(s[cKDTree(R).query(P[ii])[1]]/s[-1],0,1)
    sc=np.clip(s[cKDTree(R).query(P[ii])[1]]/s[-1],0,1); nc,cc=sp.csgraph.connected_components(Ad[ii][:,ii],directed=False); c_0=np.r_[np.zeros(len(den),bool),c0]; c_1=np.r_[np.zeros(len(den),bool),c1]
    for q in range(nc):
        w_=cc==q
        if not (c_0[w_].any() and c_1[w_].any()): u[w_]=sc[w_]
    U[k,ii]=u; ANC[k]=np.median(dv[den])*4 if len(den) else 0
dice('fibras')
# atlas UV → triángulo y baricéntricas
uv=o.uv*TX; Fo=o.F; tri=np.full((TX,TX),-1,np.int32); ba=np.zeros((TX,TX,2),np.float32); c=uv[Fo]
mn=np.floor(c.min(1)-1).astype(int).clip(0,TX-1); mx=np.ceil(c.max(1)+1).astype(int).clip(0,TX-1); d0=c[:,1]-c[:,0]; d1=c[:,2]-c[:,0]; det=d0[:,0]*d1[:,1]-d0[:,1]*d1[:,0]
for i in np.where(np.abs(det)>1e-9)[0]:
    x=np.arange(mn[i,0],mx[i,0]+1)+.5; y=np.arange(mn[i,1],mx[i,1]+1)+.5; X=x[None]-c[i,0,0]; Y=y[:,None]-c[i,0,1]; b1=(X*d1[i,1]-Y*d1[i,0])/det[i]; b2=(d0[i,0]*Y-d0[i,1]*X)/det[i]; m=(b1>-.02)&(b2>-.02)&(b1+b2<1.02)
    s_=np.s_[mn[i,1]:mx[i,1]+1,mn[i,0]:mx[i,0]+1]; T_=tri[s_]; w=m&((T_<0)|((b1>=0)&(b2>=0)&(b1+b2<=1))); T_[w]=i; ba[s_][w]=np.stack([b1,b2],-1)[w]
yy,xx=np.where(tri>=0); T=tri[yy,xx]; b=np.c_[1-ba[yy,xx].sum(1),ba[yy,xx]].astype(np.float32); dice('atlas',len(T),'texeles')
# al subtriángulo de la malla fina (dos divisiones por la mitad)
ok=np.full(len(Fo),-1,np.int64); ko=np.round(o.P,5); iv=np.unique(ko,axis=0,return_inverse=True)[1].ravel()[Fo]; g=(iv[:,0]!=iv[:,1])&(iv[:,1]!=iv[:,2])&(iv[:,0]!=iv[:,2]); ok[g]=np.arange(g.sum()); q=ok[T]; m=q>=0; q,b,yy,xx=q[m],b[m],yy[m],xx[m]; nn=g.sum()
for _ in range(2):
    h=np.argmax(b,1); gr=b[np.arange(len(b)),h]>=.5; h=np.where(gr,h,3); nb=np.empty_like(b)
    for k_,fn in ((0,lambda b:np.c_[2*b[:,0]-1,2*b[:,1],2*b[:,2]]),(1,lambda b:np.c_[2*b[:,0],2*b[:,1]-1,2*b[:,2]]),(2,lambda b:np.c_[2*b[:,0],2*b[:,1],2*b[:,2]-1]),(3,lambda b:np.c_[b[:,0]+b[:,1]-b[:,2],b[:,1]+b[:,2]-b[:,0],b[:,2]+b[:,0]-b[:,1]])):
        w=h==k_; nb[w]=fn(b[w])
    q=q+h*nn; b=nb; nn*=4
b=np.clip(b,0,1); b/=b.sum(1)[:,None]; Fq=F[q]; I=lambda A:np.einsum('ij,ij->i',b,A[Fq])
cand=lab[Fq]; fi=np.stack([np.einsum('ij,ij->i',b,D[Fq,cand[:,[j]]]) for j in range(3)],1); K=cand[np.arange(len(cand)),fi.argmin(1)]; dice('etiquetas')
# ── pintura ──
TAB=np.random.default_rng(7).random((512,512)).astype(np.float32)
def ruido(x,y,s=0):
    x=x+s*37.31; y=y+s*17.77; xi=np.floor(x).astype(np.int64); yi=np.floor(y).astype(np.int64); fx,fy=x-xi,y-yi; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); g=lambda a,b:TAB[(a)%512,(b)%512]
    return ((g(xi,yi)*(1-fx)+g(xi+1,yi)*fx)*(1-fy)+(g(xi,yi+1)*(1-fx)+g(xi+1,yi+1)*fx)*fy)*2-1
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1)); mez=lambda a,b,t:a+(b-a)*t[:,None]
RAMPA=np.array([(0,104,20,12),(.16,150,38,22),(.36,192,62,36),(.55,222,92,54),(.74,238,130,82),(.90,248,172,122),(1,253,208,164)],float)
def color(t): t=np.clip(t,0,1); return np.stack([np.interp(t,RAMPA[:,0],RAMPA[:,k]) for k in (1,2,3)],1)
CRE=np.array([230,206,192.]); CRS=np.array([192,146,128.]); AMB=np.array([232,194,134.]); AMS=np.array([196,142,90.]); PIE=np.array([206,206,210.])
img=np.zeros((TX,TX,3),np.float32); ide=np.zeros((TX,TX),np.uint8); dis=np.zeros((TX,TX),np.float32)
orden=np.argsort(K,kind='stable'); Ks=K[orden]; ini=np.searchsorted(Ks,np.arange(nk)); fin_=np.searchsorted(Ks,np.arange(nk),side='right'); mus=np.where(~crema)[0]
# distancia de cada vértice al hueso/tendón y a otro músculo por separado
cr_v=crema[lab]; pass
tmc=cKDTree(Q[(crema[la]!=crema[lb])]); dvc=(tmc.query(P,distance_upper_bound=.05)[0]*MM).clip(0,40).astype(np.float32); blo=np.array([bool(e[2].get('bloque')) for e in et]); gru=np.array([next((i+1 for i,g_ in enumerate(SUAVE) if b in g_),-1-j) for j,b in enumerate(base)]); lad=np.array([e[0][-1] for e in et]); sua=(gru[la]==gru[lb])&(lad[la]==lad[lb]); dvs=(cKDTree(Q[sua]).query(P,distance_upper_bound=.05)[0]*MM).clip(0,40).astype(np.float32); mmQ=Q[(~crema[la])&(~crema[lb])&(la!=piel)&(lb!=piel)&~(blo[la]&blo[lb])&~sua]; dvp=(cKDTree(Q[(la==piel)|(lb==piel)]).query(P,distance_upper_bound=.05)[0]*MM).clip(0,40).astype(np.float32); dvm=(cKDTree(mmQ).query(P,distance_upper_bound=.05)[0]*MM).clip(0,40).astype(np.float32)
# id de los tendones: el del músculo más cercano
idk=np.array([IDS.index(e[1]) for e in et]); Dm=D.copy(); Dm[:,crema]=9; Dm[:,piel]=9; vecino=Dm.argmin(1); FI=FIN[f]
for k in range(nk):
    w=orden[ini[k]:fin_[k]]
    if len(w)==0: continue
    B=b[w]; fq=Fq[w]; J=lambda A:np.einsum('ij,ij->i',B,A[fq]); sg=np.where(lab==k,1,-1); d=np.maximum(np.einsum('ij,ij->i',B,(dv*sg)[fq]),0)
    PX=np.einsum('ij,ijk->ik',B,P[fq]); 
    if k==piel: col=np.repeat(PIE[None],len(w),0); idt=np.zeros(len(w),int)
    else:
        u=J(U[k]); v=J(V[k]); L=max(LAR[k],12.); an=max(ANC[k],6.); nom=base[k]; op=et[k][2]; sd=(hash(nom)%97)+(0 if k%2 else 0); x=v*an*.5; y=u*L; pen=PEN.get(nom,0); xf=x+pen*np.sqrt(x*x+9)*0+pen*y*np.sign(x)*ss(0,4,np.abs(x))*0
        if pen: xf=np.abs(x)-pen*y; xf=np.where(x<0,xf+61.7,xf)
        if nom in INC: xf=x+INC[nom]*y
        hx=ruido(xf/26,y/110,sd+9)*1.0; xf=xf+hx      # ondulación suave del haz
        f1=ruido(xf/1.05,y/38,sd); f2=ruido(xf/2.3,y/55,sd+1); f3=ruido(xf/6.5,y/90,sd+2); hz=ruido(xf/16,y/140,sd+3)
        if crema[k]:
            amb=op.get('ambar',0); cu=np.sqrt(np.clip(1-(1-np.clip(d/max(3.,min(an*.45,14)),0,1))**2,0,1)); val=np.clip(.38+.62*cu+.10*f1+.12*f2+.08*f3,0,1.1); ca,cb=(AMS,AMB) if amb else (CRS,CRE); col=mez(np.repeat(ca[None],len(w),0),cb,np.clip(val,0,1))
            if nom=='fascia': col=col*.4+np.array([226,196,186.])*(.90+.08*f2+.06*f1)[:,None]*.6
            if nom=='raquis': col=col+np.exp(-(PX[:,0]*MM/2.2)**2)[:,None]*10
            if nom=='banda_it': col=mez(color(.40+.12*f1+.10*f2),col,np.clip(.42*ss(0,5,d)+.10*f2,0,1))
            if nom=='popliteo': so=np.exp(-d/2.2)*.8; col=col*(1-so)[:,None]+np.array([96,24,14.])*so[:,None]
            cv=vecino[fq]; fi_=np.stack([np.einsum('ij,ij->i',B,Dm[fq,cv[:,[j]]]) for j in range(3)],1); idt=idk[cv[np.arange(len(w)),fi_.argmin(1)]]
            if nom=='fascia': idt[:]=IDS.index('dorsal')
        else:
            lib=J(dvm); lc=J(dvc); med=max(5.,min(an*.42,20.)); cup=np.sqrt(np.clip(1-(1-np.clip(d/med,0,1))**2,0,1)); te=TEN.get(nom,(0,0))
            brillo=np.exp(-((v+.12)/.46)**2)*np.exp(-((u-.46)/.30)**2)
            val=.16+.36*cup+.15*f1*(.5+.5*cup)+.10*f2+.055*f3+.04*hz+.27*brillo*(1+.30*f2+.35*f1)
            surco=ss(.55,.95,-hz*.8-f3*.25)*.10; val=val-surco*cup                       # haces dentro de la cabeza
            col=color(val)
            if op.get('bloque'): # bloque del abdomen: caja redondeada; alrededor, la fascia crema
                bx=BLO[f][nom]; X_=np.abs(PX[:,0]); tY=np.clip((PX[:,1]-bx[3])/(bx[4]-bx[3]),0,1); xe=bx[2]+(bx[1]-bx[2])*tY; hx_=(xe-bx[0])/2; cx=bx[0]+hx_; hy_=(bx[4]-bx[3])/2; cy=(bx[3]+bx[4])/2; r_=bx[5]; qx=np.abs(X_-cx)-hx_+r_; qy=np.abs(PX[:,1]-cy)-hy_+r_
                dB=-(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r_)*MM; dB=dB+.35*f1; d=np.maximum(dB,0); vx=(X_-cx)/hx_; vy=(PX[:,1]-cy)/hy_
                cup=np.sqrt(np.clip(1-(1-np.clip(d/9.,0,1))**2,0,1)); g1=ruido(X_*MM/1.05,PX[:,1]*MM/40,sd); g2=ruido(X_*MM/2.4,PX[:,1]*MM/60,sd+1); g3=ruido(X_*MM/6.5,PX[:,1]*MM/90,sd+2)
                val=.14+.36*cup+.13*g1*(.5+.5*cup)+.12*g2+.08*g3+.25*np.exp(-((vx+.15)/.5)**2-((vy-.1)/.55)**2)*(1+.3*g2); som=np.exp(-d/1.6)*.35; col=color(val)*(1-som)[:,None]+np.array([120,30,16.])*som[:,None]
                fas=mez(np.repeat(CRS[None],len(w),0),CRE,np.clip(.55+.10*g2+.35*ss(0,5,-dB),0,1)); col=mez(fas,col,ss(-.9,.5,dB))
            else:
                # tendón: las fibras se van aclarando a crema, cada una a su altura
                jit=.5*f1+.7*f2+.5*f3; cre=np.zeros(len(w))
                for ex,dd in ((te[0],u),(te[1],1-u)):
                    if ex<=0: continue
                    z=dd/ex-1-jit*(.55 if ex<.2 else .35); cre=np.maximum(cre,(1-ss(-.45,.55,z))*(.94 if ex>.1 else .86))
                tc=CRE
                if nom=='recto': tc=AMB*.55+CRE*.45
                tn=tc*(.88+.10*np.clip(f1+.4,0,1)+.05*f2)[:,None]*(.80+.20*cup)[:,None]; col=mez(col,tn,np.clip(cre,0,1))
                # separación entre dos músculos: sombra fina a cada lado y un filo claro de fascia
                som=(np.exp(-lib/1.35)*.55+np.exp(-lib/4.5)*.15)*(1-.55*cre); oscuro=mez(np.repeat(np.array([[70,12,8.]]),len(w),0),np.array([132,72,54.]),cre); col=col*(1-som)[:,None]+oscuro*som[:,None]; filo=np.exp(-(lib/.5)**2)*.30*(1-cre); col=mez(col,np.array([246,184,146.]),filo)
                ls=J(dvs); som=(np.exp(-ls/1.3)*.34+np.exp(-ls/4.5)*.08)*(1-.6*cre); col=col*(1-som)[:,None]+oscuro*som[:,None]
                lado=ss(.55,.95,np.abs(v))*(1-.7*cre); som=np.exp(-lc/1.4)*.36*lado; col=col*(1-som)[:,None]+np.array([110,30,18.])*som[:,None]
            idt=np.full(len(w),idk[k])
        if not crema[k] and np.abs(PX[:,0]).min()<.03:
            nzz=np.einsum('ij,ij->i',B,N[fq][:,:,2]); 
            for tabla,sg_ in ((RAQ[f],-1),(EST[f],1)):
                ty,tw=np.array(tabla).T; hw=np.interp(PX[:,1],ty,tw,left=-9,right=-9); q_=ss(-2.2,1.6,hw-np.abs(PX[:,0])*MM+1.6*f1+1.4*f2)*ss(.05,.3,nzz*sg_); col=mez(col,CRE*(.93+.05*f2)[:,None],q_*.95)
        rx,ry,ra,rb=ROT[f]; er=np.hypot((np.abs(PX[:,0])-rx)/ra,(PX[:,1]-ry)/rb); nz=np.einsum('ij,ij->i',B,N[fq][:,:,2]); fr=ss(.1,.4,nz)*(er<2.2)
        if (fr>0).any():
            sr=(er-1)*ra*MM; col=mez(col,np.array([242,226,214.]),fr*(1-ss(.25,1.0,er))*.55); col=mez(col,np.array([150,108,96.]),fr*np.exp(-(sr/2.6)**2)*.38)
        if abs(PX[:,1]-OMB[f]).min()<.02:
            eo=np.hypot(PX[:,0]*MM/4.2,(PX[:,1]-OMB[f])*MM/5.0); fo=ss(.3,.6,nz); col=mez(col,np.array([224,192,176.]),fo*(1-ss(1.2,1.9,eo))); col=mez(col,np.array([96,44,34.]),fo*np.exp(-((eo-.62)/.28)**2)*.8)
        col=mez(PIE*np.ones((len(w),1)),col,ss(.5,8 if IDS[idk[k]]=='cuello' else 17,J(dvp)+(1.5 if IDS[idk[k]]=='cuello' else 3)*f2)) 
        mu=1-ss(FI['muneca'][0],FI['muneca'][1],np.abs(PX[:,0])+.006*f2); to=ss(FI['tobillo'][1],FI['tobillo'][0],PX[:,1]+.008*f2); qu=mu*to; col=mez(np.repeat(PIE[None],len(w),0),col,qu); idt=np.where(qu>.02,idt,0)
    yi,xi=yy[w],xx[w]; img[yi,xi]=col; ide[yi,xi]=idt; dis[yi,xi]=d
dice('pintado')
hue=tri<0; from scipy.ndimage import distance_transform_edt as edt; ed,ix=edt(hue,return_indices=True); img=img[ix[0],ix[1]]; ide=ide[ix[0],ix[1]]; dis=dis[ix[0],ix[1]]
cte=o.uv[o.F[np.linalg.norm(o.uv[o.F]-o.uv[o.F][:,:1],axis=2).max(1)<1e-6][:,0]]*TX
for cu in np.unique(cte.round(1),axis=0): cu=cu.astype(int); s_=np.s_[max(0,cu[1]-24):cu[1]+24,max(0,cu[0]-24):cu[0]+24]; q=hue[s_]; img[s_][q]=PIE; ide[s_][q]=0; dis[s_][q]=0; print('cara lisa',cu,q.mean().round(2))
im=Image.fromarray(img.clip(0,255).astype(np.uint8)); im.resize((TX//2,TX//2),Image.BOX).save(f'mus/{f}_pintura.png'); Image.fromarray(ide[::2,::2]).save(f'mus/{f}_id.png'); Image.fromarray((np.clip(dis/24,0,1)*255).astype(np.uint8)).resize((TX//4,TX//4),Image.BOX).save(f'mus/{f}_dist.png'); np.savez_compressed(f'mus/{f}_partes.npz',lab=lab.astype(np.int16)); import pickle; pickle.dump((et,sem),open(f'mus/{f}_partes.pkl','wb')); dice('guardado')
