# 1) orientar (frente a -Y, pies en z=0, 1.85 m)  2) cabeza lisa sin rostro (sobre la malla alta)
import sys, os, numpy as np
from scipy.sparse import coo_matrix
import bpy
from mathutils import Matrix, Vector
ALTO=1.85
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="/tmp/anat/source/Male Anatomy Stylized.glb")
o=[x for x in bpy.data.objects if x.type=='MESH'][0]
o.parent=None
bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
md=o.data
co=np.zeros(len(md.vertices)*3); md.vertices.foreach_get('co',co); co=co.reshape(-1,3)
R=np.array(Matrix.Rotation(-np.pi/2,3,'Z'))     # +X (frente original) → -Y
co=co@R.T
s=ALTO/(co[:,2].max()-co[:,2].min()); co*=s
co[:,2]-=co[:,2].min(); co[:,0]-=(co[:,0].max()+co[:,0].min())/2
co[:,1]-=np.median(co[co[:,2]<0.05,1]) if False else 0
print('bbox',co.min(0).round(3),co.max(0).round(3))
# perfil del cuello: ancho mínimo entre 0.80H y 0.92H (solo cerca del eje)
zs=np.linspace(0.78*ALTO,0.92*ALTO,60); an=[]
for z in zs:
    m=(np.abs(co[:,2]-z)<0.004)&(np.abs(co[:,0])<0.15)
    an.append(np.ptp(co[m,0]) if m.sum()>10 else 9)
zc=float(zs[int(np.argmin(an))]); print('cuello z',round(zc,3),'ancho',round(min(an),3))
n=len(co)
E=np.zeros(len(md.edges)*2,int); md.edges.foreach_get('vertices',E); E=E.reshape(-1,2)
A=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel()
# cabeza lisa: radio desde el centro del cráneo suavizado sobre la superficie (quita nariz, orejas, boca, pelo)
cab=(co[:,2]>1.50)&(np.abs(co[:,0])<0.16)&(np.abs(co[:,1])<0.2)
c=co[(co[:,2]>1.72)&cab].mean(0); c[0]=0; c[2]=float(os.environ.get('CZ','1.71'))
print('centro cabeza',c.round(3))
frente=np.clip((c[1]-co[:,1])/0.05,0,1)          # 1 delante, 0 detrás
z0=1.575*frente+1.655*(1-frente)
w=np.clip((co[:,2]-z0)/0.045,0,1); w=w*w*(3-2*w); w[~cab]=0
d=co-c; r=np.linalg.norm(d,axis=1); u=d/r[:,None]
rs=r.copy()
for _ in range(int(os.environ.get('ITC','600'))):
    g=(A@rs)/deg; rs=rs+0.5*(g-rs)*(w>0)

nuevo=c+u*rs[:,None]
pos=co*(1-w[:,None])+nuevo*w[:,None]
for _ in range(int(os.environ.get("CIC","12"))):
    for _ in range(60):
        g=(A@pos)/deg[:,None]; pos+=0.5*(g-pos)*w[:,None]
    d=pos-c; uu=d/np.linalg.norm(d,axis=1)[:,None]
    pos=pos*(1-w[:,None])+(c+uu*rs[:,None])*w[:,None]
for _ in range(int(os.environ.get('TAU','80'))):
    for lam in (0.6,-0.63):
        g=(A@pos)/deg[:,None]; pos+=lam*(g-pos)*w[:,None]
co=pos
md.vertices.foreach_set('co',co.ravel()); md.update()
for p in md.polygons: p.use_smooth=True
o.name='Alta'
np.save('/opt/work/anat/cuello.npy',np.array([zc]))
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/anat/alta.blend")
print('OK')
