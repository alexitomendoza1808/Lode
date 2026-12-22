# verpint.py <h|m>: hojas con la pintura muscular sobre el relieve (sin motor)
exec(open('mus/nube.py').read()); f=sys.argv[1]; o,C=prepara(f); im=np.array(Image.open(f'mus/{f}_pintura.png').convert('RGB')).astype(float)/255; TX=im.shape[0]
uv=np.einsum('ij,ijk->ik',C['B'],o.uv[o.F[C['T']]])*TX-.5; x0=np.floor(uv).astype(int); fr=uv-x0; g=lambda i,j:im[(x0[:,1]+j).clip(0,TX-1),(x0[:,0]+i).clip(0,TX-1)]
col=(g(0,0)*(1-fr[:,:1])+g(1,0)*fr[:,:1])*(1-fr[:,1:])+(g(0,1)*(1-fr[:,:1])+g(1,1)*fr[:,:1])*fr[:,1:]
P,br=C['P'],C['br']; Lz=P[:,0]>-.002; ey=.567 if f=='h' else .55
def une(fn,*ims,v=0):
    r=Image.new('RGB',(max(i.width for i in ims),sum(i.height+6 for i in ims)) if v else (sum(i.width+6 for i in ims),max(i.height for i in ims))); x=0
    for i in ims: r.paste(i,(0,x) if v else (x,0)); x+=(i.height if v else i.width)+6
    r.save(fn,quality=90)
x=.34 if f=='h' else .30; E=1900; t=(-.12,x,-.02,.80); que=sys.argv[2] if len(sys.argv)>2 else 'tbp'
if 't' in que: une(f'tmp/qt_{f}.jpg',mapa(o,C,'frente',t,E,col=col,rej=9),mapa(o,C,'espalda',t,E,col=col,rej=9),mapa(o,C,'fuera',(-.20,.18,-.02,.80),E,sel=(br<.5)&Lz,col=col,rej=9))
x1=.80 if f=='h' else .68
if 'b' in que: une(f'tmp/qb_{f}.jpg',*[mapa(o,C,v,(.14,x1,(ey-.10 if v in('frente','espalda') else -.13),(ey+.10 if v in('frente','espalda') else .05)),2300,sel=Lz,col=col,rej=9) for v in ('frente','arriba','espalda','abajo')],v=1)
c=(.0,.23,-.95,-.04); c2=(-.13,.13,-.95,-.04)
if 'p' in que: une(f'tmp/qp_{f}.jpg',*[mapa(o,C,v,c if v in('frente','espalda') else c2,1900,sel=Lz,col=col,rej=9) for v in ('frente','espalda','fuera','dentro')])
