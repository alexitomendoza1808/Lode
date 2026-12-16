# Quita islas pequeñas de la segmentación (componentes conexas de un mismo músculo con pocos vértices): toman la
# etiqueta mayoritaria de su contorno. Guarda en seg.blend (_MUSCULO).
import bpy, os, json, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('seg.blend'))
hi = bpy.data.objects['Alto']; n = len(hi.data.vertices)
IDS = json.load(open('/home/user/lode/3d/avatar/musculos.config.json'))['ids']
at = hi.data.attributes['_MUSCULO']; lab = np.empty(n, np.float32); at.data.foreach_get('value', lab); lab = lab.round().astype(int)
E = np.empty(len(hi.data.edges) * 2, np.int32); hi.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
MIN = int(os.environ.get('MIN', 400))
for it in range(4):
    s = lab[E[:, 0]] == lab[E[:, 1]]; e = E[s]
    G = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    nc, comp = connected_components(G, directed=False)
    tam = np.bincount(comp)
    peq = tam[comp] < MIN
    if not peq.any(): break
    cambios = 0
    for c in np.unique(comp[peq]):
        vs = np.nonzero(comp == c)[0]; vm = np.zeros(n, bool); vm[vs] = True
        bd = E[vm[E[:, 0]] ^ vm[E[:, 1]]]; otros = np.where(vm[bd[:, 0]], bd[:, 1], bd[:, 0])
        if len(otros) == 0: continue
        nuevo = np.bincount(lab[otros]).argmax()
        if it == 0 and len(vs) > 30: print('isla', IDS[lab[vs[0]]], len(vs), '->', IDS[nuevo])
        lab[vs] = nuevo; cambios += len(vs)
    print('pasada', it, 'vértices cambiados', cambios)
at.data.foreach_set('value', lab.astype(np.float32))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('seg.blend'))
