# funde.py <frente.ply> <espalda.ply> <salida.npz> : cuerpo único = mitad delantera de la malla «de frente» + mitad trasera de la malla «de espalda»,
# unidas como volúmenes (distancia con signo) con una transición suave por el costado.
import sys,time,numpy as np,trimesh
from scipy.spatial import cKDTree; from scipy import ndimage as nd; from skimage import measure
from embreex.mesh_construction import TriangleMesh; from embreex import rtcore_scene as rs
t0=time.time(); A=trimesh.load(sys.argv[1],process=True); B=trimesh.load(sys.argv[2],process=True)
B.vertices=B.vertices*[-1,1,-1]
for m in (A,B):
    v=m.vertices.copy(); v[:,1]-=(v[:,1].max()+v[:,1].min())/2; v/=(v[:,1].max()-v[:,1].min())/1.9; k=np.abs(v[:,1]-.8)<.08; v[:,0]-=(v[k,0].max()+v[k,0].min())/2; m.vertices=v
H=1/256.; ax=[np.arange(-.42,.42,H),np.arange(-.97,.97,H),np.arange(-.30,.30,H)]; sh=[len(a) for a in ax]
def columnas(m): # primera y última superficie a lo largo de z en cada (x,y)
    sc=rs.EmbreeScene(); TriangleMesh(sc,np.asarray(m.vertices[m.faces],np.float32)); X,Y=np.meshgrid(ax[0],ax[1],indexing='ij'); o=np.stack([X.ravel(),Y.ravel(),np.full(X.size,2.)],1).astype(np.float32); r=[]
    for s in (1,-1):
        q=sc.run((o*[1,1,s]).astype(np.float32),np.tile(np.float32([0,0,-s]),(len(o),1)).astype(np.float32),query='INTERSECT',output=True); z=s*(2-q['tfar']); r.append(np.where(q['primID']>=0,z,np.nan).reshape(X.shape))
    return r
fa,ba=columnas(A); fb,bb=columnas(B); mA,mB=(fa+ba)/2,(fb+bb)/2
def suave(m,s,dentro=None):
    w=np.isfinite(m).astype(float); n=nd.gaussian_filter(np.nan_to_num(m)*w,s); d=nd.gaussian_filter(w,s); return np.where(d>1e-6,n/np.maximum(d,1e-6),0)
gA,gB=fa-ba,fb-bb; k=np.isfinite(mA)&np.isfinite(mB)
# el fondo se desplaza en z para que las dos mitades casen (campo muy suave)
dz=np.where(k,mA-mB,np.nan); med=np.nanmedian(dz); dz=np.where(np.abs(dz-med)<.09,dz,np.nan); DZ=suave(dz,14); i=nd.distance_transform_edt(suave(np.where(k,1.,np.nan),14)==0,return_distances=False,return_indices=True); DZ=DZ[i[0],i[1]]
print('dz',med.round(4),DZ.min().round(3),DZ.max().round(3),'grosor A/B',np.nanmean(gA[k]).round(3),np.nanmean(gB[k]).round(3))
corte=suave(np.where(k,mA,np.nan),7); i=nd.distance_transform_edt(~k,return_distances=False,return_indices=True); corte=corte[i[0],i[1]]
X,Y,Z=np.meshgrid(*ax,indexing='ij')
def sdf(m,DZ=None):
    v=np.asarray(m.vertices).copy()
    if DZ is not None: v[:,2]+=nd.map_coordinates(DZ,[(v[:,0]-ax[0][0])/H,(v[:,1]-ax[1][0])/H],order=1,mode='nearest'); m=trimesh.Trimesh(v,m.faces,process=False)
    # más densidad de puntos que vóxeles; signo por la normal del punto más cercano
    f=np.asarray(m.faces); n=np.asarray(m.vertex_normals); pts=np.vstack([v,v[f].mean(1)]); nn=np.vstack([n,n[f].mean(1)]); nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    T=cKDTree(pts); s=np.full(sh,np.nan,np.float32); b=np.zeros(sh,bool); q=[np.clip(((v[:,j]-ax[j][0])/H).astype(int),0,sh[j]-1) for j in range(3)]; b[tuple(q)]=True; b=nd.binary_dilation(b,iterations=5)
    P_=np.stack([X[b],Y[b],Z[b]],1); d,i=T.query(P_,k=4,workers=-1); g=((P_[:,None]-pts[i])*nn[i]).sum(2); w=1/(d+1e-3)**2; g=(g*w).sum(1)/w.sum(1); g=np.sign(g)*np.minimum(np.abs(g),.02); s[b]=g
    l,c=nd.label(~b); borde=l[0,0,0]; s[~b]=np.where(l[~b]==borde,.02,-.02); return s
SA=sdf(A); print('A',round(time.time()-t0)); SB=sdf(B,DZ); print('B',round(time.time()-t0),flush=True)
an=float(sys.argv[4]) if len(sys.argv)>4 else .022
t=np.clip((Z-corte[...,None])/(2*an)+.5,0,1); t=t*t*(3-2*t); S=SA*t+SB*(1-t); S=nd.gaussian_filter(S,.5)
v,f,_,_=measure.marching_cubes(S,0); v=np.stack([ax[j][0]+v[:,j]*H for j in range(3)],1); m=trimesh.Trimesh(v,f); ps=sorted(m.split(only_watertight=False),key=lambda q:-len(q.faces)); print([len(q.faces) for q in ps[:4]]); m=ps[0]
if m.volume<0: m.invert()
trimesh.smoothing.filter_taubin(m,iterations=4); np.savez(sys.argv[3],v=m.vertices.astype(np.float32),f=m.faces.astype(np.int32)); m.export(sys.argv[3].replace('.npz','.ply')); print(len(m.vertices),len(m.faces),round(time.time()-t0))
