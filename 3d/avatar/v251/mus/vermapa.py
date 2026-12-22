# vermapa.py <h|m>: hojas con las cabezas en color sobre el relieve
exec(open("mus/partir.py").read().split("\nif __name__")[0]); import pickle,colorsys
f=sys.argv[1]; o,C=prepara(f); G=fina(o); z=np.load(f'mus/{f}_partes.npz'); lab=z['lab']; et,sem=pickle.load(open(f'mus/{f}_partes.pkl','rb')); q=cKDTree(G['P']).query(C['P'],workers=2)[1]; la=lab[q]
base=[n.split('·')[0] for n,_,_ in et]; un=sorted(set(base),key=base.index); cr=np.array([o_.get('c',0) for _,_,o_ in et]); co=np.array([ (np.array([.95,.93,.85]) if cr[i] else np.array(colorsys.hsv_to_rgb((un.index(base[i])*.381)%1,.72,1.))) for i in range(len(et))]); co[[i for i,b in enumerate(base) if b=='piel']]=.45
F=G['F']; dif=(lab[F[:,0]]!=lab[F[:,1]])|(lab[F[:,1]]!=lab[F[:,2]]); bor=cKDTree(G['P'][F[dif]].mean(1)); d=bor.query(C['P'],distance_upper_bound=.0016,workers=2)[0]; col=co[la].copy(); col[d<.0014]=0
P,br=C['P'],C['br']; Lz=P[:,0]>0; ey=.567 if f=='h' else .55; exec(open('mus/hojas.py').read().split("E=2100")[0].split("ey=.567 if f=='h' else .56; L=P[:,0]>0")[1].split("t=J['t']")[0]) if 0 else None
def une(fn,*ims,v=0):
    r=Image.new('RGB',(max(i.width for i in ims),sum(i.height+6 for i in ims)) if v else (sum(i.width+6 for i in ims),max(i.height for i in ims))); x=0
    for i in ims: r.paste(i,(0,x) if v else (x,0)); x+=(i.height if v else i.width)+6
    r.save(fn,quality=88)
x=.34 if f=='h' else .30; E=1900; t=(0,x,-.02,.80); une(f'tmp/pt_{f}.jpg',mapa(o,C,'frente',t,E,col=col),mapa(o,C,'espalda',t,E,col=col),mapa(o,C,'fuera',(-.20,.18,-.02,.80),E,sel=(br<.5)&Lz,col=col))
x1=.80 if f=='h' else .68; une(f'tmp/pb_{f}.jpg',*[mapa(o,C,v,(.14,x1,(ey-.10 if v in('frente','espalda') else -.13),(ey+.10 if v in('frente','espalda') else .05)),2300,sel=Lz,col=col) for v in ('frente','arriba','espalda','abajo')],v=1)
c=(.0,.23,-.95,-.04); c2=(-.13,.13,-.95,-.04); une(f'tmp/pp_{f}.jpg',mapa(o,C,'frente',c,1900,sel=Lz,col=col),mapa(o,C,'espalda',c,1900,sel=Lz,col=col),mapa(o,C,'fuera',c2,1900,sel=Lz,col=col),mapa(o,C,'dentro',c2,1900,sel=Lz,col=col))
