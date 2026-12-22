# empacar.py <h|m> <salida.bin> : une las regiones (corr/<av>_<region>.npz) en un solo archivo comprimido con meshopt
import sys,json,numpy as np,subprocess,os
f,out=sys.argv[1:3]; REG=json.load(open('corr/regiones.json')); r={'version':1,'flujos':[],'regiones':[],'mallas':[]}; datos=[]
def flujo(a,paso): a=np.ascontiguousarray(a); b=a.tobytes(); assert len(b)%paso==0; r['flujos'].append([len(b)//paso,paso]); datos.append(b); return len(r['flujos'])-1
Z={k:np.load(f'corr/{f}_{k}.npz') for k in REG if os.path.exists(f'corr/{f}_{k}.npz')}; nm=2
sys.path.insert(0,'corr'); from base import Av
VE=[]                                                   # vértices que se ven: la piel bajo la ropa no se pinta, así que no lleva correcciones
for o in Av(f'corr/{f}.json').mallas:
    v=np.ones(len(o.P),bool)
    if '_ropa' in o.at: t=(o.at['_ropa'][o.F,0]<=.015).any(1); v[:]=False; v[np.unique(o.F[t])]=True
    VE.append(v)
MX={}
for k in Z:
    mx=max(float(np.linalg.norm(Z[k][f'{k}_{i}_{l}_p'],axis=2).max()) for i in range(nm) for l in (0,1)); MX[k]=mx; r['regiones'].append({'n':k,'max':round(mx,5),**REG[k]})
r['nmax']=2.0
for i in range(nm):
    m={'lados':[]}; z=Z['hombro']; b=z[f'base_{i}']; q=np.flatnonzero(np.linalg.norm(b,axis=1)>5e-5)
    if len(q):
        a=np.zeros((len(q),12),np.uint8); a[:,:6]=np.round(b[q]*1e5).astype('<i2').view(np.uint8).reshape(-1,6); a[:,8:11]=np.clip(np.round(z[f'baseN_{i}'][q]*127/2),-127,127).astype(np.int8).view(np.uint8); m['base']=[flujo(np.diff(q,prepend=0).astype('<u4'),4),flujo(a,12)]
    if i==0:
        Lz=np.load(f'corr/{f}_luz.npz'); L=Lz['c0']; a=np.zeros((len(L),4),np.int8); a[:,3]=np.round(Lz['rel']*127); a[:,0]=np.round(np.clip(L[:,0],0,1)*127); a[:,1:3]=np.round(np.clip(L[:,1:]/.4,-1,1)*127); m['luz']=flujo(a,4)
    for j,k in enumerate(Z):
        for l in (0,1):
            p=Z[k][f'{k}_{i}_{l}_p']; n=Z[k][f'{k}_{i}_{l}_n']; g=np.linalg.norm(p,axis=2); q=np.flatnonzero((g.max(1)>4e-4)&VE[i])
            if not len(q): continue
            p,n,g=p[q],n[q],g[q]; K=p.shape[1]; u=p/np.maximum(g,1e-9)[...,None]; mag=np.round(np.clip(g/MX[k],0,1)*(127*128-1)).astype(int); a=np.zeros((len(q),K,8),np.int8)
            a[...,:3]=np.round(u*127); a[...,3]=mag//128; a[...,4:7]=np.clip(np.round(n*127/2),-127,127); a[...,7]=mag%128; s=8*K; assert s<=256
            m['lados'].append([j,l,flujo(np.diff(q,prepend=0).astype('<u4'),4),flujo(a,s)])
    r['mallas'].append(m)
open('corr/_t.json','w').write(json.dumps(r)); open('corr/_t.raw','wb').write(b''.join(datos))
print(f,'sin comprimir',sum(map(len,datos))//1024,'KB'); subprocess.check_call(['node','corr/comprimir.mjs','corr/_t.json','corr/_t.raw',out])
