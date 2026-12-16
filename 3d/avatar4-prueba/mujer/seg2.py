import bpy, os, numpy as np
from scipy.spatial import cKDTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('seg_v1.blend'))
o = bpy.data.objects['Alto']; n = len(o.data.vertices)
lab = np.empty(n, np.float32); o.data.attributes['_MUSCULO'].data.foreach_get('value', lab)
H0 = np.array([o.matrix_world @ v.co for v in o.data.vertices])
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rig2.blend'))
hi = bpy.data.objects['Alto']
H = np.array([hi.matrix_world @ v.co for v in hi.data.vertices])
d, j = cKDTree(H0).query(H); l2 = lab[j]; l2[np.abs(H[:, 0]) > float(os.environ.get("XMANO", 0.66))] = 0
at = hi.data.attributes.new('_MUSCULO', 'FLOAT', 'POINT'); at.data.foreach_set('value', l2)
print('sin pareja cercana', int((d > 0.01).sum()))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('seg.blend'))
