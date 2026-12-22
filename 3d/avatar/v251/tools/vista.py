# Vista ortográfica de la malla en reposo con el mapa normal y las zonas de músculo: blend png az cx cz alto [rejilla] 
import bpy,sys,numpy as np
from PIL import Image,ImageDraw
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=a[0]); o=bpy.data.objects['Cuerpo']; me=o.data; me.calc_loop_triangles()
P=np.array([o.matrix_world@v.co for v in me.vertices]); T=np.array([t.vertices[:] for t in me.loop_triangles]); L=np.array([t.loops[:] for t in me.loop_triangles])
CN=np.array([n.vector[:] for n in me.corner_normals]); UV=np.zeros(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',UV); UV=UV.reshape(-1,2)
img=[n.image for m in me.materials if m for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and any(l.links and l.links[0].to_node.type=='NORMAL_MAP' for l in n.outputs)][0]
w,h=img.size; px=np.zeros(w*h*4,np.float32); img.pixels.foreach_get(px); px=px.reshape(h,w,4); print('mapa',w,h,'tri',len(T))
az=np.radians(float(a[2])); cx,cz,al=map(float,a[3:6]); W=900; s=W/al
R=np.array([[np.cos(az),np.sin(az),0],[-np.sin(az),np.cos(az),0],[0,0,1]])
Q=P@R.T; X=W/2+(Q[:,0]-cx)*s; Y=W/2-(Q[:,2]-cz)*s; D=Q[:,1]
zb=np.full((W,W),9.); im=np.zeros((W,W,3)); Li=np.array([-.45,-.6,.65]); Li/=np.linalg.norm(Li)
rng=np.random.RandomState(4); PAL=rng.rand(40,3)*.6+.4
e1=P[T[:,1]]-P[T[:,0]]; e2=P[T[:,2]]-P[T[:,0]]; u=UV[L]; d1=u[:,1]-u[:,0]; d2=u[:,2]-u[:,0]; de=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; de=np.where(abs(de)<1e-14,1e-14,de)
Ta=(e1*d2[:,1:2]-e2*d1[:,1:2])/de[:,None]; Bi=(e2*d1[:,0:1]-e1*d2[:,0:1])/de[:,None]; Ta/=np.linalg.norm(Ta,axis=1)[:,None]+1e-12; Bi/=np.linalg.norm(Bi,axis=1)[:,None]+1e-12
for t in range(len(T)):
    tr=T[t]; x,y=X[tr],Y[tr]
    if x.max()<0 or x.min()>W-1 or y.max()<0 or y.min()>W-1: continue
    dd=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(dd)<1e-9: continue
    x0,x1=int(max(0,x.min())),int(min(W-1,x.max()+1)); y0,y1=int(max(0,y.min())),int(min(W-1,y.max()+1)); gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
    A=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/dd; B=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/dd; C=1-A-B
    z=A*D[tr[0]]+B*D[tr[1]]+C*D[tr[2]]; m=(A>=-1e-3)&(B>=-1e-3)&(C>=-1e-3)&(z<zb[gy,gx])
    if not m.any(): continue
    A,B,C=A[m],B[m],C[m]; l=L[t]; n=A[:,None]*CN[l[0]]+B[:,None]*CN[l[1]]+C[:,None]*CN[l[2]]; q=A[:,None]*UV[l[0]]+B[:,None]*UV[l[1]]+C[:,None]*UV[l[2]]
    pp=px[np.clip((q[:,1]*h).astype(int),0,h-1),np.clip((q[:,0]*w).astype(int),0,w-1)]; ts=pp[:,:3]*2-1
    n=ts[:,0:1]*Ta[t]+ts[:,1:2]*Bi[t]+ts[:,2:3]*n; n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; n=n@R.T
    v=.12+.8*np.clip(n@Li,0,1)+.12*np.clip(n@np.array([.8,-.4,.2]),0,1); col=np.repeat(v[:,None],3,1)
    if len(a)>6 and 'z' in a[6]: col*=PAL[np.round(pp[:,3]*255/ (255/39 if pp[:,3].max()<=1 else 1)).astype(int)%40]
    zb[gy[m],gx[m]]=z[m]; im[gy[m],gx[m]]=col
I=Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)); dr=ImageDraw.Draw(I)
if len(a)>6 and 'r' in a[6]:
    sg=1 if abs(np.cos(az)-1)<.1 else -1
    for g in np.arange(-1,1.01,.05):
        X_=W/2+(g-cx)*s
        if 0<X_<W: dr.line([(X_,0),(X_,W)],fill=(60,140,60)); dr.text((X_+2,2),'%.2f'%(g*sg),fill=(120,255,120))
    for g in np.arange(0,1.9,.05):
        Y_=W/2-(g-cz)*s
        if 0<Y_<W: dr.line([(0,Y_),(W,Y_)],fill=(60,140,60)); dr.text((2,Y_+2),'%.2f'%g,fill=(120,255,120))
I.save(a[1])
