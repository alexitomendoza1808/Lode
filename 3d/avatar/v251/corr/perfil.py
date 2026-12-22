exec(open('corr/hombro.py').read())
CLv={'A45':[1,-1,.05],'T90':[1,0,0],'abajo':[.08,-1,0]}
for f in 'hm':
    s=Hombro(f); o=s.o
    for k,u in CLv.items():
        G,C,B=s.giros(u); X=piel(o,G); J=(B@np.r_[s.J['LeftArm'],1])[:3]; E=(B@np.r_[s.J['LeftForeArm'],1])[:3]; e=(E-J); L=np.linalg.norm(e); e/=L; up=np.array([-e[1],e[0],0]); up/=np.linalg.norm(up); fr=np.cross(e,up)*-1
        ok=X[:,0]>.05; V=X[ok]-J; t=V@e; a=V@up; b=V@fr; r=[]
        for q in np.arange(-.06,.24,.03):
            m=(abs(t-q)<.012)&(abs(b)<.02)&(a>0)&(a<.16); n=(abs(t-q)<.012)&(abs(b)<.02)&(a<0)&(a>-.12); g=(abs(t-q)<.012)&(abs(a)<.02)&(b>0)&(b<.12); h=(abs(t-q)<.012)&(abs(a)<.02)&(b<0)&(b>-.12)
            r.append('/'.join(f'{100*abs(x).max():.1f}' if len(x) else '-' for x in (a[m],a[n],b[g],b[h])))
        print(f,k,'L',round(L,3),'cada 3 cm desde -6 (fuera/dentro/delante/detrás):',' '.join(r))
