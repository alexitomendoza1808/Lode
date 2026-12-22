# LODE v252 · short suelto (hombre): prenda construida aparte, no una copia de la piel. Se ejecuta desde ropa.py.
# Anillos horizontales alrededor de la cadera que se parten en dos perneras por un puente en la entrepierna. Cada anillo es la
# envolvente convexa del cuerpo a esa altura + holgura, y la tela CUELGA: nunca se mete por debajo de lo más ancho de arriba.
# Encima van los pliegues (frunce de la pretina, caída y tirantes de la entrepierna) y la abertura de los lados.
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import gaussian_filter1d
S_ = RO['short']; Z_ = S_['suelto']; _rg = np.random.default_rng(7)
NT, NI = 96, 14                                     # puntos del anillo de la cadera (múltiplo de 4) y del puente de la entrepierna
ed_ = np.array([e.vertices[:] for e in me.data.edges]); Pa, Pb = co[ed_[:, 0]], co[ed_[:, 1]]
def corte(y, pierna):
    """puntos (x, z) de la piel a la altura y; pierna: solo el muslo izquierdo"""
    k = (Pa[:, 1] - y) * (Pb[:, 1] - y) < 0; a, b = Pa[k], Pb[k]; t = ((y - a[:, 1]) / (b[:, 1] - a[:, 1]))[:, None]; q = (a + (b - a) * t)[:, [0, 2]]
    q = q[np.abs(q[:, 0]) < 0.32]
    return q[q[:, 0] > 0.0] if pierna else q
def radio(q, c, ang):
    """radio de la envolvente convexa desde c en cada ángulo (0 = delante, 90° = +x)"""
    h = q[ConvexHull(q).vertices] - c; u = np.c_[np.sin(ang), np.cos(ang)]; r = np.zeros(len(ang)); m = len(h)
    for i in range(m):
        a, b = h[i], h[(i + 1) % m]; e = b - a; den = u[:, 0] * e[1] - u[:, 1] * e[0]; den = np.where(np.abs(den) < 1e-12, 1e-12, den)
        t = (a[0] * e[1] - a[1] * e[0]) / den; s = (a[0] * u[:, 1] - a[1] * u[:, 0]) / den
        r = np.where((t > 0) & (s >= -1e-6) & (s <= 1 + 1e-6), np.maximum(r, t), r)
    return r
yCin = lambda z: hip + S_['cintura'] - S_.get('caidaFrente', 0) * smt((z - L['Hips'][2]) / 0.1 + 0.5)
yB = L['LeftUpLeg'][1] - S_['dobladillo'] * (L['LeftUpLeg'][1] - L['LeftLeg'][1])       # bajo
# entrepierna: lo más bajo de la piel en el centro
yE = hip - Z_['entrepierna']                          # altura de la entrepierna de la tela (más arriba que la de la piel: el tiro no cuelga)
print('ropa: short suelto · entrepierna', round(yE, 3), 'bajo', round(yB, 3))
ang = np.arange(NT) / NT * 2 * np.pi; c0 = np.array([0.0, float(np.mean([corte(hip - 0.02, False)[:, 1].min(), corte(hip - 0.02, False)[:, 1].max()]))])
yT = hip + S_['cintura']; paso = 0.0115
nt = int(np.ceil((yT - yE) / paso)); ys = np.linspace(yT, yE, nt + 1)
hol = lambda d, a: np.interp(d, [0, 0.03, 0.05, 0.12, 0.3], Z_['cadera'])                   # holgura por distancia a la cintura
R = np.zeros((nt + 1, NT)); prev = None
for i, y in enumerate(ys):
    yy = np.clip(y, yE + 0.01, None); r = radio(corte(yy, False), c0, ang) + hol(yT - y, ang)
    r = gaussian_filter1d(r, 1.2, mode='wrap'); r = (r + r[(-np.arange(NT)) % NT]) / 2                       # simétrico
    if prev is not None: r = np.maximum(r, prev - Z_.get('entra', 0.05) * paso)                              # cuelga
    R[i] = prev = r
R = gaussian_filter1d(R, 1.0, axis=0, mode='nearest')
T_ = np.zeros((nt + 1, NT, 3)); T_[..., 0] = c0[0] + R * np.sin(ang); T_[..., 2] = c0[1] + R * np.cos(ang); T_[..., 1] = ys[:, None]
# la cintura baja un poco por delante: se desplaza en vertical y se apaga hacia abajo
T_[..., 1] += (yCin(T_[..., 2]) - yT) * np.clip((T_[..., 1] - yE) / (yT - yE), 0, 1)
# puente de la entrepierna: de delante (F, j = 0) a atrás (K, j = NT/2) pasando por debajo
F_, K_ = T_[-1, 0].copy(), T_[-1, NT // 2].copy(); sP = np.arange(1, NI + 1) / (NI + 1)
Pu = F_ + (K_ - F_) * sP[:, None]; Pu[:, 1] -= Z_.get('puente', 0.02) * np.sin(np.pi * sP) ** 0.8; Pu[:, 0] = 0
# el centro de delante y de atrás baja hacia el puente (tiro redondeado, sin V)
for j in range(NT):
    w = max(np.cos(ang[j]), -np.cos(ang[j])) ** 6
    T_[-4:, j, 1] -= w * 0.004 * np.arange(1, 5) / 4
# ---------- pernera izquierda: anillo = media cadera (F → fuera → K) + puente (K → F) ----------
nM = NT // 2 + 1; anillo0 = np.r_[T_[-1, :nM], Pu[::-1]]; nl = int(np.ceil((yE - yB) / paso)); Pl = [anillo0]
cen = lambda y: (lambda q: np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2]))(corte(y, True))
cB = cen(yB); h0 = anillo0[:, [0, 2]] - cen(yE - 0.02); A0 = np.unwrap(np.arctan2(h0[:, 0], h0[:, 1]))
# al bajar, los puntos se reparten por igual (el puente se abre)
nA = len(anillo0); per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(anillo0, axis=0), axis=1))]; per /= per[-1] + np.linalg.norm(anillo0[0] - anillo0[-1])
A1 = A0[0] + per * (2 * np.pi if A0[-1] > A0[0] else -2 * np.pi)
antes = np.linalg.norm(h0, axis=1); cAnt = cen(yE - 0.02)
abre = lambda a: np.interp(np.degrees(np.arctan2(np.sin(a), np.cos(a))), [-180, -120, -60, 0, 60, 90, 130, 180], Z_['pernera'])   # holgura del bajo por lado
for i in range(1, nl + 1):
    f = i / nl; y = yE + (yB - yE) * f; yy = min(y, yE - 0.012); c = cen(yy); a = A0 + (A1 - A0) * smt(f * 1.4)
    r = radio(corte(yy, True), c, a) + (0.35 + 0.65 * f) * abre(a)
    r = np.maximum(gaussian_filter1d(r, 1.2, mode='wrap'), (antes if i > 1 else antes * 0.97) - 0.18 * paso * (1 + 3 * (np.sin(a) < -0.3)))
    q = np.c_[c[0] + r * np.sin(a), np.full(nA, y), c[1] + r * np.cos(a)]
    q[:, 0] = np.maximum(q[:, 0], 0.0015 + 0.002 * f)                                            # las dos perneras no se cruzan
    antes = np.linalg.norm(q[:, [0, 2]] - c, axis=1); Pl.append(q)
Pl = np.array(Pl)
for _ in range(6): Pl[1:-1] = Pl[1:-1] + 0.5 * ((Pl[2:] + Pl[:-2]) / 2 - Pl[1:-1]); Pl[1:] = Pl[1:] + 0.25 * ((np.roll(Pl[1:], 1, 1) + np.roll(Pl[1:], -1, 1)) / 2 - Pl[1:])
# ---------- malla ----------
V_ = []; idx = lambda P: (V_.extend(P.tolist()), np.arange(len(V_) - len(P), len(V_)))[1]
iT = np.array([idx(T_[i]) for i in range(nt + 1)]); iP = idx(Pu); caras = []
cose = lambda a, b, cerrado=True: [caras.append((a[j], b[j], b[(j + 1) % len(a)], a[(j + 1) % len(a)])) for j in range(len(a) - (0 if cerrado else 1))]
for i in range(nt): cose(iT[i], iT[i + 1])
espejo = (-np.arange(NT)) % NT; rZ = []
for lado in (1, -1):
    top = np.r_[iT[-1][:nM] if lado == 1 else iT[-1][espejo[:nM]], iP[::-1]]; ant = top; filas = [top]
    for i in range(1, nl + 1):
        q = Pl[i] * np.array([lado, 1, 1]); n_ = idx(q); filas.append(n_)
        if lado == 1: cose(ant, n_)
        else: cose(n_, ant)
        ant = n_
    rZ.append(np.array(filas))
B_ = np.array(V_); caras = np.array(caras); nv0 = len(B_)
def normales(B):
    n = np.zeros_like(B); a, b, c, d = (B[caras[:, k]] for k in range(4)); fn = np.cross(c - a, d - b)
    for k in range(4): np.add.at(n, caras[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
N_ = normales(B_)
if (N_ * (B_ - np.array([0, 0, c0[1]]) * 1))[:NT * 3, [0, 2]].sum() < 0: caras = caras[:, ::-1]; N_ = -N_
er_ = np.unique(np.sort(np.r_[caras[:, [0, 1]], caras[:, [1, 2]], caras[:, [2, 3]], caras[:, [3, 0]]], 1), axis=0)
_Ad = csr_matrix((np.ones(2 * len(er_)), (np.r_[er_[:, 0], er_[:, 1]], np.r_[er_[:, 1], er_[:, 0]])), shape=(nv0, nv0)); Wq = diags(1 / _Ad.sum(1).A1) @ _Ad
fijo = np.zeros(nv0, bool); fijo[iT[0]] = fijo[iT[1]] = True
for f_ in rZ: fijo[f_[-1]] = True
zs = np.exp(-(np.linalg.norm((B_ - np.array([0, yE, c0[1]])) * [1, 1, .5], axis=1) / 0.06) ** 2) * ~fijo      # la unión en la entrepierna, redondeada
for _ in range(25): B_ = B_ + 0.5 * zs[:, None] * (Wq @ B_ - B_)
# ---------- pliegues ----------
N_ = normales(B_); dCin = yCin(B_[:, 2]) - B_[:, 1]; dBajo = B_[:, 1] - yB; x_, y_, z_ = B_.T; del_ = N_[:, 2] > 0
ph = np.arctan2(x_, z_ - c0[1]); ser = lambda a, ks: sum(_rg.uniform(.6, 1) * np.sin(k * a + _rg.uniform(0, 6.28)) for k in ks) / len(ks) ** .5
P_ = Z_['pliegues']; pret = 0.036; bajoP = np.clip((dCin - pret) / 0.012, 0, 1)
gath = P_['frunce'] * ser(np.abs(ph) if P_.get('simetrico') else ph, [23, 29, 34, 41]) * bajoP * np.exp(-np.clip(dCin - pret, 0, 1) / 0.035)
caida = np.zeros(nv0); lf = smt(1 - dBajo / 0.2)                                   # caída: crece hacia el bajo
for lado, f_ in zip((1, -1), rZ):
    m = (x_ * lado > 0.0); a = np.arctan2((x_ - lado * cB[0]) * lado, z_ - cB[1])
    caida += m * smt(np.abs(x_) / 0.05) * ser(a, [4, 6, 7, 9]) * lf
caida *= P_['caida'] * smt((dCin - 0.05) / 0.08)
# tirantes: arrugas que salen de la entrepierna hacia arriba y afuera, delante y (menos) detrás
xx, yy_ = np.abs(x_), y_ - (yE + 0.005); rr = np.hypot(xx, yy_); be = np.arctan2(yy_, xx + 1e-6)
tir = (np.exp(-((be - .15) / .10) ** 2) - .8 * np.exp(-((be + .10) / .11) ** 2) + .75 * np.exp(-((be - .55) / .11) ** 2) - .55 * np.exp(-((be - .36) / .09) ** 2) + .4 * np.exp(-((be - .95) / .14) ** 2)) * smt(rr / 0.035) * (1 - smt((rr - 0.06) / 0.09))
tir *= P_['tirantes'] * np.where(del_, 1.0, 0.55) * smt(np.abs(N_[:, 2]) / .5)
B_ = B_ + N_ * (gath + caida + tir)[:, None]
# ---------- nunca dentro de la piel ----------
_bv = BVHTree.FromPolygons([v.co[:] for v in me.data.vertices], [tuple(p.vertices) for p in me.data.polygons])
interno = (np.abs(B_[:, 0]) < 0.03) & (B_[:, 1] < yE + 0.02)
def fueraPiel(B, dmin):
    O = aObjeto(B); m = 0
    Nr = normales(B); No = aObjeto(B + Nr * 0.01) - O
    for i in np.nonzero(~interno)[0]:
        p, n, _, _ = _bv.find_nearest(Vector(O[i]))
        if p is None or n.dot(Vector(No[i])) < 0: continue
        s = (Vector(O[i]) - p).dot(n)
        if s < dmin[i] * esc: O[i] += np.array(n[:]) * (dmin[i] * esc - s); m += 1
    return aCuerpo(O), m
dm = np.interp(dCin, [0, 0.03, 0.08], [0.0012, 0.0025, 0.004]); dm = np.maximum(dm, 0.0085 * smt(1 - (B_[:, 1] - yB) / 0.16) * (np.abs(B_[:, 0]) > 0.03))   # cerca del bajo, más hueco: la cara entre dos puntos tampoco toca el muslo
for _ in range(3): B_, m_ = fueraPiel(B_, dm); B_ = B_ + 0.25 * (~fijo * (dCin > .03))[:, None] * (Wq @ B_ - B_)
B_, m_ = fueraPiel(B_, dm); print('ropa: short suelto · empujados', m_, 'de', nv0)
# ---------- abertura lateral y dobladillo hacia dentro ----------
ab = Z_.get('abertura', [0, 0.02]); extra = []; cEx = []
for lado, f_ in zip((1, -1), rZ):
    q = B_[f_[-1]]; a = np.degrees(np.arctan2((q[:, 0] - lado * cB[0]) * lado, q[:, 2] - cB[1])); d = np.radians(a - ab[2]) * 0.1
    s_ = np.clip(1 - np.abs(d) / ab[1], 0, 1) ** 0.75
    for k, w in ((-1, 1.0), (-2, .7), (-3, .4), (-4, .15)): B_[f_[k], 1] += ab[0] * s_ * w
    nn = normales(B_); n = nn[f_[-1]]; dentro = B_[f_[-1]] - n * 0.0018; dentro[:, 1] += 0.0006; arriba = B_[f_[-2]] - nn[f_[-2]] * 0.0032
    w_ = smt((np.abs(q[:, 0]) - 0.04) / 0.03)[:, None]; dentro = B_[f_[-1]] + (dentro - B_[f_[-1]]) * w_; arriba = dentro + (arriba - dentro) * w_   # en la esquina de dentro la vuelta se cierra: allí atravesaba la tela de enfrente
    extra.append((f_[-1], dentro, arriba, lado))
n = normales(B_)[iT[0]]; cinta = (iT[0], B_[iT[0]] - n * 0.0014, B_[iT[0]] - n * 0.0022 - np.array([0, 0.018, 0]), 1)
Bt = B_.tolist(); orig = list(range(nv0)); ct = [tuple(c) for c in caras]; ref_ = ct[0]
for k_, (bo, d1, d2, lado) in enumerate(extra + [cinta]):
    a = np.arange(len(Bt), len(Bt) + len(bo)); Bt += d1.tolist(); orig += bo.tolist(); b = np.arange(len(Bt), len(Bt) + len(bo)); Bt += d2.tolist(); orig += bo.tolist()
    # sentido: que siga al de las caras vecinas
    e0 = {}
    for c in ct[:len(caras)]:
        for j in range(4): e0[(c[j], c[(j + 1) % 4])] = 1
    dir_ = (bo[0], bo[1]) in e0
    for u, w in ((bo, a), (a, b)):
        for j in range(len(bo)):
            j2 = (j + 1) % len(bo); ct.append((u[j2], u[j], w[j], w[j2]) if dir_ else (u[j], u[j2], w[j2], w[j]))
Bt = np.array(Bt); orig = np.array(orig); nr = len(Bt)
rmesh = bpy.data.meshes.new('Ropa'); rmesh.from_pydata(aObjeto(Bt).tolist(), [], [tuple(int(i) for i in c) for c in ct]); rmesh.update()
ropa = bpy.data.objects.new('Ropa', rmesh)
for c in me.users_collection: c.objects.link(ropa)
ropa.parent = me.parent; ropa.matrix_parent_inverse = me.matrix_parent_inverse.copy(); ropa.matrix_world = me.matrix_world.copy()
for md in me.modifiers:
    if md.type == 'ARMATURE': mm = ropa.modifiers.new('Armature', 'ARMATURE'); mm.object = md.object
rmesh.shade_smooth()
# UV: un solo punto del mapa con relieve plano (la tela lleva sus propias normales)
uvl = rmesh.uv_layers.new(name=me.data.uv_layers.active.name); uvl.data.foreach_set('uv', np.tile(np.array(Z_.get('uv', [0.5, 0.5]), np.float32), len(rmesh.loops)))
# ---------- pesos: los de la piel más cercana de su lado, difundidos por la tela ----------
ng = len(me.vertex_groups); Wc = np.zeros((len(co), ng))
for v in me.data.vertices:
    for g in v.groups: Wc[v.index, g.group] = g.weight
W_ = np.zeros((nv0, ng)); zona = (co[:, 1] > yB - 0.08) & (co[:, 1] < yT + 0.06) & (np.abs(co[:, 0]) < 0.3)
for lado in (1, -1, 0):
    m = (np.abs(x_) < 0.012) if lado == 0 else (x_ * lado >= 0.012); k = zona & ((co[:, 0] * lado > 0) if lado else True); ids = np.nonzero(k)[0]
    if not m.any(): continue
    d, j = cKDTree(co[ids]).query(B_[m], k=8); w = 1 / (d + 0.004) ** 2; w /= w.sum(1)[:, None]; W_[m] = (Wc[ids[j]] * w[..., None]).sum(1)
for i_ in range(4):                                  # la cinturilla: pesos alisados a lo largo del anillo (no hace dientes al agacharse)
    for _ in range(30): q_ = W_[iT[i_]]; W_[iT[i_]] = q_ + 0.5 * ((np.roll(q_, 1, 0) + np.roll(q_, -1, 0)) / 2 - q_)
W0_ = W_.copy()
for _ in range(int(Z_.get('pesos', 30))): W_ = W_ + 0.5 * (Wq @ W_ - W_)
_b = smt((dCin - 0.012) / 0.06)[:, None]; W_ = W_ * _b + W0_ * (1 - _b)
# el bajo sigue al muslo del todo (si la pelvis tira de él, la cara de dentro se sube y asoma la ingle)
_n = {g.name.split(':')[-1]: g.index for g in me.vertex_groups}; _q = W_[:, _n['Hips']] * (1 - smt((B_[:, 1] - yB - 0.012) / (yE - yB))) * (B_[:, 1] < yE + 0.02); W_[:, _n['Hips']] -= _q
# cada fila es de SU pernera (por la malla, no por la distancia al centro: las esquinas de dentro del bajo están a 3 mm del centro,
# conservaban peso del muslo contrario y al abrir las piernas se quedaban atrás en forma de mordisco)
pern = np.where(x_ > 0, 1, -1).astype(float); fil = np.zeros(nv0)
for lado, f_ in zip((1, -1), rZ):
    for i in range(1, len(f_)): pern[f_[i]] = lado; fil[f_[i]] = i
for lado, k in ((1, 'Left'), (-1, 'Right')): W_[:, _n[k + 'UpLeg']] += _q * (pern == lado)
for lado, k in ((1, 'Right'), (-1, 'Left')):                                                     # y nada del muslo contrario
    m = (pern == lado) & ((fil > 0) | (np.abs(x_) > 0.004)) & (B_[:, 1] < yE); u = np.where(fil > 0, smt(fil / 3), 1.0)[m]; q_ = W_[m, _n[k + 'UpLeg']] * u
    W_[m, _n[('Left' if lado == 1 else 'Right') + 'UpLeg']] += q_; W_[m, _n[k + 'UpLeg']] -= q_
W_[W_ < 0.01] = 0; W_ /= W_.sum(1)[:, None]
for g in me.vertex_groups: ropa.vertex_groups.new(name=g.name)
Wf = W_[orig]
for j in range(ng):
    for i in np.nonzero(Wf[:, j] > 0)[0]: ropa.vertex_groups[j].add([int(i)], float(Wf[i, j]), 'REPLACE')
mt = me.data.materials[0].copy(); mt.name = 'Tela'; rmesh.materials.append(mt)
ys0 = np.r_[np.repeat(ys, 1)]; dts = np.clip(yCin(B_[:, 2]) - B_[:, 1], 0, 0.3)
def fila(mat, val, f):                              # filas exactas: costuras rectas
    for r_, v_ in zip(mat, val): f[r_] = v_
dts2 = dts.copy(); fila(iT, yT - ys, dts2); dts = np.where(np.arange(nv0) < NT * (nt + 1), dts2, dts); hem = np.full(nv0, 0.3)
for f_ in rZ: fila(f_[1:], (nl - np.arange(1, nl + 1)) * (yE - yB) / nl, hem)
for nm, val in (('_SHORT', dts), ('_FIBRA', hem)): rmesh.attributes.new(nm, 'FLOAT', 'POINT').data.foreach_set('value', val[orig].astype(np.float32))
print('ropa: tela', nr, 'vértices,', len(rmesh.polygons), 'caras', 'filas', nt, nl)
