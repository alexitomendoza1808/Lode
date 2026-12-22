exec(open('corr/cadera_sim.py').read().split("\nif __name__")[0])
s=Cad('m').armar(); k='fx90ab'; xs=np.load(f'corr/res/m_{k}.npz')['x']; G=s.giros(CK[k])[0]
for i,o in enumerate(s.av.mallas):
    s._malla(o); XA=s.X[i]; X,_=piel(o,G,lineal=True); D=XA+s.g.llevar(np.abs(XA)*[1,0,0]+XA*[0,1,1],xs-s.g.X0)*np.where(XA[:,:1]<0,[-1,1,1],1); X2=piel(o,G)
    gl=lambda d:np.stack([np.bincount(o.so,d[:,j],o.n)/o.cu for j in range(3)],1); rug=lambda d:(lambda g:np.linalg.norm(g-o.A@g,axis=1)[o.so])(gl(d)); a,b,c,b2=rug(XA),rug(X),rug(D),rug(X2); q=np.argsort(-np.maximum(b,c)+a)[:300:30]
    for j in q: print(i,j,'B0',XA[j].round(3),'X',X[j].round(3),'D',D[j].round(3),'rug XA',a[j].round(4),'lbs',b[j].round(4),'dqs',b2[j].round(4),'sim',c[j].round(4),[(o.h[h],round(w,2)) for h,w in zip(o.I[j],o.W[j]) if w>.03])
