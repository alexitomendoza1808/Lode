# Mapa normal nuevo: se hornea desde una versión de alta resolución (subdividida, con surcos entre músculos)
# sobre la malla reducida de estudio.blend, con UV nuevas y un solo material.
import sys, os, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import bpy, bmesh
sys.path.insert(0,'/opt/work/scripts')
from mathutils import Vector
from musculos import etiquetar, IDS
RES=int(os.environ.get('RES','2048')); SURCO=float(os.environ.get('SURCO','0.0035'))
bpy.ops.wm.open_mainfile(filepath="/opt/work/estudio.blend")
av=bpy.data.objects['Avatar']; low=bpy.data.objects['Cuerpo']
with bpy.data.libraries.load("/opt/work/fuerte.blend") as (src,dst): dst.objects=['Cuerpo']
hi=dst.objects[0]; hi.name='Alto'; bpy.context.scene.collection.objects.link(hi)
hi.parent=low.parent; hi.matrix_world=low.matrix_world.copy()
# la alta no debe llevar el mapa normal del traje: material liso
liso=bpy.data.materials.new('Liso'); liso.use_nodes=True
hi.data.materials.clear(); hi.data.materials.append(liso)
for p_ in hi.data.polygons: p_.material_index=0
for o in (low,hi):
    for m in o.modifiers:
        if m.type=='ARMATURE': m.show_viewport=False; m.show_render=False
# --- alta: subdividir y tallar surcos
bpy.context.view_layer.objects.active=hi
for m in list(hi.modifiers): hi.modifiers.remove(m)
sub=hi.modifiers.new('S','SUBSURF'); sub.levels=2; sub.render_levels=2
with bpy.context.temp_override(object=hi, active_object=hi):
    bpy.ops.object.modifier_apply(modifier='S')
hi.modifiers.new('Arm','ARMATURE').object=av; hi.modifiers['Arm'].show_viewport=False; hi.modifiers['Arm'].show_render=False
md=hi.data; print('alta verts', len(md.vertices))
co,dom,mus,fib,sho=etiquetar(av,hi)
n=len(co)
GR={'pecho_sup':'pecho','pecho_med':'pecho','pecho_inf':'pecho','delt_ant':'delt','delt_lat':'delt','delt_post':'delt','trap_sup':'trap','trap_med':'espalda_m','romboides':'espalda_m','dorsal':'dorsal','biceps':'biceps','triceps':'triceps','antebrazo':'antebrazo','abs_sup':'abs','abs_inf':'abs','oblicuos':'oblicuos','gluteos':'gluteos','cuadriceps':'cuad','isquios':'isquios','aductores':'aductores','pantorrillas':'pantorrillas','':''}
grp=np.array([(GR[IDS[int(m)]]+('L' if co[i,0]>=0 else 'R')) if GR[IDS[int(m)]] else '' for i,m in enumerate(mus)])
E=np.array([e.vertices[:] for e in md.edges])
w=np.linalg.norm(co[E[:,0]]-co[E[:,1]],axis=1)+1e-7
G=coo_matrix((np.r_[w,w],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr()
dif=(grp[E[:,0]]!=grp[E[:,1]])&(grp[E[:,0]]!='')&(grp[E[:,1]]!='')   # surcos solo entre dos músculos
borde=np.zeros(n,bool); borde[E[dif,0]]=True; borde[E[dif,1]]=True
# sin surco en la línea media del pecho superior ni dentro del short
dist=dijkstra(G,directed=False,indices=np.where(borde)[0],min_only=True)
prof=SURCO*np.exp(-(dist/0.0065)**2)*(sho<=0)
nrm=np.array([tuple(v.normal) for v in md.vertices])
# realce de la anatomía que ya trae la malla: alta + k·(alta − alta suavizada), a lo largo de la normal
REALCE=float(os.environ.get('REALCE','1.0')); IT=int(os.environ.get('IT','40'))
Ad=coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n)).tocsr(); dg=np.asarray(Ad.sum(1)).ravel()
lc=np.array([tuple(v.co) for v in md.vertices]); b_=lc.copy()
for _ in range(IT):
    g=(Ad@b_)/dg[:,None]; b_+=0.5*(g-b_)
det=((lc-b_)*nrm).sum(1)
dl_=det.copy()
for _ in range(int(os.environ.get('IT2','300'))): dl_=0.5*dl_+0.5*(Ad@dl_)/dg
det=det-dl_                      # paso de banda: sin el encogimiento general de cada miembro
manos=np.array([any(k in x for k in ('Hand','Foot','Toe','Head','Neck')) for x in dom])
det[manos]=0; det[sho>0]=0
# bordes abiertos y aristas no manifold de la malla (capas del traje): sin realce cerca
bmh=bmesh.new(); bmh.from_mesh(md)
mala=np.array([v.is_boundary or not v.is_manifold for v in bmh.verts]); bmh.free()
print('verts en bordes', int(mala.sum()))
if mala.any():
    db=dijkstra(G,directed=False,indices=np.where(mala)[0],min_only=True)
    det*=np.clip(db/0.02,0,1)
def caja(cx,cz,rx,rz,lado):
    q=np.exp(-((co[:,0]-cx)/rx)**2-((co[:,2]-cz)/rz)**2); return q*((co[:,1]*lado)>0)
zona=np.clip(caja(0,1.37,0.07,0.07,-1)+caja(0,1.43,0.06,0.06,1)+caja(0,1.29,0.1,0.08,1),0,1)
det*=(1-zona)
esc_=hi.matrix_world.to_scale()[0]; LIM=float(os.environ.get('LIM','0.004'))
det=LIM/esc_*np.tanh(det*REALCE/(LIM/esc_))
for _ in range(6): det=0.5*det+0.5*(Ad@det)/dg
print('realce mm p5 p50 p95', np.round(np.percentile(det*esc_*1000,[5,50,95]),2))
for i,v in enumerate(md.vertices): v.co=v.co+Vector(nrm[i])*float(det[i])
md.update()
for i,v in enumerate(md.vertices): v.co=v.co-Vector(nrm[i])*float(prof[i])/hi.matrix_world.to_scale()[0]
md.update()
print('surcos: verts', int((prof>SURCO*0.3).sum()))
# --- baja: UV nuevas y un solo material
lm=low.data
# atlas único: material 0 a la mitad izquierda, material 1 a la derecha, la cabeza en una franja arriba
uvl=lm.uv_layers[0]; uv=np.zeros(len(lm.loops)*2); uvl.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
mi=np.zeros(len(lm.polygons),int); lm.polygons.foreach_get('material_index',mi)
tot=np.zeros(len(lm.polygons),int); lm.polygons.foreach_get('loop_total',tot)
lmi=np.repeat(mi,tot); cab=uv[:,0]>=2
nu=uv.copy()
nu[:,0]=np.where(lmi==0, uv[:,0]*0.5, 0.5+uv[:,0]*0.5); nu[:,1]=uv[:,1]*0.92
nu[cab,0]=(uv[cab,0]-3)*0.98+0.01; nu[cab,1]=0.93+uv[cab,1]*0.065
uvl.data.foreach_set('uv',nu.ravel())
print('loops cabeza', int(cab.sum()))
mat=lm.materials[0]
for p in lm.polygons: p.material_index=0
while len(lm.materials)>1: lm.materials.pop(index=1)
nt=mat.node_tree
for nd in list(nt.nodes):
    if nd.type in ('TEX_IMAGE','NORMAL_MAP'): nt.nodes.remove(nd)
img=bpy.data.images.new('NormalMusculos',RES,RES,alpha=False,float_buffer=False); img.colorspace_settings.name='Non-Color'
tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=img; nt.nodes.active=tx
# --- hornear
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1
bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=float(os.environ.get('JAULA','0.01')); bk.max_ray_distance=float(os.environ.get('RAYO','0.03')); bk.margin=8; bk.normal_space='TANGENT'
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active=low
bpy.ops.object.bake(type='NORMAL')
# limpiar texeles extremos (rayos que fallaron): se rellenan con el promedio de sus vecinos sanos
px=np.array(img.pixels[:]).reshape(RES,RES,4)
t=px[...,:3]*2-1
malo=(t[...,2]<0.55)|(np.abs(t[...,0])>0.7)|(np.abs(t[...,1])>0.7)
malo=malo|np.roll(malo,1,0)|np.roll(malo,-1,0)|np.roll(malo,1,1)|np.roll(malo,-1,1)
print('texeles corregidos', int(malo.sum()))
bueno=(~malo).astype(float); acc=t*bueno[...,None]
for _ in range(40):
    if not malo.any(): break
    k=lambda a: (np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))
    sacc=k(acc); sb=k(bueno)
    nuevo_=(sb>0)&malo
    acc[nuevo_]=sacc[nuevo_]/sb[nuevo_][:,None]; bueno[nuevo_]=1; malo[nuevo_]=False
t=acc/np.maximum(np.linalg.norm(acc,axis=-1,keepdims=True),1e-6)
t[...,2]=np.maximum(t[...,2],0.5); t/=np.linalg.norm(t,axis=-1,keepdims=True)
px[...,:3]=t*0.5+0.5; img.pixels[:]=px.ravel()
img.filepath_raw='/opt/work/out/normal_musculos.png'; img.file_format='PNG'; img.save()
img.pack()
nmap=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx.outputs['Color'],nmap.inputs['Color'])
nt.links.new(nmap.outputs['Normal'],nt.nodes['Principled BSDF'].inputs['Normal'])
bpy.data.objects.remove(hi)
for o in (low,):
    for m in o.modifiers:
        if m.type=='ARMATURE': m.show_viewport=True; m.show_render=True
bpy.ops.wm.save_as_mainfile(filepath="/opt/work/estudio.blend")
print('HORNEADO')
