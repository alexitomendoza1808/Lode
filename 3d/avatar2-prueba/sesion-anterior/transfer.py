# Ajusta los músculos de Z-Anatomy al cuerpo de MakeHuman (en su pose A) y asigna a cada punto del cuerpo su músculo LODE.
import numpy as np, json
from mathutils.bvhtree import BVHTree
from mathutils import Vector
IDS = ['', 'pecho_sup','pecho_med','pecho_inf','delt_ant','delt_lat','delt_post','trap_sup','trap_med','dorsal','romboides',
       'biceps','triceps','antebrazo','abs_sup','abs_inf','oblicuos','gluteos','cuadriceps','isquios','aductores','pantorrillas']
I = {k: i for i, k in enumerate(IDS)}
BRAZO = {'biceps', 'triceps', 'delt_ant', 'delt_lat', 'delt_post_d'}
def ss(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a.dot(b); s = np.linalg.norm(v)
    if s < 1e-8: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * ((1 - c) / s ** 2)
class Limb:
    def __init__(s, A0, A1, B0, B1):
        s.A0, s.B0 = A0, B0; s.a = A1 - A0; s.la = np.linalg.norm(s.a); s.au = s.a / s.la
        b = B1 - B0; s.lb = np.linalg.norm(b); s.R = rot(s.a, b); s.k = s.lb / s.la
    def t(s, p): return (p - s.A0) @ s.au / s.la
    def d(s, p): q = p - s.A0; return np.linalg.norm(q - np.outer(q @ s.au, s.au), axis=1)
    def __call__(s, p):
        q = p - s.A0; ax = q @ s.au; q = q + np.outer(ax * (s.k - 1), s.au)
        return s.B0 + q @ s.R.T
def preparar(za, info, ref, P_mh, torso_mh):
    """za: npz; info: lista; ref: puntos MH; P_mh: vértices del cuerpo; torso_mh: máscara de vértices del tronco."""
    V, F, M = za['V'], za['F'], za['M']
    Lz = {k[2:]: za[k] for k in za.files if k.startswith('L_')}
    Lm = {k: np.array(v) for k, v in ref.items()}
    nombreM = np.array([x['m'] for x in info]); nomb = np.array([x['nombre'] for x in info])
    # id LODE por triángulo (y cortes por altura en Z-Anatomy)
    tm = nombreM[M].copy()
    zc = V[F].mean(1)[:, 2]
    for base, cortes in (('abs', None), ('pecho_med', None)):
        sel = tm == base
        z0, z1 = zc[sel].min(), zc[sel].max()
        if base == 'abs': tm[sel] = np.where(zc[sel] > z0 + 0.5 * (z1 - z0), 'abs_sup', 'abs_inf')
        else: tm[sel] = np.where(zc[sel] < z0 + 0.3 * (z1 - z0), 'pecho_inf', 'pecho_med')
    # región de cada vértice de Z-Anatomy según el músculo al que pertenece
    vm = np.empty(len(V), dtype=object); vm[F[:, 0]] = nombreM[M]; vm[F[:, 1]] = nombreM[M]; vm[F[:, 2]] = nombreM[M]
    vn = np.empty(len(V), dtype=object); vn[F.ravel()] = np.repeat(nomb[M], 3)
    # 1) tronco: alturas por tramos + anchura y fondo medidos por bandas
    za_z = [Lz['tobillo_l'][2], Lz['rodilla_l'][2], Lz['cadera_l'][2], Lz['hombro_l'][2], Lz['craneo'][2]]
    mh_z = [Lm['tobillo_l'][2], Lm['rodilla_l'][2], Lm['cadera_l'][2], Lm['hombro_l'][2], Lm['craneo'] - 0.006]
    fz = lambda z: np.interp(z, za_z, mh_z, left=None, right=None) + np.where(z > za_z[-1], (z - za_z[-1]) * (mh_z[-1] - mh_z[-2]) / (za_z[-1] - za_z[-2]), 0)
    tor_za = np.isin(vm, ['pecho_sup', 'pecho_med', 'pecho_inf', 'dorsal', 'trap_sup', 'trap_med', 'romboides', 'abs', 'oblicuos', 'gluteos'])
    Pz = V[tor_za].copy(); Pz[:, 2] = fz(Pz[:, 2])
    Pm = P_mh[torso_mh]
    zb = np.linspace(Lm['cadera_l'][2] - 0.05, Lm['hombro_l'][2] + 0.02, 14)
    zm, sx, sy, cyz, cym = [], [], [], [], []
    for a, b in zip(zb, zb[1:]):
        A = Pz[(Pz[:, 2] >= a) & (Pz[:, 2] < b)]; B = Pm[(Pm[:, 2] >= a) & (Pm[:, 2] < b)]
        if len(A) < 50 or len(B) < 20: continue
        ax_ = np.percentile(np.abs(A[:, 0]), 97); bx_ = np.percentile(np.abs(B[:, 0]), 97)
        ay = np.percentile(A[:, 1], [2, 98]); by = np.percentile(B[:, 1], [2, 98])
        zm.append((a + b) / 2); sx.append(bx_ / ax_); sy.append((by[1] - by[0]) / (ay[1] - ay[0])); cyz.append(ay.mean()); cym.append(by.mean())
    zm = np.array(zm)
    k = np.ones(3) / 3
    sm = lambda x: np.convolve(np.pad(x, 1, mode='edge'), k, 'valid')
    sx, sy, cyz, cym = map(lambda x: sm(np.array(x)), (sx, sy, cyz, cym))
    print('tronco: escala x', np.round(sx, 2), 'y', np.round(sy, 2))
    def torso(p):
        z = fz(p[:, 2]); q = np.empty_like(p)
        q[:, 0] = p[:, 0] * np.interp(z, zm, sx); q[:, 1] = (p[:, 1] - np.interp(z, zm, cyz)) * np.interp(z, zm, sy) + np.interp(z, zm, cym); q[:, 2] = z
        return q
    W = torso(V)
    for lado, s in (('l', 1), ('r', -1)):
        mask = (V[:, 0] * s) > 0
        up = Limb(Lz['hombro_' + lado], Lz['codo_' + lado], Lm['hombro_' + lado], Lm['codo_' + lado])
        fo = Limb(Lz['codo_' + lado], Lz['muneca_' + lado], Lm['codo_' + lado], Lm['muneca_' + lado])
        th = Limb(Lz['cadera_' + lado], Lz['rodilla_' + lado], Lm['cadera_' + lado], Lm['rodilla_' + lado])
        sh = Limb(Lz['rodilla_' + lado], Lz['tobillo_' + lado], Lm['rodilla_' + lado], Lm['tobillo_' + lado])
        p = V[mask]; m = vm[mask]; base = W[mask]
        tu = up.t(p); du = up.d(p); tf = fo.t(p); tt = th.t(p); ts = sh.t(p)
        brazo = np.isin(m, ['biceps', 'triceps', 'delt_ant', 'delt_lat', 'delt_post'])
        ante = m == 'antebrazo'
        tor = np.isin(m, ['pecho_sup', 'pecho_med', 'pecho_inf', 'dorsal'])
        wf = np.where(ante, 1.0, np.where(brazo, ss(0.92, 1.08, tu), 0))
        wu = np.where(brazo, 1.0, np.where(tor, ss(0.05, 0.35, tu) * ss(0.09, 0.05, du), 0)) * (1 - wf)
        # deltoide posterior/infraespinoso: solo lo que está sobre el brazo sigue al brazo
        dp = (m == 'delt_post') & np.array(['deltoid' not in x for x in vn[mask]])
        wu = np.where(dp, ss(0.0, 0.25, tu) * ss(0.08, 0.04, du), wu)
        pier = np.isin(m, ['cuadriceps', 'isquios', 'aductores'])
        pant = m == 'pantorrillas'
        ws = np.where(pant, 1.0, np.where(pier, ss(0.92, 1.05, tt), 0))
        wt = np.where(pier, ss(-0.08, 0.12, tt), np.where(m == 'gluteos', ss(0.1, 0.4, tt), 0)) * (1 - ws)
        wt = np.where(pant, 0, wt)
        res = base * (1 - wu - wf - wt - ws)[:, None] + up(p) * wu[:, None] + fo(p) * wf[:, None] + th(p) * wt[:, None] + sh(p) * ws[:, None]
        W[mask] = res
    return W, F, M, tm, nomb, vm
def ejes(W, F, M, n):
    ax = np.zeros((n, 3))
    for k in range(n):
        idx = np.unique(F[M == k])
        if len(idx) < 4: ax[k] = (0, 0, 1); continue
        P = W[idx] - W[idx].mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False); ax[k] = vt[0]
    return ax
CLASES = {
  'brazo': ['delt_ant', 'delt_lat', 'delt_post', 'biceps', 'triceps', 'pecho_sup', 'pecho_med', 'dorsal', 'antebrazo'],
  'antebrazo': ['antebrazo', 'biceps', 'triceps'],
  'tronco': ['pecho_sup', 'pecho_med', 'pecho_inf', 'delt_ant', 'delt_lat', 'delt_post', 'trap_sup', 'trap_med', 'dorsal', 'romboides', 'abs_sup', 'abs_inf', 'oblicuos', 'gluteos'],
  'muslo': ['gluteos', 'cuadriceps', 'isquios', 'aductores', 'abs_inf', 'oblicuos'],
  'pierna': ['pantorrillas', 'cuadriceps', 'isquios'],
}
def asignar(W, F, M, tm, ejeM, P, N, clase, maxd=0.06):
    """P, N: puntos y normales del cuerpo; clase: región de cada punto (str o '' = sin músculo)."""
    mus = np.zeros(len(P), dtype=np.int32); eje = np.zeros((len(P), 3)); dist = np.full(len(P), 9.0)
    for c, lst in CLASES.items():
        sel = np.nonzero(clase == c)[0]
        if not len(sel): continue
        tri = np.nonzero(np.isin(tm, lst))[0]
        bvh = BVHTree.FromPolygons([tuple(x) for x in W], [tuple(x) for x in F[tri]], all_triangles=True)
        rom = np.nonzero(tm[tri] == 'romboides')[0]
        bvr = BVHTree.FromPolygons([tuple(x) for x in W], [tuple(x) for x in F[tri[rom]]], all_triangles=True) if len(rom) else None
        for i in sel:
            r = bvh.find_nearest(Vector(P[i]), maxd)
            if r[0] is None: continue
            t = tri[r[2]]; d = r[3]
            if bvr is not None and tm[t] in ('trap_med', 'dorsal'):
                r2 = bvr.find_nearest(Vector(P[i]), d + 0.025)
                if r2[0] is not None: t = tri[rom[r2[2]]]; d = r2[3]
            mus[i] = I[tm[t]]; eje[i] = ejeM[M[t]]; dist[i] = d
    u = np.cross(eje, N); nu = np.linalg.norm(u, axis=1); u /= np.maximum(nu, 1e-6)[:, None]
    fib = np.where(mus > 0, np.einsum('ij,ij->i', P, u), 0)
    return mus, fib, eje, dist
