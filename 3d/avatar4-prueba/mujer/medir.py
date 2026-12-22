import bpy, os, sys, numpy as np
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0]))
o = bpy.data.objects.get('Cuerpo') or bpy.data.objects['Alto']; me = o.data; n = len(me.vertices)
P = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', P); P = (np.array(o.matrix_world)[:3, :3] @ P.reshape(-1, 3).T).T + np.array(o.matrix_world)[:3, 3]
print('obj', o.name, 'n', n, 'min', P.min(0).round(3), 'max', P.max(0).round(3))
x, y, z = P.T
for zz in np.arange(0.0, 1.80, 0.04):
    m = np.abs(z - zz) < 0.005
    c = m & (np.abs(x) < 0.25)
    if c.sum() < 5: continue
    q = P[c]
    # tronco (|x| pequeño) y extremos
    print(f'z={zz:.2f} xmax={q[:,0].max():.3f} ymin={q[:,1].min():.3f} ymax={q[:,1].max():.3f}  all xmax={P[m][:,0].max():.3f}')
# pie: punta y talón
f = P[(z < 0.1) & (x > 0)]
print('pie L: ymin', f[:,1].min().round(3), 'ymax', f[:,1].max().round(3), 'x', f[:,0].mean().round(3))
h = P[(x > 0.33)]
print('mano L: zmin', h[:,2].min().round(3), 'punto mas bajo', h[h[:,2].argmin()].round(3))
