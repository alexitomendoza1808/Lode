# Dibuja la cabeza de una malla .blend (sin textura) en 4 vistas con sombreado simple → png  (blend, png)
import bpy,sys,numpy as np
from PIL import Image
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=a[0]); o=bpy.data.objects['Cuerpo']; me=o.data; me.calc_loop_triangles()
P=np.array([o.matrix_world@v.co for v in me.vertices]); T=np.array([t.vertices[:] for t in me.loop_triangles]); VN=np.array([v.vector[:] for v in me.vertex_normals])
z0=float(a[2]) if len(a)>2 else 1.42; T=T[(P[T][:,:,2]>z0).any(1)&(abs(P[T][:,:,0])<.16).all(1)]
W=520; out=Image.new('RGB',(W*4,W)); c=np.array([0,.02,(z0+1.82)/2]); s=W/(1.86-z0)
for k,az in enumerate((0,40,90,180)):
    t=np.radians(az); R=np.array([[np.cos(t),np.sin(t),0],[-np.sin(t),np.cos(t),0],[0,0,1]])  # frente = -Y
    Q=(P-c)@R.T; N=VN@R.T; X=W/2+Q[:,0]*s; Y=W/2-Q[:,2]*s; D=Q[:,1]
    zb=np.full((W,W),9.); im=np.zeros((W,W,3)); L=np.array([-.45,-.7,.55]); L/=np.linalg.norm(L)
    for tr in T:
        x,y=X[tr],Y[tr]; x0,x1=int(max(0,x.min())),int(min(W-1,x.max()+1)); y0,y1=int(max(0,y.min())),int(min(W-1,y.max()+1))
        if x1<=x0 or y1<=y0: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(d)<1e-9: continue
        a_=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; b_=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; c_=1-a_-b_
        z=a_*D[tr[0]]+b_*D[tr[1]]+c_*D[tr[2]]; m=(a_>=-1e-3)&(b_>=-1e-3)&(c_>=-1e-3)&(z<zb[gy,gx])
        if not m.any(): continue
        n=a_[...,None]*N[tr[0]]+b_[...,None]*N[tr[1]]+c_[...,None]*N[tr[2]]; n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9
        v=.18+.72*np.clip(n@L,0,1)+.15*np.clip(n@np.array([.8,-.4,.2]),0,1); col=np.repeat(v[...,None],3,-1); col[n[...,1]>0.15]*=[1,.4,.4]
        zb[gy[m],gx[m]]=z[m]; im[gy[m],gx[m]]=col[m]
    out.paste(Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)),(W*k,0))
out.save(a[1])
