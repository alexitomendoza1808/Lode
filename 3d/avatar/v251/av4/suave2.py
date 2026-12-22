# Mapa de músculos con borde suave (difusión sobre la superficie) y distancia (mm)
# de cada texel al borde de su músculo medida en 3D. Sale mapa.npy y dist.npy (los usa alfa.py).
import os, numpy as np
from scipy.spatial import cKDTree
BMAX = 24.0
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
# v252: fascia toracolumbar (no es músculo, no se enciende): rombo continuo entre los dos dorsales, del sacro a la punta del trapecio.
# En la escultura del hombre venía partida y al redondear quedaba un punto blanco suelto en medio de la espalda.
_med = (np.abs(H[:, 0]) < 0.015) & (H[:, 1] > 0.02)
z0 = np.percentile(H[_med & (lab == 17), 2], 99.5); z1 = np.percentile(H[_med & (lab == 8), 2], 0.5) + 0.004
t = (H[:, 2] - z0) / (z1 - z0); anc = np.interp(t, [-0.05, 0.12, 0.45, 1.0], [0.036, 0.042, 0.027, 0.014])
fas = (lab == 9) & (H[:, 1] > 0.02) & (t > -0.05) & (t < 1) & (np.abs(H[:, 0]) < anc); lab[fas] = 0
print('fascia: z %.3f–%.3f,' % (z0, z1), int(fas.sum()), 'vértices')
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
# v252: contorno redondeado. Las etiquetas de la escultura tienen picos de ~1 cm. Se pasan a puntos repartidos por igual (rejilla
# de PASO mm sobre la malla ligera), se difunden ahí (una capa por músculo; sobre los vértices desiguales de la escultura el
# contorno ondulaba) y cada texel toma el valor interpolado de las capas, no el voto de vértices sueltos: la línea sale continua.
# ANCHO = radio aproximado del redondeo (mm).
from scipy.sparse import csr_matrix
ANCHO = float(os.environ.get('ANCHO', 28)) / 1000; PASO = 0.0022
_kk = np.floor(P3 / PASO).astype(np.int64); _kk -= _kk.min(0); _m = _kk.max(0) + 1
_id = (_kk[:, 0] * _m[1] + _kk[:, 1]) * _m[2] + _kk[:, 2]; _, _inv = np.unique(_id, return_inverse=True); _n = np.bincount(_inv)
Q = np.stack([np.bincount(_inv, P3[:, c]) / _n for c in range(3)], 1)
kd = cKDTree(H); lq = lab[kd.query(Q)[1]]; NL = lab.max() + 1
_kq = cKDTree(Q); _d, _j = _kq.query(Q, k=17); _w = np.exp(-(_d / (1.3 * PASO)) ** 2 / 2); _w /= _w.sum(1)[:, None]
_M = csr_matrix((_w.ravel().astype(np.float32), (np.repeat(np.arange(len(Q)), 17), _j.ravel())), shape=(len(Q), len(Q)))
_var = np.mean((_w * _d ** 2).sum(1)); _pasos = max(1, int(np.ceil(ANCHO ** 2 / _var / 2)))
U = np.eye(NL, dtype=np.float32)[lq]
for _ in range(_pasos): U = _M @ U
print('contorno redondeado:', len(Q), 'puntos,', _pasos, 'pasos, cambian', int((U.argmax(1) != lq).sum()))
_d, _j = _kq.query(P3, k=10); _w = np.exp(-(_d / (1.1 * PASO)) ** 2 / 2); _w /= _w.sum(1)[:, None]
vot = np.zeros((len(P3), NL), np.float32)
for c in range(10): vot += U[_j[:, c]] * _w[:, c, None]
tl = vot.argmax(1)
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
