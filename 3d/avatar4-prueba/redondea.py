# Redondea las formas de los músculos: filtro de mayoría gaussiano en 3D (σ = SIG mm) sobre la escultura, sin cruzar a
# superficies opuestas (normales parecidas). Lee seg_antes_limpia? no: lee seg.blend, guarda seg.blend.
import bpy, os, json, numpy as np
from scipy.spatial import cKDTree
SIG = float(os.environ.get('SIG', 6)) / 1000; IT = int(os.environ.get('IT', 3))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('seg.blend'))
hi = bpy.data.objects['Alto']; me = hi.data; n = len(me.vertices)
IDS = json.load(open('/home/user/lode/3d/avatar/musculos.config.json'))['ids']
at = me.attributes['_MUSCULO']; lab = np.empty(n, np.float32); at.data.foreach_get('value', lab); lab = lab.round().astype(int)
H = np.array([hi.matrix_world @ v.co for v in me.vertices]); N = np.array([v.normal[:] for v in me.vertices])
antes = np.bincount(lab, minlength=len(IDS))
kd = cKDTree(H); nb = kd.query_ball_point(H, 2.5 * SIG)
NL = len(IDS)
for it in range(IT):
    nuevo = lab.copy()
    for i in range(n):
        j = np.array(nb[i]); j = j[N[j] @ N[i] > 0.2]
        w = np.exp(-((H[j] - H[i]) ** 2).sum(1) / (2 * SIG * SIG))
        v = np.bincount(lab[j], weights=w, minlength=NL); nuevo[i] = v.argmax()
    print('pasada', it, 'cambian', int((nuevo != lab).sum())); lab = nuevo
desp = np.bincount(lab, minlength=NL)
for k in range(NL):
    if antes[k] and abs(desp[k] - antes[k]) / antes[k] > 0.05: print(IDS[k], antes[k], '->', desp[k])
at.data.foreach_set('value', lab.astype(np.float32))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('seg.blend'))
