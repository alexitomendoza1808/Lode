# LODE · prueba avatar 2 · relieve muscular: una copia subdividida del cuerpo se abomba en el centro de cada músculo de
# Z-Anatomy y se hunde en sus bordes (surcos entre músculos, línea alba e intersecciones del recto abdominal); el
# relieve se hornea en un mapa normal (espacio tangente, convención OpenGL) para la malla baja.
# Uso: python -I hornear.py <humano_m.blend> <mapa.npz> <salida.blend> <normal.png> [resolución]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy, bmesh
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from etiquetas import Etiquetador, dominante
SRC, MAPA, SAL, PNG = sys.argv[1:5]; RES = int(sys.argv[5]) if len(sys.argv) > 5 else 2048
E = Etiquetador(MAPA)
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; lo = [o for o in bpy.data.objects if o.type == 'MESH'][0]
def cab(n): return np.array(rig.matrix_world @ rig.data.bones['mixamorig:' + n].head_local)
hip, cue, xh = cab('Hips')[2], cab('Neck')[2], abs(cab('LeftArm')[0])

# ---- copia alta (Catmull-Clark x2)
hi = lo.copy(); hi.data = lo.data.copy(); hi.name = 'alto'; sc.collection.objects.link(hi)
for m in list(hi.modifiers): hi.modifiers.remove(m)
hi.parent = None; hi.matrix_world = lo.matrix_world.copy()
sd = hi.modifiers.new('sub', 'SUBSURF'); sd.levels = sd.render_levels = 2
bpy.context.view_layer.objects.active = hi
bpy.ops.object.modifier_apply(modifier='sub')
md = hi.data
n = len(md.vertices)
co = np.empty(n * 3, np.float32); md.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
Mw = np.array(hi.matrix_world); V = co @ Mw[:3, :3].T + Mw[:3, 3]
dom = dominante(hi, {b.name for b in rig.data.bones})
print('alto', n, 'vértices')
g = lo.vertex_groups.get('nippleTip')
pz = None
if g:
    pts = [tuple(lo.matrix_world @ v.co) for v in lo.data.vertices if v.co.x > 0 and any(x.group == g.index and x.weight > 0.5 for x in v.groups)]
    if pts: pz = np.array([np.mean([p[0] for p in pts]), np.mean([p[2] for p in pts])]); print('pezón', pz)
mus, fino, fibc = E.etiquetar(V, dom, hip, cue, xh, pz)
lab = fino.copy()
# recto abdominal: 3 intersecciones tendinosas (4 cuadros por lado, el de abajo más largo)
for k, nm in enumerate(E.nombres):
    if not nm.startswith('Rectus abdominis'): continue
    m = lab == k
    if m.sum() < 20: continue
    z = V[m, 2]; u = (z - np.percentile(z, 1)) / (np.percentile(z, 99) - np.percentile(z, 1))
    banda = np.digitize(u, [0.36, 0.58, 0.79])
    lab[m] = 100000 + k * 10 + banda
# ---- distancia (por la superficie) al borde entre músculos distintos
ed = np.empty(len(md.edges) * 2, np.int32); md.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
a, b = ed[:, 0], ed[:, 1]
ln = np.linalg.norm(V[a] - V[b], axis=1)
borde = np.zeros(n, bool)
x = (lab[a] != lab[b]) & (lab[a] >= 0) & (lab[b] >= 0)
borde[a[x]] = True; borde[b[x]] = True
G = csr_matrix((np.concatenate([ln, ln]), (np.concatenate([a, b]), np.concatenate([b, a]))), shape=(n, n))
src = np.nonzero(borde)[0]
print('vértices de borde', len(src))
dist = dijkstra(G, directed=False, indices=src, min_only=True, limit=0.06)
dist[~np.isfinite(dist)] = 0.06
# ---- altura: abombado suave en el centro, surco en el borde
es_abs = lab >= 100000
R = np.where(es_abs, 0.018, 0.032); A = np.where(es_abs, 0.0065, 0.0085)
s = np.clip(dist / R, 0, 1)
h = A * (1 - (1 - s) ** 2)
h[lab < 0] = A[lab < 0] * 1.0  # sin músculo (cabeza, manos, pies): sin relieve, a la altura de los centros
# transición suave hacia las zonas sin músculo
m0 = lab < 0
nb = np.zeros(n); cnt = np.zeros(n)
for it in range(3):
    np.add.at(nb, a, h[b]); np.add.at(nb, b, h[a]); np.add.at(cnt, a, 1); np.add.at(cnt, b, 1)
    h = np.where(cnt > 0, 0.5 * h + 0.5 * nb / np.maximum(cnt, 1), h); nb[:] = 0; cnt[:] = 0
nr = np.empty(n * 3, np.float32); md.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3)
co2 = co + nr * (h - h.mean())[:, None]
md.vertices.foreach_set('co', co2.astype(np.float32).ravel()); md.update()

# ---- horneado del mapa normal en la malla baja
img = bpy.data.images.new('lode_normal', RES, RES, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('piel'); mat.use_nodes = True; nt = mat.node_tree
bs = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
nm_ = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx.outputs['Color'], nm_.inputs['Color']); nt.links.new(nm_.outputs['Normal'], bs.inputs['Normal'])
lo.data.materials.clear(); lo.data.materials.append(mat)
for nd in nt.nodes: nd.select = False
tx.select = True; nt.nodes.active = tx
hi.data.materials.clear(); hi.data.materials.append(bpy.data.materials.new('alto'))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
for o in bpy.context.selected_objects: o.select_set(False)
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
sc.render.bake.margin = 12
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.05)
img.filepath_raw = PNG; img.file_format = 'PNG'; img.save()
img.pack()
bpy.data.objects.remove(hi)
bpy.ops.wm.save_as_mainfile(filepath=SAL)
print('listo', PNG)
