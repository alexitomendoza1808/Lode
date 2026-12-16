# LODE · prueba avatar 2 · pasa a cada vértice del cuerpo el músculo más cercano de la nube de mapear.py.
# Uso: python -I asignar.py <humano.blend> <mapa.npz> <salida.blend>
# Escribe en la malla: _MUSCULO (id de la app), _FINO (músculo de Z-Anatomy, para el relieve) y _FIBRA (coordenada de estrías).
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from etiquetas import Etiquetador, IDS, dominante
HUM, MAPA, SAL = sys.argv[1:4]
E = Etiquetador(MAPA)
bpy.ops.wm.open_mainfile(filepath=HUM)
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; me = [o for o in bpy.data.objects if o.type == 'MESH'][0]
co = np.empty(len(me.data.vertices) * 3, np.float32); me.data.vertices.foreach_get('co', co)
Mw = np.array(me.matrix_world); V = co.reshape(-1, 3) @ Mw[:3, :3].T + Mw[:3, 3]
def cab(n): return np.array(rig.matrix_world @ rig.data.bones['mixamorig:' + n].head_local)
dom = dominante(me, {b.name for b in rig.data.bones})
g = me.vertex_groups.get('nippleTip')
pz = None
if g:
    pts = [tuple(me.matrix_world @ v.co) for v in me.data.vertices if v.co.x > 0 and any(x.group == g.index and x.weight > 0.5 for x in v.groups)]
    if pts: pz = np.array([np.mean([p[0] for p in pts]), np.mean([p[2] for p in pts])]); print('pezón', pz)
mus, fino, fibc = E.etiquetar(V, dom, cab('Hips')[2], cab('Neck')[2], abs(cab('LeftArm')[0]), pz)
md = me.data
def attr(nombre, arr):
    at = md.attributes.get(nombre) or md.attributes.new(nombre, 'FLOAT', 'POINT')
    at.data.foreach_set('value', arr.astype(np.float32))
attr('_MUSCULO', mus); attr('_FINO', fino.astype(float)); attr('_FIBRA', fibc)
print('vértices por músculo', {IDS[k]: int((mus == k).sum()) for k in range(len(IDS)) if (mus == k).sum()})
json.dump(E.nombres, open(SAL.replace('.blend', '_finos.json'), 'w'), ensure_ascii=False)
bpy.ops.wm.save_as_mainfile(filepath=SAL)
