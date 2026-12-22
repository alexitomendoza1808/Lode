# LODE v252 · cabeza completamente lisa, sin máscara ni bordes (METODO=cabeza en liso.py).
#  1. La cabeza se describe como un radio r(dirección) desde su centro: se lee la superficie de fuera del modelo con rayos y se
#     resuelve una superficie de curvatura mínima (bilaplaciano) que se apoya en frente, cráneo, barbilla y mandíbula y no ve
#     ojos, nariz, boca, orejas ni pómulo hundido.
#  2. La cabeza vieja se corta por un plano inclinado en lo alto del cuello y la nueva se cose a los vértices del corte
#     (triangulación de Delaunay en la esfera): no hay escalón ni borde.
#  3. Las orejas del modelo se conservan como pieza aparte, con el borde metido en la cabeza.
#  El hombre no tiene orejas y su cráneo es una caja: su cabeza es la de la mujer (ya lisa) llevada a sus medidas y unida a su cuello.
#  Usa bm, MW, MI, M3, dl, uvl, sm, uv0 de liso.py. Parámetros: cabeza.json de la carpeta.
import json
from mathutils.bvhtree import BVHTree
from mathutils import geometry as geo
from scipy.sparse import csr_matrix as _csr, diags as _dg
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
CJ = json.load(open('cabeza.json')); C = np.array(CJ['centro'], float)
bmesh.ops.triangulate(bm, faces=[fc for fc in bm.faces if max((MW @ v.co).z for v in fc.verts) > CJ['corte'][0][1] - 0.12 and abs((MW @ fc.verts[0].co).x) < 0.14])
_nv = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if (MW @ v.co).z > CJ['corte'][0][1] - 0.06 and abs((MW @ v.co).x) < 0.13], dist=2e-5)
bm.verts.ensure_lookup_table(); bm.normal_update(); print('liso: vértices soldados', _nv - len(bm.verts))
P0 = np.array([(MW @ v.co)[:] for v in bm.verts]); T0 = np.array([[v.index for v in fc.verts][:3] for fc in bm.faces if len(fc.verts) == 3 and abs(P0[fc.verts[0].index][0]) < 0.14 and P0[fc.verts[0].index][2] > 1.3])
W0 = np.array([[v[dl].get(k, 0.0) for k in range(len(ob.vertex_groups))] for v in bm.verts])
(ya, za), (yb, zb) = CJ['corte']; npl = np.array([0, -(zb - za), yb - ya]); npl /= np.linalg.norm(npl); opl = np.array([0, ya, za])
alto = lambda p: (np.asarray(p) - opl) @ npl                                     # altura sobre el plano de corte

# esfera de cálculo (icosaedro subdividido)
def esfera(n):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1.0); b.verts.ensure_lookup_table()
    v = np.array([q.co[:] for q in b.verts]); t = np.array([[q.index for q in fc.verts] for fc in b.faces]); b.free()
    return v / np.linalg.norm(v, axis=1)[:, None], t
def lap(t, n):
    e = np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]; A = _csr((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); A = ((A + A.T) > 0).astype(float)
    return _dg(1 / A.sum(1).A1) @ A - _dg(np.ones(n))
def radio(V, T, c, D, dentro=None):                                              # radio de la superficie de fuera en cada dirección
    bv = BVHTree.FromPolygons([tuple(p) for p in V], [tuple(int(i) for i in t) for t in T]); R = np.full(len(D), np.nan)
    for i, d in enumerate(D):
        t_ = 0.3
        while True:                                                              # si lo primero que toca es el pecho o el hombro, sigue hacia dentro
            h = bv.ray_cast(Vector(c + d * t_), Vector(-d), t_)
            if h[0] is None: break
            if not dentro or alto(h[0][:]) > dentro: R[i] = t_ - h[3]; break
            t_ = t_ - h[3] - 1e-4
    return R
def resolver(r0, w, lam, L):                                                     # min Σ w (r − r0)² + lam |Δr|²
    M = _dg(w) + lam * (L.T @ L); return splu(M.tocsc()).solve(w * np.nan_to_num(r0))
D6, T6 = esfera(6); L6 = lap(T6, len(D6))
zonas = lambda q, xs, ys: np.interp(q, xs, ys)
def simetrica(r):                                                                # la cabeza sí, el corte del cuello queda como es
    k = sm((alto(C + D6 * r[:, None]) - 0.012) / 0.02) * 0.5; return r * (1 - k) + k * r[cKDTree(D6).query(D6 * [-1, 1, 1])[1]]

if CJ.get('base') is None:
    r0 = radio(P0, T0, C, D6, -0.03); Q = C + D6 * np.nan_to_num(r0)[:, None]
    x, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]; ok = ~np.isnan(r0) & (r0 < 0.24)
    F = CJ['libre']                                                             # caja de la cara que no se lee (ojos, nariz, boca, mejilla)
    zlo = F['z'][0] + (F.get('zAtras', F['z'][0]) - F['z'][0]) * np.clip((y - F.get('yFrente', -0.07)) / (F['y'] - F.get('yFrente', -0.07)), 0, 1)     # sigue la mandíbula
    cara = sm((z - zlo) / 0.006) * sm((F['z'][1] - z) / 0.012) * sm((F['y'] - y) / 0.008)
    O = CJ['oreja']; ore = (x > O['x'] - 0.012) & (y > O['y'][0] - 0.006) & (y < O['y'][1] + 0.006) & (z > O['z'][0] - 0.004) & (z < O['z'][1] + 0.006)
    w = np.where(ok, 1.0, 0.0) * (1 - cara) * np.where(ore, 0.0, 1.0) * (1 + 30 * sm((0.012 - alto(Q)) / 0.01))   # el corte, casi exacto
    for (px, py, pz, rad, fu) in CJ.get('apoyo', []):                             # puntos donde la cara sí se apoya: [x, y, z, radio, fuerza]
        for sx in (1, -1):
            d = np.array([px * sx, py, pz]) - C; rr = np.linalg.norm(d); a = np.arccos(np.clip(D6 @ (d / rr), -1, 1)) * rr
            k = np.exp(-(a / rad) ** 2) * fu; r0 = np.where(k > 0.01, (np.nan_to_num(r0) * w + rr * k) / np.maximum(w + k, 1e-9), r0); w = w + k
    lam = CJ.get('suave', 60.0); r = resolver(r0, w, lam, L6); r = simetrica(r)
    # orejas: lo que sobresale de la cabeza lisa dentro de su caja
    dv = P0 - C; rv = np.linalg.norm(dv, axis=1); ii = cKDTree(D6).query(dv / rv[:, None])[1]
    E_ = O['elipse']; enc = (((P0[:, 1] - E_[0]) * np.cos(E_[4]) + (P0[:, 2] - E_[1]) * np.sin(E_[4])) / E_[2]) ** 2 + ((-(P0[:, 1] - E_[0]) * np.sin(E_[4]) + (P0[:, 2] - E_[1]) * np.cos(E_[4])) / E_[3]) ** 2 < 1; enc &= (np.abs(P0[:, 0]) > O['x']) & (P0[:, 1] > O['y'][0]) & (P0[:, 1] < O['y'][1]) & (P0[:, 2] > O['z'][0]) & (P0[:, 2] < O['z'][1])
    to = T0[enc[T0].all(1) & ((rv - r[ii]) > -0.006)[T0].any(1)]
    # solo la pieza mayor de cada lado
    piezas = []
    for lado in (1, -1):
        t_ = to[P0[to][:, :, 0].mean(1) * lado > 0]; us, inv = np.unique(t_, return_inverse=True); inv = inv.reshape(-1, 3)
        from scipy.sparse.csgraph import connected_components
        e = np.r_[inv[:, [0, 1]], inv[:, [1, 2]]]; nc_, lb = connected_components(_csr((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(us), len(us))), directed=False)
        t_ = t_[lb[inv[:, 0]] == np.argmax(np.bincount(lb))]; piezas.append(t_)
    to = np.concatenate(piezas); uo, inv = np.unique(to, return_inverse=True); to = inv.reshape(-1, 3); Vo = P0[uo].copy()
    e = np.sort(np.r_[to[:, [0, 1]], to[:, [1, 2]], to[:, [2, 0]]], 1); ue, ct = np.unique(e, axis=0, return_counts=True); bo = np.unique(ue[ct == 1])
    np.savez('cabeza_base.npz', r=r, C=C, Vo=Vo, To=to, bo=bo)
    print('liso: orejas', len(Vo), 'vértices, borde', len(bo), 'cabeza z', float((C + D6 * r[:, None])[:, 2].max()))
else:
    B_ = np.load(CJ['base']); Vb = B_['C'] + D6 * B_['r'][:, None]; Vo, to, bo = B_['Vo'].copy(), B_['To'], B_['bo']
    U = CJ['medidas']                                                            # z de la base → z, ancho, y de delante/detrás
    def llevar(p):
        p = p.copy(); z = p[:, 2]; ax = zonas(z, U['zb'], U['ancho']); q = p.copy()
        yb0, yb1 = zonas(z, U['zb'], U['yb0']), zonas(z, U['zb'], U['yb1']); y0, y1 = zonas(z, U['zb'], U['y0']), zonas(z, U['zb'], U['y1'])
        q[:, 0] = p[:, 0] * ax; q[:, 1] = y0 + (p[:, 1] - yb0) / (yb1 - yb0) * (y1 - y0); q[:, 2] = zonas(z, U['zb'], U['z']); return q
    from scipy.interpolate import PchipInterpolator as _PC
    def zonas(q, xs, ys): return _PC(xs, ys, extrapolate=True)(q)
    Vm = llevar(Vb); rh = radio(Vm, T6, C, D6)
    # cuello: cono elíptico hasta dentro de la cabeza, con la superficie real por debajo del corte
    N_ = CJ['cuello']; rn = np.full(len(D6), 0.0)
    ts = np.linspace(0.02, 0.26, 121)
    for t_ in ts:
        q = C + D6 * t_; zc_ = q[:, 2]; hx, hy, cy = (np.interp(zc_, N_['z'], N_[k]) for k in ('ax', 'ay', 'cy'))
        rn = np.where((q[:, 0] / hx) ** 2 + ((q[:, 1] - cy) / hy) ** 2 < 1, np.maximum(rn, t_), rn)
    rn = np.where(D6[:, 2] < 0.25, rn, 0)
    r1 = radio(P0, T0, C, D6, -0.035); Q1 = C + D6 * np.nan_to_num(r1)[:, None]; bajo = ~np.isnan(r1) & (alto(Q1) < 0.003) & (alto(Q1) > -0.04) & (r1 < 0.24)
    rh = np.nan_to_num(rh); k_ = CJ.get('union', 0.012); h_ = np.clip(0.5 + 0.5 * (rh - rn) / k_, 0, 1); r0 = rn * (1 - h_) + rh * h_ + k_ * h_ * (1 - h_)
    r0 = np.where(bajo, r1, r0); w = np.where(bajo, 30.0, np.where((r0 > 0.05) & (alto(C + D6 * r0[:, None]) > 0.02), 0.25, 0.0))
    r = resolver(r0, w, CJ.get('suave', 6.0), L6); r = simetrica(r)
    # orejas llevadas a las medidas del hombre (sin deformarlas: escala uniforme alrededor de su base) y apoyadas en la cabeza nueva
    for lado in (1, -1):
        k = Vo[:, 0] * lado > 0; b0 = Vo[bo][Vo[bo][:, 0] * lado > 0].mean(0); b1 = llevar(b0[None])[0]; b1[0] = b0[0]
        b1 += [0, CJ['orejaPos'][0], CJ['orejaPos'][1]]
        Vo[k] = b1 + (Vo[k] - b0) * CJ.get('orejaEscala', 1.18)
        d = Vo[bo][Vo[bo][:, 0] * lado > 0] - C; rr = np.linalg.norm(d, axis=1); ex = (rr - r[cKDTree(D6).query(d / rr[:, None])[1]]).mean()   # hasta tocar la cabeza
        Vo[k, 0] -= lado * ex * 1.05
    print('liso: cabeza del hombre z', float((C + D6 * r[:, None])[:, 2].min()), float((C + D6 * r[:, None])[:, 2].max()))

# normales finas de la superficie resuelta
S6 = C + D6 * r[:, None]; fn = np.cross(S6[T6[:, 1]] - S6[T6[:, 0]], S6[T6[:, 2]] - S6[T6[:, 0]]); N6 = np.zeros_like(S6)
for k in range(3): np.add.at(N6, T6[:, k], fn)
N6 /= np.linalg.norm(N6, axis=1)[:, None]; N6 *= np.sign((N6 * D6).sum(1).mean()); kd6 = cKDTree(D6)
def leer(d, campo_):                                                             # interpolación en la esfera
    dd, ii = kd6.query(d, k=6); s_ = np.median(dd[:, 1]) * 0.8; ww = np.exp(-(dd / max(s_, 1e-5)) ** 2) + 1e-12; ww /= ww.sum(1)[:, None]
    return (campo_[ii] * (ww if campo_.ndim == 1 else ww[..., None])).sum(1)

# corte del cuello
geom = [fc for fc in bm.faces if abs((MW @ fc.calc_center_median()).x) < 0.14 and (MW @ fc.calc_center_median()).z > min(za, zb) - 0.06]
ed = {e for fc in geom for e in fc.edges}; vs = {v for fc in geom for v in fc.verts}
nl = (MW.to_3x3().transposed() @ Vector(npl)).normalized()
res = bmesh.ops.bisect_plane(bm, geom=list(vs) + list(ed) + geom, dist=2e-4, plane_co=MI @ Vector(opl), plane_no=nl, clear_outer=False, clear_inner=False)
bm.verts.ensure_lookup_table()
cab = {v for v in bm.verts if alto((MW @ v.co)[:]) > 3e-4 and abs((MW @ v.co).x) < 0.13 and (MW @ v.co).z > za - 0.02}
borr = [fc for fc in bm.faces if any(v in cab for v in fc.verts)]
bmesh.ops.delete(bm, geom=borr, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
abiertos = [e for e in bm.edges if e.is_boundary and all(abs(alto((MW @ v.co)[:])) < 2e-3 for v in e.verts)]
# anillos: el mayor es el del cuello
sig = {}
for e in abiertos: a, b = e.verts; sig.setdefault(a, []).append(b); sig.setdefault(b, []).append(a)
anillos = []; vis = set()
for v in list(sig):
    if v in vis: continue
    an = [v]; vis.add(v)
    while True:
        s_ = [q for q in sig[an[-1]] if q not in vis]
        if not s_: break
        an.append(s_[0]); vis.add(s_[0])
    anillos.append(an)
anillos.sort(key=len, reverse=True); an = anillos[0]
print('liso: corte del cuello, anillos', [len(a) for a in anillos][:6])
Pb = np.array([(MW @ v.co)[:] for v in an])
# malla nueva: proyección estereográfica desde el polo de abajo (Delaunay en el plano = Delaunay en la esfera)
polo = -(Pb.mean(0) - C); polo /= np.linalg.norm(polo); e1 = np.cross(polo, [1, 0, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(polo, e1)
def plano(d): k = 1 / (1 + d @ polo); return np.stack([(d @ e1) * k, (d @ e2) * k], 1)
dB = Pb - C; rB = np.linalg.norm(dB, axis=1); dB /= rB[:, None]
D4, _ = esfera(int(CJ.get('malla', 4))); QB = plano(dB)
paso = np.median(np.linalg.norm(np.diff(Pb, axis=0), axis=1))
S4 = C + D4 * leer(D4, r)[:, None]; dentro = (alto(S4) > 0.002) & (cKDTree(Pb).query(S4)[0] > 0.0065)
ptos = [Vector(p) for p in QB] + [Vector(p) for p in plano(D4[dentro])]
out = geo.delaunay_2d_cdt(ptos, [], [list(range(len(QB)))], 1, 1e-7)
vo, _, fo, orig = out[0], out[1], out[2], out[3]
assert len(vo) == len(ptos), ('puntos nuevos', len(vo), len(ptos))
idx = [o_[0] for o_ in orig]
dI = D4[dentro]; rI = leer(dI, r)
# el error en el corte (r del vértice real − r resuelto) se reparte hacia arriba en 2 cm
eb = rB - leer(dB, r); dd, ii = cKDTree(dB).query(dI, k=8); ww = 1 / np.maximum(dd, 1e-4) ** 2; ww /= ww.sum(1)[:, None]
rI = rI + (eb[ii] * ww).sum(1) * np.exp(-(dd[:, 0] * 0.13 / 0.012) ** 2)
_m = np.abs(eb) > 0.003; print('liso: corte malo en', np.c_[Pb[_m], eb[_m]].round(3).tolist()[:8]); print('liso: error en el corte (mm)', float(np.abs(eb).max() * 1000), 'vértices nuevos', len(dI))
XI = C + dI * rI[:, None]
nv0 = len(bm.verts); nuevos = [bm.verts.new(MI @ Vector(p)) for p in XI]; vs = an + nuevos
def cara_(t):
    try: fc = bm.faces.new([vs[idx[i]] for i in t])
    except ValueError: return None
    fc.normal_update(); cc = MW @ fc.calc_center_median()
    if (M3 @ fc.normal).dot(cc - Vector(C)) < 0: fc.normal_flip()
    fc.smooth = True; fc.material_index = 0
    for lo in fc.loops: lo[uvl].uv = uv0
    return fc
for t in fo: cara_(t)
# orejas: el borde se mete 5 mm dentro de la cabeza
Vo[:, 0] += np.sign(Vo[:, 0]) * CJ.get('orejaFuera', 0.002)
Vo[bo] = C + (Vo[bo] - C) * (1 - 0.006 / np.linalg.norm(Vo[bo] - C, axis=1))[:, None]
oj = [bm.verts.new(MI @ Vector(p)) for p in Vo]
for t in to:
    fc = bm.faces.new([oj[i] for i in t]); fc.smooth = True; fc.material_index = 0
    for lo in fc.loops: lo[uvl].uv = uv0
# pesos: los de la piel vieja más cercana (suavizados por vecindad)
bm.verts.ensure_lookup_table(); kp = cKDTree(P0[P0[:, 2] > 1.35]); Wp = W0[P0[:, 2] > 1.35]
Xn = np.concatenate([XI, Vo]); dd, ii = kp.query(Xn, k=24); ww = 1 / (dd + 0.004) ** 2; ww /= ww.sum(1)[:, None]; Wn_ = (Wp[ii] * ww[..., None]).sum(1)
gN = ob.vertex_groups['mixamorig:Neck'].index
gor = np.arange(len(Xn)) >= len(XI); Wn_[gor] = 0; Wn_[gor, gH] = 1
Wn_[Wn_ < 0.01] = 0; Wn_ /= Wn_.sum(1)[:, None]
for v, q in zip(nuevos + oj, Wn_):
    for k in np.nonzero(q)[0]: v[dl][int(k)] = float(q[k])
NORM_CAB = {}                                                                    # normales finas de los vértices nuevos (se ponen al final)
nI = leer(dI, N6); nI /= np.linalg.norm(nI, axis=1)[:, None]
for v, n_ in zip(nuevos, nI): NORM_CAB[v.index] = n_
P, wh, f, g = campo(); f = f * 0
