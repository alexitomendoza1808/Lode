# Mujer: simétrica (el lado -X se copia en +X) y cara/cuello lisos (Taubin local). Entrada alto.blend (Alto) -> alto2.blend
import bpy, bmesh, os, sys, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0]))
o = bpy.data.objects['Alto']; me = o.data
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bm.to_mesh(me); bm.free(); me.update()
n = len(me.vertices)
co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64)
ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
# 1) mejillas y comisuras (relieve de músculos de la cara): Laplaciano fuerte dentro de un elipsoide por lado
z, y, x = co[:, 2], co[:, 1], co[:, 0]
deg = np.bincount(ed.ravel(), minlength=n).astype(float)
def suavizar(w, its, lams):
    global co
    for it in range(its):
        for lam in lams:
            acc = np.zeros((n, 3)); np.add.at(acc, ed[:, 0], co[ed[:, 1]]); np.add.at(acc, ed[:, 1], co[ed[:, 0]])
            co += (lam * w)[:, None] * (acc / np.maximum(deg, 1)[:, None] - co)
CX, CZ, RX, RZ = float(os.environ.get('CX', .047)), float(os.environ.get('CZ', 1.612)), float(os.environ.get('RX', .03)), float(os.environ.get('RZ', .042))
dm = np.sqrt(((np.abs(x) - CX) / RX) ** 2 + ((z - CZ) / RZ) ** 2)
wc = np.clip(1.6 - dm, 0, 1) ** 1.2 * np.clip((0.02 - y) / 0.02, 0, 1)
me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()
# copia de la cabeza re-mallada en vóxeles (cierra las grietas entre músculos) y suavizada; las mejillas se proyectan sobre ella
cab = o.copy(); cab.data = me.copy(); bpy.context.scene.collection.objects.link(cab)
rm = cab.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = float(os.environ.get('VOX', 0.005))
sm = cab.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.8; sm.iterations = int(os.environ.get('SMI', 12))
bpy.context.view_layer.objects.active = cab
bpy.ops.object.modifier_apply(modifier='rm')
# solo la capa exterior (el re-mallado deja huecos interiores como piezas sueltas)
bmc = bmesh.new(); bmc.from_mesh(cab.data); bmc.verts.ensure_lookup_table(); vis = set(); piezas = []
for v0 in bmc.verts:
    if v0.index in vis: continue
    pila = [v0]; vis.add(v0.index); comp = []
    while pila:
        v = pila.pop(); comp.append(v)
        for e in v.link_edges:
            u = e.other_vert(v)
            if u.index not in vis: vis.add(u.index); pila.append(u)
    piezas.append(comp)
piezas.sort(key=len, reverse=True); print('cabeza: piezas', [len(p) for p in piezas[:5]])
bmesh.ops.delete(bmc, geom=[v for p in piezas[1:] for v in p], context='VERTS'); bmc.to_mesh(cab.data); bmc.free()
bpy.ops.object.modifier_apply(modifier='sm')
vg = o.vertex_groups.new(name='mejilla')
for i in np.nonzero(wc > 0)[0]: vg.add([int(i)], float(wc[i]), 'REPLACE')
sw = o.modifiers.new('sw', 'SHRINKWRAP'); sw.target = cab; sw.wrap_method = 'NEAREST_SURFACEPOINT'; sw.vertex_group = 'mejilla'
bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='sw')
o.vertex_groups.remove(o.vertex_groups['mejilla']); bpy.data.objects.remove(cab)
co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64)
suavizar(wc, 30, (0.55, -0.58))
# 2) cara y cuello: Taubin suave para quitar las fibras finas sin encoger
w = np.clip((z - 1.40) / 0.06, 0, 1) * np.clip((1.70 - z) / 0.03, 0, 1) * np.clip((0.07 - y) / 0.03, 0, 1)
suavizar(w, int(os.environ.get('IT', 40)), (0.55, -0.58))
me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()
print('verts', n, 'mejillas', int((wc > 0).sum()), 'cara', int((w > 0).sum()))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[1]))
