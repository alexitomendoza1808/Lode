exec(open('mus/nube.py').read()); f=sys.argv[1]; o,C=prepara(f); print(len(C['P'])); P,br=C['P'],C['br']; ey=.567 if f=='h' else .56; L=P[:,0]>0
J={'h':dict(t=(0,.34,-.02,.80),pz=(-.20,.18)),'m':dict(t=(0,.30,-.02,.80),pz=(-.20,.18))}[f]; t=J['t']
def une(fn,*ims):
    w=sum(i.width for i in ims)+6*(len(ims)-1); r=Image.new('RGB',(w,max(i.height for i in ims))); x=0
    for i in ims: r.paste(i,(x,0)); x+=i.width+6
    r.save(fn,quality=90); print(fn,r.size)
E=2100
une(f'tmp/mt_{f}_1.jpg',mapa(o,C,'frente',t,E),mapa(o,C,'espalda',t,E)); une(f'tmp/mt_{f}_2.jpg',mapa(o,C,'fuera',(*J['pz'],-.02,.80),E,sel=(br<.5)&L))
x1=.80 if f=='h' else .68; ims=[mapa(o,C,v,(.14,x1,(ey-.10 if v in('frente','espalda') else -.14),(ey+.11 if v in('frente','espalda') else .06)),2300,sel=L) for v in ('frente','arriba','espalda','abajo')]
r=Image.new('RGB',(ims[0].width,sum(i.height for i in ims)+18)); y=0
for i in ims: r.paste(i,(0,y)); y+=i.height+6
r.save(f'tmp/mb_{f}.jpg',quality=90); print(r.size)
c=(.0,.24,-.99,-.02); une(f'tmp/mp_{f}_1.jpg',mapa(o,C,'frente',c,1900,sel=L),mapa(o,C,'espalda',c,1900,sel=L)); c2=(-.17,.13,-.99,-.02); une(f'tmp/mp_{f}_2.jpg',mapa(o,C,'fuera',c2,1900,sel=L),mapa(o,C,'dentro',c2,1900,sel=L))
