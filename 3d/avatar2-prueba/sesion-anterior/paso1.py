# Paso 1: humano MakeHuman (CC0) con rig Mixamo, sin geometría auxiliar, cabeza lisa de maniquí, puntos de referencia.
import bpy, os, sys, json, importlib, addon_utils, bmesh, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
HS = importlib.import_module('bl_ext.user_default.mpfb.services.humanservice').HumanService
TS = importlib.import_module('bl_ext.user_default.mpfb.services.targetservice').TargetService
macro = TS.get_default_macro_info_dict()
macro.update({'gender': 1.0, 'age': 0.5, 'muscle': 1.0, 'weight': 0.58, 'proportions': 0.85, 'height': 0.58})
macro['race'] = {'asian': 0.2, 'caucasian': 0.5, 'african': 0.3}
bm_ = HS.create_human(macro_detail_dict=macro, mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True)
rig = HS.add_builtin_rig(bm_, 'mixamo', import_weights=True)
me = bm_
# los modificadores de forma (targets) se fijan: shape keys -> malla
bpy.context.view_layer.objects.active = me
if me.data.shape_keys:
    me.shape_key_add(name='mix', from_mix=True)
    for k in list(me.data.shape_keys.key_blocks)[:-1]: me.shape_key_remove(k)
    me.shape_key_remove(me.data.shape_keys.key_blocks[0])
co = np.array([v.co for v in me.data.vertices]); mw = np.array(me.matrix_world); co = co @ mw[:3, :3].T + mw[:3, 3]
G = {g.name: g.index for g in me.vertex_groups}
def centro(nombre):
    gi = G[nombre]; idx = [v.index for v in me.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
    return co[idx].mean(0)
L = {}
for lado in 'lr':
    for k, j in (('hombro', 'shoulder'), ('codo', 'elbow'), ('muneca', 'hand'), ('cadera', 'upper-leg'), ('rodilla', 'knee'), ('tobillo', 'ankle')):
        L[k + '_' + lado] = centro('joint-%s-%s' % (lado, j))
L['yugular'] = None; L['craneo'] = co[:, 2].max()
L['cuello'] = centro('joint-neck'); L['cabeza'] = centro('joint-head')
print({k: (np.round(v, 3) if v is not None else None) for k, v in L.items()})
# solo el cuerpo
for m in list(me.modifiers):
    if m.type == 'MASK': me.modifiers.remove(m)
bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); bm.from_mesh(me.data)
dl = bm.verts.layers.deform.active
gb = G['body']
quitar = [v for v in bm.verts if not (gb in v[dl] and v[dl][gb] > 0.5)]
bmesh.ops.delete(bm, geom=quitar, context='VERTS')
borde = [e for e in bm.edges if e.is_boundary]
print('aristas de borde', len(borde))
r = bmesh.ops.holes_fill(bm, edges=borde, sides=0)
print('agujeros cerrados', len(r['faces']))
bm.to_mesh(me.data); bm.free()
me.data.update()
# cabeza lisa (Taubin, sin encoger) con peso por el hueso Head
gh = G.get('mixamorig:Head'); gn = G.get('mixamorig:Neck')
n = len(me.data.vertices)
w = np.zeros(n)
for v in me.data.vertices:
    for g in v.groups:
        if g.group == gh: w[v.index] = max(w[v.index], g.weight)
w = np.clip((w - 0.35) / 0.45, 0, 1)
P = np.array([v.co for v in me.data.vertices])
vec = [[] for _ in range(n)]
for e in me.data.edges:
    a, b = e.vertices; vec[a].append(b); vec[b].append(a)
idx = np.nonzero(w > 0)[0]
for it in range(80):
    for lam in (0.5, -0.53):
        A = np.array([P[vec[i]].mean(0) for i in idx])
        P[idx] += (lam * w[idx])[:, None] * (A - P[idx])
for v, p in zip(me.data.vertices, P): v.co = p
me.data.update()
print('vértices', len(me.data.vertices), 'triángulos', sum(len(p.vertices) - 2 for p in me.data.polygons))
json.dump({k: (list(map(float, v)) if hasattr(v, '__len__') else float(v)) for k, v in L.items() if v is not None}, open('mh_ref.json', 'w'))
me.name = 'Cuerpo'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('h2.blend'))
