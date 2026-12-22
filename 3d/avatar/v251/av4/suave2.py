# Mapa de músculos con borde suave (voto gaussiano de los vértices de la escultura, σ = 2.5 mm) y distancia (mm)
# de cada texel al borde de su músculo medida en 3D. Sale mapa.npy y dist.npy (los usa alfa.py).
import os, numpy as np
from scipy.spatial import cKDTree
BMAX = 24.0; SIG = float(os.environ.get('SIG', 2.5)) / 1000
_E = np.load('musculos_entrada.npz')   # etiquetas y malla sacadas de seg.blend (escultura «Alto» + «Cuerpo»)
lab = _E['lab'].astype(int); H = _E['H'].astype(float); L = _E['L'].astype(float)
# v250 (referencia de Alejandro): el cuádriceps cubre todo el frente del muslo, también la parte interna (vasto interno
# sobre la rodilla y la franja alta interna). Lo que era aductor delante pasa a cuádriceps. Frente = -Y, arriba = +Z.
if os.environ.get('CUAD_INT', '1') == '1':
    iq, ia, ii = 18, 20, 19
    lado = H[:, 0] > 0; m3 = lado & np.isin(lab, [iq, ia, ii])
    z = H[m3, 2]; A_ = np.c_[z, np.ones_like(z)]
    cx = np.linalg.lstsq(A_, H[m3, 0], rcond=None)[0]; cy = np.linalg.lstsq(A_, H[m3, 1], rcond=None)[0]
    zq = H[lado & (lab == iq), 2]; z0, z1 = zq.min(), zq.max()
    ax_ = np.abs(H[:, 0]); hq = (H[:, 2] - z0) / (z1 - z0)
    th = np.degrees(np.arctan2(ax_ - (cx[0] * H[:, 2] + cx[1]), -(H[:, 1] - (cy[0] * H[:, 2] + cy[1]))))
    sm_ = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    lim = -100 + 30 * sm_((hq - 0.5) / 0.45)
    cam = (lab == ia) & (hq > 0.04) & (hq < 1.08) & (th > lim)
    lab[cam] = iq
    print('cuádriceps interno: vértices que pasan de aductor', int(cam.sum()))
R = int(_E['R']); uv = _E['uv'].reshape(-1, 2); lt = _E['lt'].reshape(-1, 3); vt = _E['vt'].reshape(-1, 3)
P3 = []; PX = []
for t in range(len(lt)):
    A = uv[lt[t]] * R - 0.5; V = L[vt[t]]
    x0, y0 = np.floor(A.min(0)).astype(int); x1, y1 = np.ceil(A.max(0)).astype(int)
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, R - 1) + 1), np.arange(max(y0, 0), min(y1, R - 1) + 1))
    p = np.stack([xs.ravel(), ys.ravel()], 1).astype(float)
    T = np.array([[A[1, 0] - A[0, 0], A[2, 0] - A[0, 0]], [A[1, 1] - A[0, 1], A[2, 1] - A[0, 1]]])
    if abs(np.linalg.det(T)) < 1e-12: continue
    w2 = np.linalg.solve(T, (p - A[0]).T).T; w = np.c_[1 - w2.sum(1), w2]
    ok = (w >= -0.02).all(1)
    if ok.any(): P3.append(w[ok] @ V); PX.append(p[ok].astype(int))
P3 = np.concatenate(P3); PX = np.concatenate(PX)
# el punto de la malla ligera se proyecta a la escultura (vértice más cercano) para no medir sobre la malla reducida
kd = cKDTree(H)
dd, jj = kd.query(P3, k=24)
W = np.exp(-(dd / SIG) ** 2 / 2)
NL = lab.max() + 1
vot = np.zeros((len(P3), NL))
for c in range(24): np.add.at(vot, (np.arange(len(P3)), lab[jj[:, c]]), W[:, c])
tl = vot.argmax(1)
print('texeles', len(P3), 'cambian respecto al vecino más cercano', int((tl != lab[jj[:, 0]]).sum()))
mapa = np.full((R, R), -1, np.int16); mapa[PX[:, 1], PX[:, 0]] = tl
G = np.full((R, R, 3), np.nan, np.float32); G[PX[:, 1], PX[:, 0]] = P3
# puntos de borde: punto medio de texeles vecinos (reales, de la misma isla: a menos de 4 mm en 3D) con distinto músculo
bp = []; bpa = []
for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
    a = mapa[max(0, -dy):R - max(0, dy), max(0, -dx):R - max(0, dx)] if False else None
    A_ = mapa[0:R - dy, max(0, -dx):R - max(0, dx)]; B_ = mapa[dy:R, max(0, dx):R - max(0, -dx) if dx < 0 else R]
    B_ = mapa[dy:R, (dx if dx > 0 else 0):(R if dx >= 0 else R + dx)]; A_ = mapa[0:R - dy, (0 if dx >= 0 else -dx):(R - dx if dx > 0 else R)]
    GA = G[0:R - dy, (0 if dx >= 0 else -dx):(R - dx if dx > 0 else R)]; GB = G[dy:R, (dx if dx > 0 else 0):(R if dx >= 0 else R + dx)]
    m = (A_ >= 0) & (B_ >= 0) & (A_ != B_)
    pa_, pb_ = GA[m], GB[m]; cerca = np.linalg.norm(pa_ - pb_, axis=1) < 0.004
    bp.append(((pa_ + pb_) / 2)[cerca]); bpa.append(np.sort(np.c_[A_[m], B_[m]], 1)[cerca])
bp = np.concatenate(bp); bpa = np.concatenate(bpa)
print('puntos de borde', len(bp))
d = np.full(len(P3), BMAX)
for k in np.unique(tl):
    m = (bpa == k).any(1)
    if not m.any(): continue
    sel = tl == k; q, _ = cKDTree(bp[m]).query(P3[sel], distance_upper_bound=BMAX / 1000)
    d[sel] = np.minimum(q * 1000, BMAX)
D = np.full((R, R), -1.0); D[PX[:, 1], PX[:, 0]] = d
lleno = mapa >= 0; yy, xx = np.nonzero(lleno); kd2 = cKDTree(np.c_[yy, xx])
ey, ex = np.nonzero(~lleno); _, k2 = kd2.query(np.c_[ey, ex], distance_upper_bound=16)
okk = k2 < len(yy)
mapa[ey[okk], ex[okk]] = mapa[yy[k2[okk]], xx[k2[okk]]]; D[ey[okk], ex[okk]] = D[yy[k2[okk]], xx[k2[okk]]]
mapa[mapa < 0] = 0; D[D < 0] = BMAX
np.save('mapa.npy', mapa); np.save('dist.npy', D)
from PIL import Image
Image.fromarray((np.flipud(D) / BMAX * 255).astype(np.uint8)).resize((1024, 1024)).save('prev/dist.png')
print('listo', np.percentile(d, [1, 10, 50]))
