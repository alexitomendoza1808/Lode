"""lunares.py <h|m> [aplica]: hoyuelos sueltos de la sombra propia (puntos oscuros aislados, sin un surco que los siga). Los lista o los iguala a lo que los rodea."""
import sys,numpy as np; sys.path.insert(0,'corr'); from base import Av
from scipy.spatial import cKDTree
f=sys.argv[1]; z=dict(np.load(f'corr/{f}_luz.npz')); L=z['c0']; o=Av(f'corr/{f}.json').mallas[0]; P=np.asarray(o.P); assert len(P)==len(L)
e=(P[:,1].max()-P[:,1].min())/1.8; T=cKDTree(P); h=L[:,1]*1.9+L[:,2]*1.5+.12; vis=np.ones(len(P),bool)
if '_ropa' in o.at: vis=np.asarray(o.at['_ropa'])[:,0]<=.015
C=[]
for i in np.flatnonzero((h>.18)&vis):
    q=np.array(T.query_ball_point(P[i],.032*e)); d=np.linalg.norm(P[q]-P[i],axis=1)/e
    if h[i]<h[q[d<.012]].max()-1e-6: continue
    an=q[(d>.015)&(d<.028)]
    if len(an)<8: continue
    C.append((h[i]-np.percentile(h[an],90),h[i],np.median(h[an]),i))
C.sort(reverse=True); vistos=[]
for c in C:
    if any(np.linalg.norm(P[c[3]]-P[v])<.01*e for v in vistos): continue
    vistos.append(c[3]); print('resalta %.2f  valor %.2f  alrededor %.2f  v%d  x %.2f y %.2f z %.2f'%(*c,*(P[c[3]]/e)))
    if len(vistos)>=14: break
if len(sys.argv)>2:
    for i in map(int,sys.argv[2].split(',')):
        q=np.array(T.query_ball_point(P[i],.032*e)); d=np.linalg.norm(P[q]-P[i],axis=1)/e; m=np.median(L[q[(d>.016)&(d<.03)]],0); k=np.clip((.021-d)/.008,0,1)[:,None]; k=k*k*(3-2*k)
        n=L[q]*(1-k)+np.minimum(L[q],m)*k; n[:,0]=np.maximum(L[q][:,0],L[q][:,0]*(1-k[:,0])+m[0]*k[:,0]); print(i,'antes',L[i],'ahora',n[d.argmin()]); L[q]=n
    np.savez(f'corr/{f}_luz.npz',**z)
