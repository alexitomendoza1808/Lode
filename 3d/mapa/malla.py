# malla.py <lat.npz> <salida.ply> [res=512] : latentes -> SDF jerárquico -> malla (todo propio, CPU)
import sys,time,torch,numpy as np
sys.path.insert(0,'TripoSG')
from triposg.models.autoencoders import TripoSGVAEModel
from skimage import measure; from scipy import ndimage as nd; import trimesh, os
torch.set_num_threads(int(os.environ.get('HILOS','4')))
lat,out=sys.argv[1:3]; R=int(sys.argv[3]) if len(sys.argv)>3 else 512
t0=time.time(); D=torch.bfloat16; B=1.005
vae=TripoSGVAEModel.from_pretrained('modelo/vae',torch_dtype=torch.float32).eval(); x=torch.from_numpy(np.load(lat)['x']).float()
@torch.no_grad()
def f(p):
    o=[]
    for i in range(0,len(p),20000):
        q=torch.from_numpy(p[i:i+20000]).float()[None]
        kv=None if not hasattr(f,'kv') else f.kv
        z=vae.post_quant(x) if kv is None else None
        v,k=vae.decoder(z,vae.embedder(q) if hasattr(vae,'embedder') else q,kv); f.kv=k; o.append(v.float().numpy().reshape(-1))
    return np.concatenate(o)
n=32; ax=lambda n:-B+2*B*np.arange(n+1)/n
g=np.stack(np.meshgrid(ax(n),ax(n),ax(n),indexing='ij'),-1).reshape(-1,3); G=f(g).reshape(n+1,n+1,n+1); print('base',round(time.time()-t0),G.min(),G.max(),flush=True)
while n<R:
    # celdas con cambio de signo -> puntos finos cercanos
    mn=nd.minimum_filter(G,3); mx=nd.maximum_filter(G,3); banda=(mn<=0)&(mx>=0)
    n2=n*2; H=nd.zoom(G,(n2+1)/(n+1),order=1) if n<128 else None
    if H is None:
        H=np.empty((n2+1,)*3,np.float32); H[::2,::2,::2]=G; H[1::2,::2,::2]=(G[1:]+G[:-1])/2; H[:,1::2,::2]=(H[:,2::2,::2]+H[:,:-2:2,::2])/2; H[:,:,1::2]=(H[:,:,2::2]+H[:,:,:-2:2])/2
    b=np.zeros((n2+1,)*3,bool); b[::2,::2,::2]=banda; b=nd.binary_dilation(b,iterations=1,structure=np.ones((3,3,3)))
    ii=np.argwhere(b); H[b]=f(-B+2*B*ii/n2); G=H.astype(np.float32); n=n2; print(n,len(ii),round(time.time()-t0),flush=True)
v,c,_,_=measure.marching_cubes(G,0); v=-B+2*B*v/n
m=trimesh.Trimesh(v,c[:,::-1]); ps=m.split(only_watertight=False); ps=sorted(ps,key=lambda q:-len(q.faces)); print([len(q.faces) for q in ps[:5]]); m=ps[0]
if m.volume<0: m.invert()
m.export(out); print(out,len(m.vertices),len(m.faces),m.bounds.round(3).tolist(),round(time.time()-t0))
