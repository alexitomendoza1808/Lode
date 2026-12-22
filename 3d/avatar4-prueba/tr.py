# Lleva las zonas de la escultura a la malla ligera: _MUSCULO y _FIBRA por vértice, y un mapa de músculos nítido
# guardado en el canal alfa del mapa normal (id * 12), para que el borde siga el surco aunque la malla sea ligera.
import bpy, os, json, numpy as np
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('seg.blend'))
hi = bpy.data.objects['Alto']; lo = bpy.data.objects['Cuerpo']
MUS = json.load(open('/home/user/lode/3d/avatar/musculos.config.json')); IDS = MUS['ids']
FIB = {}
for r in MUS['reglas']: FIB.setdefault(r['m'], r.get('fibra', [0, 1, 0]))
FIB.update({'pecho_sup': [1, 0.3, 0], 'pecho_med': [1, 0, 0], 'pecho_inf': [1, -0.3, 0], 'abs_sup': [0, 1, 0], 'abs_inf': [0, 1, 0]})
n = len(hi.data.vertices)
lab = np.empty(n, np.float32); hi.data.attributes['_MUSCULO'].data.foreach_get('value', lab); lab = lab.round().astype(int)
H = np.array([hi.matrix_world @ v.co for v in hi.data.vertices])
L = np.array([lo.matrix_world @ v.co for v in lo.data.vertices])
kd = cKDTree(H)
_, j = kd.query(L)
ml = lab[j]
def fibra(P, ids):
    q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)  # coordenadas del cuerpo: x lateral, y arriba, z adelante
    out = np.zeros(len(P))
    for k in np.unique(ids):
        if k == 0: continue
        f = np.array(FIB.get(IDS[k], [0, 1, 0]), float)
        m = ids == k
        for s in (1, -1):
            mm = m & ((q[:, 0] >= 0) if s > 0 else (q[:, 0] < 0))
            g = f.copy(); g[0] *= s; g /= np.linalg.norm(g)
            perp = np.cross(g, [0, 0, 1.0])
            if np.linalg.norm(perp) < 1e-3: perp = np.cross(g, [1.0, 0, 0])
            out[mm] = q[mm] @ (perp / np.linalg.norm(perp))
    return out
def attr(ob, nm, arr):
    at = ob.data.attributes.get(nm) or ob.data.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', arr.astype(np.float32))
attr(lo, '_MUSCULO', ml); attr(lo, '_FIBRA', fibra(L, ml))
for nm in ('_MUS0', '_PROF'):
    if lo.data.attributes.get(nm): lo.data.attributes.remove(lo.data.attributes[nm])
print('vértices por músculo', {IDS[k]: int((ml == k).sum()) for k in np.unique(ml)})
# ---- mapa de músculos en el espacio UV (rasterizado de cada triángulo)
img = lo.data.materials[0].node_tree.nodes['Image Texture'].image
R = img.size[0]
me = lo.data; me.calc_loop_triangles()
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
lt = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3)
vt = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', vt); vt = vt.reshape(-1, 3)
mapa = np.full((R, R), -1, np.int16); P3 = []; PX = []
for t in range(len(lt)):
    A = uv[lt[t]] * R - 0.5; V = L[vt[t]]
    x0, y0 = np.floor(A.min(0)).astype(int); x1, y1 = np.ceil(A.max(0)).astype(int)
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, R - 1) + 1), np.arange(max(y0, 0), min(y1, R - 1) + 1))
    p = np.stack([xs.ravel(), ys.ravel()], 1).astype(float)
    T = np.array([[A[1, 0] - A[0, 0], A[2, 0] - A[0, 0]], [A[1, 1] - A[0, 1], A[2, 1] - A[0, 1]]])
    if abs(np.linalg.det(T)) < 1e-12: continue
    b = np.linalg.solve(T, (p - A[0]).T).T
    w = np.c_[1 - b.sum(1), b]
    ok = (w >= -0.02).all(1)
    if not ok.any(): continue
    P3.append(w[ok] @ V); PX.append(p[ok].astype(int))
P3 = np.concatenate(P3); PX = np.concatenate(PX)
_, jj = kd.query(P3)
mapa[PX[:, 1], PX[:, 0]] = lab[jj]
lleno = mapa >= 0
print('texeles con músculo asignado', int(lleno.sum()), 'de', R * R)
# margen: los texeles vacíos toman el valor del lleno más cercano
yy, xx = np.nonzero(lleno); kd2 = cKDTree(np.c_[yy, xx])
ey, ex = np.nonzero(~lleno); _, k2 = kd2.query(np.c_[ey, ex], distance_upper_bound=16)
okk = k2 < len(yy); mapa[ey[okk], ex[okk]] = mapa[yy[k2[okk]], xx[k2[okk]]]
mapa[mapa < 0] = 0
px = np.array(img.pixels[:], np.float32).reshape(R, R, 4)
px[:, :, 3] = (mapa * 12).astype(np.float32) / 255.0
img.pixels.foreach_set(px.ravel())
img.alpha_mode = 'CHANNEL_PACKED'
img.filepath_raw = os.path.abspath('normal_mask.png'); img.file_format = 'PNG'; img.save(); img.pack()
np.save('mapa.npy', mapa)
from PIL import Image
Image.fromarray((np.flipud(mapa) * 12).astype(np.uint8)).resize((1024, 1024), Image.NEAREST).save('prev/mapa.png')
bpy.data.objects.remove(hi)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('fuente.blend'))
