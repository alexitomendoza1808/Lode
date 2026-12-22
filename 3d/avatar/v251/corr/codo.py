# codo.py <h|m> [ver] : punta del codo (olécranon) al doblarlo → corr/<av>_codo.npz. La bisagra del rig dobla siempre hacia +z en el marco del brazo
exec(open('corr/hombro.py').read()); h_=open('corr/hornear.py').read(); exec(h_[h_.index('import copy'):h_.index('def hombros')])
CD={'45':45,'90':90,'125':125,'150':150}
def meta(o,J,fi,f):
    E=J['LeftForeArm']; dA=E-J['LeftArm']; dA/=np.linalg.norm(dA); d0=J['LeftHand']-E; d0/=np.linalg.norm(d0); fi=fi*RAD; dF=np.array([np.cos(fi),0,np.sin(fi)]); B=en(E,swing(d0,dF)); G={h:B for h in hijos(o,'LeftForeArm')|{'LeftForeArmSinGiro'}}
    X,L=piel(o,G,lineal=True); p=X-E; h=np.array([0,1.,0]); la=p@h; q=p-la[:,None]*h; b=dA-dF; b/=np.linalg.norm(b); t=np.cross(h,b); u,v=q@b,q@t; ro=np.hypot(u,v)+1e-9; ps=np.abs(np.arctan2(v,u))
    r1=1/np.cos(np.clip(fi/2-ps,0,1.2)); tope=1.32 if f=='h' else 1.30; r1=1+(tope-1)*np.tanh((r1-1)/(tope-1)*1.15); lc=.0 ; an=.020 if f=='h' else .021
    w=np.exp(-((la-lc)/an)**2)+.22*np.exp(-((np.abs(la-lc)-.034)/.011)**2)                                    # olécranon + epicóndilos
    w*=(1-suav(.055,.085,np.linalg.norm(p,axis=1)))*(o.P[:,0]>.1); Y=X+q*((r1-1)*w)[:,None]; return X,L,alisa(o,Y,np.clip(1.3*np.exp(-(la/.05)**2)*(1-suav(.05,.08,np.linalg.norm(p,axis=1)))*suav(0,40,fi/RAD)*(o.P[:,0]>.1),0,.9),r1,q),w
def alisa(o,Y,m,r1,q):   # superficie redondeada: suavizado de Taubin sobre la malla ya doblada (costuras soldadas), sin encoger
    import scipy.sparse as sp
    if not hasattr(o,'_lap'):
        _,ii,iv=np.unique(np.round(o.P,5),axis=0,return_index=True,return_inverse=True); iv=iv.ravel(); n=len(ii); F=iv[o.F]; a=np.r_[F[:,0],F[:,1],F[:,2]]; b=np.r_[F[:,1],F[:,2],F[:,0]]
        A=sp.coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr(); A.data[:]=1; o._lap=(ii,iv,sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A)
    ii,iv,A=o._lap; y=Y[ii].copy(); w=m[ii][:,None]
    for _ in range(10 if len(ii)>17000 else 22):
        for l in (.55,-.52): y=y+l*w*(A@y-y)
    return y[iv]
if __name__=='__main__':
    f=sys.argv[1]; H_=Hombro(f); av=H_.av; r={}
    for l,a in enumerate((av,espejo(av))):
        o=a.mallas[0]; J={h:np.linalg.inv(i)[:3,3] for h,i in zip(o.h,o.inv)}
        if l==0: print(f,'codo',J['LeftForeArm'].round(3),'mano',J['LeftHand'].round(3),'hueso',[h for h in o.h if 'ForeArm' in h])
        for i,o in enumerate(a.mallas):
            R=[]
            for k in CD: X,L,Y,m=meta(o,J,CD[k],f); dp,dn=deltas(o,X,L,Y); sg=np.array([-1,1,1]) if l else 1; w=(np.linalg.norm(dp,axis=1)>1e-6)[:,None]; R.append((dp*sg*w,dn*sg*w))
            r[f'codo_{i}_{l}_p']=np.stack([x for x,_ in R],1).astype(np.float32); r[f'codo_{i}_{l}_n']=np.stack([x for _,x in R],1).astype(np.float32)
        d=np.linalg.norm(r[f'codo_0_{l}_p'],axis=2); print(f,l,'vértices',(d.max(1)>4e-4).sum(),'máx cm',(d.max(0)*100).round(2))
    np.savez(f'corr/{f}_codo.npz',**r)
