# hornear_c.py <h|m> : correcciones de la cadera (glúteo, ingle y muslo) por clave → corr/<av>_cadera.npz
exec(open('corr/cadera_sim.py').read().split("\nif __name__")[0]); h_=open('corr/hornear.py').read(); exec(h_[h_.index('import copy'):h_.index('def hombros')])
CLC=['fx45','fx45ab','fx90','fx90ab','fx120','fx120ab','ab45','ext25']
f=sys.argv[1]; s=Cad(f).armar(); e=Cad(f); e.av=espejo(s.av); e.o=e.av.mallas[0]; e.J={h:np.linalg.inv(i)[:3,3] for h,i in zip(e.o.h,e.o.inv)}; e.preparar_lado(); G=e.giros(B0); e.B0=G[2]; e.X=[piel(o,G[0]) for o in e.av.mallas]; e.g=s.g; e.zz=s.zz; e.Ja=e.J['LeftUpLeg']; e.Ea=(e.B0@np.r_[e.J['LeftLeg'],1])[:3]
r={}
for l,q in enumerate((s,e)):
    reg=[[] for _ in q.av.mallas]; sg=np.array([-1,1,1]) if l else 1
    for k in CLC:
        for i,(o,(X,L,Y,m)) in enumerate(zip(q.av.mallas,q.metas(k,CK[k],np.load(f'corr/res/{f}_{k}.npz')['x']))): dp,dn=deltas(o,X,L,Y); w=(np.linalg.norm(dp,axis=1)>1e-6)[:,None]; reg[i].append((dp*sg,dn*sg*w))
    for i,R in enumerate(reg): r[f'cadera_{i}_{l}_p']=np.stack([a for a,_ in R],1).astype(np.float32); r[f'cadera_{i}_{l}_n']=np.stack([b for _,b in R],1).astype(np.float32)
np.savez(f'corr/{f}_cadera.npz',**r)
for l in (0,1): d=np.linalg.norm(r[f'cadera_0_{l}_p'],axis=2); print(f,'lado',l,'vértices',(d.max(1)>3e-4).sum(),'máx cm',(100*d.max(0)).round(1))
