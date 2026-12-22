"""relieve.py <h|m> : volumen de los músculos por vértice → 4.º canal de corr/<av>_luz.npz ('rel'): cuánto sobresale (+) o se hunde (−) cada punto respecto de la
redondez de su zona (se resta la curvatura general del miembro), a dos tamaños. Es sombra suave de la forma, nunca un dibujo."""
import sys,numpy as np; sys.path.insert(0,'corr'); from base import Av
from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix
f=sys.argv[1]; z=dict(np.load(f'corr/{f}_luz.npz')); o=Av(f'corr/{f}.json').mallas[0]; P=np.asarray(o.P); F=o.F; e=(P[:,1].max()-P[:,1].min())/1.8
so=np.unique(np.round(P/e,5),axis=0,return_inverse=True)[1].ravel(); n=so.max()+1; X=np.zeros((n,3)); X[so]=P/e
T=so[F]; c=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); N=np.zeros((n,3)); A=np.zeros(n); [np.add.at(N,T[:,k],c) for k in range(3)]; [np.add.at(A,T[:,k],np.linalg.norm(c,axis=1)/6) for k in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
K=cKDTree(X); piel=np.ones(n)
def nucleo(s,cos):                                       # gauss de radio s (m) entre puntos que miran hacia el mismo lado (así un muslo no se mezcla con el otro)
    m=K.sparse_distance_matrix(K,2.2*s,output_type='coo_matrix'); i,j,d=m.row,m.col,m.data; g=(N[i]*N[j]).sum(1); w=np.exp(-.5*(d/s)**2)*A[j]*np.clip((g-cos)/(1-cos),0,1); return i,j,w
def media(k,v): i,j,w=k; return np.bincount(i,w*v[j],n)/np.maximum(np.bincount(i,w,n),1e-12)
G=nucleo(.050,.1); r=0
for s,peso in ((.013,.4),(.024,1.)):
    i,j,w=nucleo(s,-.2); h=-np.bincount(i,w*((X[j]-X[i])*N[i]).sum(1),n)/np.maximum(np.bincount(i,w,n),1e-12)   # m que sobresale de su entorno
    h=h-media(G,h); r=r+peso*h/s
S=nucleo(.008,.0); r=media(S,r); amp=np.sqrt(media(nucleo(.06,.0),r*r)); q=r/(amp+.05)*1.35                    # zonas de poco relieve (piernas) se leen casi como las de mucho (abdomen)
print(f,'rel',np.percentile(r,[2,25,50,75,98]).round(3),'amp',np.percentile(amp,[5,50,95]).round(3),'q',np.percentile(q,[2,25,50,75,98]).round(2)); z['rel']=np.clip(q/2.5,-1,1)[so].astype(np.float32); np.savez(f'corr/{f}_luz.npz',**z)
