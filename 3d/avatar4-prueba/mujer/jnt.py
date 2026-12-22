# Estima las articulaciones del lado izquierdo (+X) por cortes transversales: centro de cada corte a lo largo de brazo y pierna
import bpy, os, sys, json, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a[0]))
me = bpy.data.objects['Alto'].data; n = len(me.vertices)
P = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
def linea(p0, p1, rad, pasos=40):
    p0, p1 = np.array(p0), np.array(p1); d = p1 - p0; L = np.linalg.norm(d); d /= L
    out = []
    for t in np.linspace(0, 1, pasos):
        c = p0 + d * L * t
        rel = P - c; s = rel @ d; perp = rel - np.outer(s, d)
        m = (np.abs(s) < 0.006) & (np.linalg.norm(perp, axis=1) < rad)
        if m.sum() < 8: out.append((t, None, 0)); continue
        q = P[m]; cc = (q.min(0) + q.max(0)) / 2
        out.append((t, cc, np.percentile(np.linalg.norm(q - cc, axis=1), 90)))
    return out
r = {}
# brazo: del hombro aproximado a la muñeca aproximada (A-pose)
for nm, p0, p1, rad in [('brazo', (0.19, 0.03, 1.36), (0.39, -0.01, 0.95), 0.065), ('pierna', (0.09, 0.01, 0.86), (0.10, 0.05, 0.08), 0.09)]:
    L = linea(p0, p1, rad)
    r[nm] = [(round(float(t), 3), [round(float(x), 4) for x in c], round(float(rr), 4)) for t, c, rr in L if c is not None]
json.dump(r, open(a[1], 'w'), indent=0)
for nm in r:
    print(nm)
    for t, c, rr in r[nm]: print(f'  t={t:.2f} c={c} r={rr}')
