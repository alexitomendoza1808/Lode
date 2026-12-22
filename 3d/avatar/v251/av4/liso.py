# LODE v249 · cara completamente lisa (petición de Alejandro).
#  METODO=taubin (hombre): la cara se alisa sin encoger la cabeza.
#  METODO=parche (mujer: ojos y boca con cavidades): se borra la cara y se cose un parche nuevo y regular apoyado en
#  una superficie suave ajustada a la cabeza (polinomios de la dirección, ajuste robusto).
#  En los dos: el mapa normal se aplana en la zona de la cara y la cara lisa lee un único punto de UV plano y sin músculo.
#  Frente = -Y, arriba = +Z (metros). Se ejecuta con fuente.blend abierto y lo guarda.
import bpy, bmesh, numpy as np, os, itertools
def _mx(et):
    if not os.environ.get('DBG'): return
    L = max(((MW @ e.verts[0].co) - (MW @ e.verts[1].co)).length for e in bm.edges); print('DBG', et, round(L, 3), len(bm.verts))
from mathutils import Vector
from scipy.sparse import csr_matrix, diags
METODO = os.environ.get('METODO', 'taubin'); IT = int(os.environ.get('IT', '80'))
ob = bpy.data.objects['Cuerpo']; MW = ob.matrix_world; MI = MW.inverted(); M3 = MW.to_3x3()
gH = ob.vertex_groups['mixamorig:Head'].index
bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
dl = bm.verts.layers.deform.active; uvl = bm.loops.layers.uv.active
sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))

def campo():
    P = np.array([(MW @ v.co)[:] for v in bm.verts])
    wh = np.array([v[dl].get(gH, 0.0) for v in bm.verts])
    cab = P[wh > 0.5]
    g = dict(yc=(cab[:, 1].min() + cab[:, 1].max()) / 2, z0=cab[:, 2].min(), z1=cab[:, 2].max())
    f = sm((wh - 0.15) / 0.5) * sm((g['yc'] + 0.03 - P[:, 1]) / 0.05) * sm((P[:, 2] - (g['z0'] - 0.02)) / 0.03) * sm((g['z1'] - 0.015 - P[:, 2]) / 0.03)
    return P, wh, f, g

def vecinos():
    bm.verts.ensure_lookup_table(); n = len(bm.verts)
    ed = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
    A = csr_matrix((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(n, n))
    return diags(1 / np.maximum(A.sum(1).A1, 1)) @ A

P, wh, f, g = campo()
uv0 = None
for lo in bm.verts[int(np.argmax(f))].link_loops: uv0 = lo[uvl].uv.copy()

if METODO == 'taubin':
    ZB = float(os.environ.get('ZBAJO', '-0.02'))       # hasta dónde baja el alisado respecto de la barbilla
    f = f * sm((P[:, 2] - (g['z0'] + ZB)) / 0.02)
    LX = float(os.environ.get('LATX', '0'))
    if LX > 0: f = f * sm((LX - np.abs(P[:, 0])) / 0.02)   # las mejillas de los lados quedan como estaban
    Wn = vecinos(); F = f[:, None]; Q = P.copy()
    for _ in range(IT):
        Q = Q + 0.5 * F * (Wn @ Q - Q); Q = Q - 0.53 * F * (Wn @ Q - Q)
    # nunca hacia fuera (la cabeza no crece: el equipo que pasa cerca de la cara sigue igual de lejos)
    Nw = np.array([(M3 @ v.normal).normalized()[:] for v in bm.verts])
    for _ in range(3):
        fuera = ((Q - P) * Nw).sum(1); Q = Q - Nw * np.maximum(fuera, 0)[:, None]
    print('liso: hacia fuera máx (mm) tras limitar', float(np.maximum(((Q - P) * Nw).sum(1), 0).max() * 1000))
    for v, q in zip(bm.verts, Q): v.co = MI @ Vector(q)
    print('liso: taubin, mov máx (m)', float(np.linalg.norm(Q - P, axis=1).max()))
elif METODO == 'campo':
    # misma malla (ni se borra ni se añade nada): la cara es una «altura» sobre (x, z); cada vértice de la superficie se
    # lleva por delante hasta la superficie suave ajustada a la cabeza y los de dentro (ojos, boca) quedan 6 mm por debajo
    c = np.array([0.0, g['yc'], (g['z0'] + g['z1']) / 2 + 0.01])
    D = P - c; R = np.linalg.norm(D, axis=1); U = D / R[:, None]
    ex = [e for e in itertools.product(range(5), repeat=3) if sum(e) <= 4]
    B = lambda U: np.stack([U[:, 0] ** a * U[:, 1] ** b * U[:, 2] ** k for a, b, k in ex], 1)
    sel = (wh > 0.5) & (P[:, 2] > g['z0'] + 0.015); Bs = B(U[sel]); Rs = R[sel]; w = np.ones(len(Rs))
    for _ in range(6):
        sw = np.sqrt(w)[:, None]
        co_ = np.linalg.solve((Bs * sw).T @ (Bs * sw) + 1e-5 * np.eye(len(ex)), (Bs * sw).T @ (Rs * sw[:, 0]))
        w = np.where(Rs - Bs @ co_ < -0.003, 0.02, 1.0)
    OFFS = float(os.environ.get('OFFS', '0.002'))
    def frente_(q, off):
        lo = np.full(len(q), c[1] - 0.25); hi = np.full(len(q), c[1] + 0.02)
        def dentro_(y):
            p_ = q.copy(); p_[:, 1] = y; d_ = p_ - c; r_ = np.linalg.norm(d_, axis=1); u_ = d_ / r_[:, None]
            return r_ < (B(u_) @ co_ - off)
        ok = dentro_(hi) & ~dentro_(lo)
        for _ in range(30):
            m_ = (lo + hi) / 2; dm = dentro_(m_); hi = np.where(dm, m_, hi); lo = np.where(dm, lo, m_)
        out = q.copy(); out[ok, 1] = hi[ok]; return out, ok
    Nw = np.array([(M3 @ v.normal).normalized()[:] for v in bm.verts])
    T0, ok0 = frente_(P, OFFS)
    detras = P[:, 1] - T0[:, 1]
    hondo = (detras > float(os.environ.get('HOND', '0.012'))) | ((detras > 0.003) & (-Nw[:, 1] < 0.2))   # cavidades: muy al fondo o sin mirar al frente
    HOFF = float(os.environ.get('HOFF', '0.006')); Ti, _ = frente_(P, OFFS + HOFF)
    T = np.where(hondo[:, None], np.maximum(Ti, P * 0 + Ti), T0)
    T[:, 1] = np.where(hondo, np.maximum(Ti[:, 1], P[:, 1]), T0[:, 1])   # lo hondo no sale: como mucho a 6 mm bajo la superficie
    fr = np.clip((-Nw[:, 1] + 0.1) / 0.4, 0, 1)            # solo lo que mira hacia delante (no la parte de abajo de la barbilla)
    fw = f * np.where(ok0, 1, 0) * np.where(hondo, 1, fr)
    Q = P + fw[:, None] * (T - P)
    # relajación sobre la superficie (sin pliegues), sin mover lo hondo
    Wn = vecinos(); mov = (fw > 0.05) & ~hondo
    for _ in range(IT):
        L_ = Wn @ Q - Q; Q2 = Q + 0.5 * fw[:, None] * L_
        Tq, okq = frente_(Q2, OFFS); Q2 = np.where((mov & okq)[:, None], Q2 + fw[:, None] * (Tq - Q2), Q2)
        Q = np.where(mov[:, None], Q2, Q)
    for v, q in zip(bm.verts, Q): v.co = MI @ Vector(q)
    print('liso: campo, superficie', int(mov.sum()), 'hondos', int((hondo & (f > 0.05)).sum()), 'mov máx', float(np.linalg.norm(Q - P, axis=1).max()))
elif METODO == 'mascara':
    # la cara original no se rehace: se cubre con una «máscara» nueva, regular y lisa (rejilla sobre (x, z) llevada a la
    # superficie suave ajustada a la cabeza), pegada al hueso Head. Lo poco de la cara original que sobresale (nariz,
    # labios) se mete por detrás de la máscara; ojos y boca quedan dentro, tapados. El borde de la máscara se hunde en la piel.
    from scipy.ndimage import distance_transform_edt
    from scipy.spatial import cKDTree
    c = np.array([0.0, g['yc'], (g['z0'] + g['z1']) / 2 + 0.01])
    D = P - c; R = np.linalg.norm(D, axis=1); U = D / R[:, None]
    ex = [e for e in itertools.product(range(5), repeat=3) if sum(e) <= 4]
    B = lambda U: np.stack([U[:, 0] ** a * U[:, 1] ** b * U[:, 2] ** k for a, b, k in ex], 1)
    sel = (wh > 0.5) & (P[:, 2] > g['z0'] + 0.015); Bs = B(U[sel]); Rs = R[sel]; w = np.ones(len(Rs))
    for _ in range(6):
        sw = np.sqrt(w)[:, None]
        co_ = np.linalg.solve((Bs * sw).T @ (Bs * sw) + 1e-5 * np.eye(len(ex)), (Bs * sw).T @ (Rs * sw[:, 0]))
        w = np.where(Rs - Bs @ co_ < -0.003, 0.02, 1.0)
    def frente_(q, off=0.0):
        lo = np.full(len(q), c[1] - 0.25); hi = np.full(len(q), c[1] + 0.02)
        def dentro_(y):
            p_ = q.copy(); p_[:, 1] = y; d_ = p_ - c; r_ = np.linalg.norm(d_, axis=1); u_ = d_ / r_[:, None]
            return r_ < (B(u_) @ co_ - off)
        ok = dentro_(hi) & ~dentro_(lo)
        for _ in range(30):
            m_ = (lo + hi) / 2; dm = dentro_(m_); hi = np.where(dm, m_, hi); lo = np.where(dm, lo, m_)
        return hi, ok
    H = float(os.environ.get('PASO', '0.004'))
    xs = np.arange(-0.11, 0.11 + 1e-9, H); zs = np.arange(g['z0'] - 0.03, g['z1'] + 1e-9, H)
    GX, GZ = np.meshgrid(xs, zs, indexing='ij'); G = np.stack([GX.ravel(), np.zeros(GX.size), GZ.ravel()], 1)
    Y, okg = frente_(G); Y = Y.reshape(GX.shape); okg = okg.reshape(GX.shape)
    # inclinación de la superficie: solo donde mira hacia delante (no bajo la barbilla ni en los lados)
    dYx = np.gradient(Y, H, axis=0); dYz = np.gradient(Y, H, axis=1)
    frontal = 1 / np.sqrt(1 + dYx ** 2 + dYz ** 2)
    # zona de cara: f de los vértices de la superficie de la cara más cercanos en (x, z)
    del_ = (-np.array([(M3 @ v.normal).normalized()[:] for v in bm.verts])[:, 1] > 0.3) & (f > 0.01)
    kd = cKDTree(P[del_][:, [0, 2]]); dd, ii = kd.query(np.stack([GX.ravel(), GZ.ravel()], 1))
    fg = np.where(dd < 0.01, f[del_][ii], 0).reshape(GX.shape)
    UMB = float(os.environ.get('UMB', '0.5')); FR = float(os.environ.get('FR', '0.5'))
    mask = okg & (fg > UMB) & (frontal > FR)
    from scipy.ndimage import binary_opening, binary_fill_holes, label
    mask = binary_fill_holes(binary_opening(mask, iterations=2))
    lb, nl = label(mask)
    if nl > 1: mask = lb == (np.argmax(np.bincount(lb.ravel())[1:]) + 1)
    dist = distance_transform_edt(mask) * H            # distancia (m) al borde de la máscara
    BORDE = float(os.environ.get('BORDE', '0.016')); FUERA = float(os.environ.get('FUERA', '0.0006')); HUND = float(os.environ.get('HUND', '0.004'))
    from scipy.ndimage import gaussian_filter
    # contorno sin escalones: máscara suavizada y vuelta a umbralizar
    mask = gaussian_filter(mask.astype(float), 1.5) > 0.5
    dist = gaussian_filter(distance_transform_edt(mask) * H, 1.0) * mask
    # piel real (lo más adelantado cerca de cada punto): en el borde la máscara queda por detrás de ella
    kd2 = cKDTree(P[del_][:, [0, 2]]); Sy = np.full(GX.size, np.nan)
    for n_, vec in enumerate(kd2.query_ball_point(np.stack([GX.ravel(), GZ.ravel()], 1), 0.006)):
        if vec: Sy[n_] = P[del_][vec, 1].min()
    Sy = Sy.reshape(GX.shape); hayS = ~np.isnan(Sy); Sy = np.where(hayS, Sy, Y)
    dd4, ii4 = kd2.query(np.stack([GX.ravel(), GZ.ravel()], 1), k=4); w4 = 1 / np.maximum(dd4, 1e-4) ** 2
    Sl = ((P[del_][:, 1][ii4] * w4).sum(1) / w4.sum(1)).reshape(GX.shape)     # piel local (sin sesgo hacia delante)
    # superficie de la cara a partir de la piel real: se quitan los bultos (nariz, labios) y los huecos (ojos, boca)
    # con un suavizado robusto; el mentón y los pómulos se conservan
    from scipy.ndimage import grey_closing, grey_opening
    from scipy.ndimage import binary_dilation
    zona = binary_dilation(mask, iterations=int(os.environ.get('DIL', '6')))
    def bola(r):
        n = int(np.ceil(r / H)); a_ = np.arange(-n, n + 1) * H; d2 = a_[:, None] ** 2 + a_[None, :] ** 2
        return np.where(d2 <= r * r, np.sqrt(np.maximum(r * r - d2, 0)) - r, -1.0)   # bola (no plana)
    def gs(E, sg):
        wz = gaussian_filter(zona.astype(float), sg); return gaussian_filter(np.where(zona, E, 0), sg) / np.maximum(wz, 1e-6)
    h0 = -np.where(zona, Sy, Y)                                   # altura hacia delante
    h1 = grey_closing(h0, structure=bola(float(os.environ.get('RC', '0.014'))))   # tapa ojos y boca
    h2 = grey_opening(h1, structure=bola(float(os.environ.get('RO', '0.011'))))   # quita nariz y labios
    E = -h2
    E = gs(E, float(os.environ.get('SIG2', '0.004')) / H)
    if os.environ.get('DBG'):
        i0 = np.argmin(abs(xs))
        for j in range(0, len(zs), 2): print('DBGe', round(zs[j],3), round(Y[i0,j],4), round(Sy[i0,j],4), round(E[i0,j],4), int(mask[i0,j]))
    Y = np.where(zona, E, Y)
    # segunda pasada: la zona se decide con la superficie nueva (sigue el mentón real hasta su parte de abajo)
    if os.environ.get('PASADA2', '1') == '1':
        fr2 = 1 / np.sqrt(1 + np.gradient(Y, H, axis=0) ** 2 + np.gradient(Y, H, axis=1) ** 2)
        m2 = zona & hayS & (fg > UMB) & (fr2 > FR) & (GZ < g['z1'] - float(os.environ.get('ZTOP', '0.0')))
        print('liso: z1', round(g['z1'], 3))
        m2 = binary_fill_holes(binary_opening(m2, iterations=2)); lb, nl = label(m2)
        if nl > 1: m2 = lb == (np.argmax(np.bincount(lb.ravel())[1:]) + 1)
        mask = gaussian_filter(m2.astype(float), 1.5) > 0.5
        dist = gaussian_filter(distance_transform_edt(mask) * H, 1.0) * mask
    t_ = sm(dist / BORDE)
    if os.environ.get('DBG'):
        i0 = np.argmin(abs(xs)); 
        for j in range(0, len(zs), 2): print('DBGc', round(zs[j],3), round(Y[i0,j],4), round(Sy[i0,j],4), int(mask[i0,j]), round(dist[i0,j],4), round(frontal[i0,j],2), round(fg[i0,j],2))
    off = -((1 - t_) * (np.clip(Sl - Y, 0, float(os.environ.get('TUCK', '0.004'))) + HUND) + t_ * (-FUERA))   # >0: por delante de la superficie
    # frente (sin rasgos): la máscara no queda por delante de la piel real (el cable que pasa rozando la frente no la toca)
    ZF = float(os.environ.get('ZFRENTE', '0'))
    if ZF > 0:
        wf = sm((GZ - (g['z1'] - ZF)) / 0.015)
        yM = Y - off; yM = np.where(wf > 0, np.maximum(yM, yM * (1 - wf) + np.maximum(yM, Sl - FUERA) * wf), yM); off = Y - yM
    # vértices de la máscara
    idx = -np.ones(GX.shape, int); nv0 = len(bm.verts); nuevos = []
    for i, j in zip(*np.nonzero(mask)):
        p = Vector((GX[i, j], Y[i, j] - off[i, j], GZ[i, j]))
        v = bm.verts.new(MI @ p); idx[i, j] = len(nuevos); nuevos.append(v)
    # pesos: los de la piel original más cercana (la máscara se mueve con la cara de debajo: mandíbula, cuello)
    kd3 = cKDTree(P[del_]); orig_ = np.nonzero(del_)[0]; bm.verts.ensure_lookup_table()
    pesos_ = [{gi: w_ for gi, w_ in bm.verts[k][dl].items()} for k in range(len(P))]
    for v in nuevos:
        _, kk = kd3.query(np.array((MW @ v.co)[:]), k=6)
        acc = {}
        for k in orig_[kk]:
            for gi, w_ in pesos_[k].items(): acc[gi] = acc.get(gi, 0) + w_ / 6
        for gi, w_ in acc.items():
            if w_ > 1e-3: v[dl][gi] = w_
    caras = []
    for i in range(GX.shape[0] - 1):
        for j in range(GX.shape[1] - 1):
            q = [idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]]
            if min(q) < 0: continue
            vs = [nuevos[k] for k in q]
            try: fc = bm.faces.new(vs)
            except ValueError: continue
            fc.smooth = True; caras.append(fc)
    caras = bmesh.ops.triangulate(bm, faces=caras, quad_method='BEAUTY')['faces']
    mat0 = None
    for fc in caras:
        for lo in fc.loops: lo[uvl].uv = uv0
        fc.normal_update()
        if (M3 @ fc.normal)[1] > 0: fc.normal_flip()
    # la cara original que sobresale se mete por detrás de la máscara (1 mm), con transición suave
    from scipy.interpolate import RegularGridInterpolator as RGI
    Yb = RGI((xs, zs), Y - off, bounds_error=False, fill_value=np.nan)
    dI = RGI((xs, zs), dist, bounds_error=False, fill_value=0.0)
    q = P[:, [0, 2]]; yb = Yb(q); di = dI(q)
    lim = yb + float(os.environ.get('MARGEN', '0.001'))                                         # la piel original no puede quedar por delante de esto
    nfr_ = -np.array([(M3 @ v.normal).normalized()[:] for v in bm.verts[:len(P)]])[:, 1]
    cara_ = (nfr_ > float(os.environ.get('NFR', '0.2'))) | (di > float(os.environ.get('DIN', '0.008')))
    pesa = sm((di - float(os.environ.get('PD0', '0.002'))) / float(os.environ.get('PD1', '0.008'))) * (f > 0.01) * cara_
    ny = np.where(np.isnan(lim) | (pesa <= 0), P[:, 1], P[:, 1] + pesa * np.maximum(lim - P[:, 1], 0))
    SN = float(os.environ.get('SNAP', '0'))
    if SN > 0:
        # la piel de la cara se apoya en la misma superficie lisa (sin escalón con la máscara); la transición va por fuera
        zona2 = binary_dilation(mask, iterations=int(os.environ.get('DIL2', '4')))
        dz_ = gaussian_filter(distance_transform_edt(zona2) * H, 1.0)
        Yg = RGI((xs, zs), Y, bounds_error=False, fill_value=np.nan)(q); dZ = RGI((xs, zs), dz_, bounds_error=False, fill_value=0.0)(q)
        ws = sm(dZ / float(os.environ.get('SNAPB', '0.015'))) * (f > 0.01) * cara_ * (np.abs(P[:, 1] - Yg) < float(os.environ.get('SNAPH', '0.006')))
        ws = np.where(np.isnan(Yg), 0, ws)
        ny = np.where(ws > 0, ny + ws * ((np.nan_to_num(Yg) + SN) - ny), ny)
        print('liso: piel apoyada', int((ws > 0.01).sum()))
    nmov = 0
    bm.verts.ensure_lookup_table()
    for k in np.nonzero(ny != P[:, 1])[0]:
        p = P[k].copy(); p[1] = ny[k]; bm.verts[k].co = MI @ Vector(p); nmov += 1
    print('liso: máscara, vértices', len(nuevos), 'caras', len(caras), 'piel metida', nmov, 'máx (mm)', float(np.nanmax(ny - P[:, 1]) * 1000))
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    P, wh, f, g = campo()
elif METODO == 'cilindro':
    # v249b: máscara lisa en coordenadas cilíndricas (envuelve la cara hasta las sienes y la mandíbula). La cara original
    # no se toca (ni se mueve ni se borra): sus vértices bajo la máscara llevan _CARA = 2 y el shader no los pinta.
    from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_closing, grey_opening, binary_dilation, binary_opening, binary_fill_holes, label
    from scipy.spatial import cKDTree
    from scipy.interpolate import RegularGridInterpolator as RGI
    env = lambda k, d: float(os.environ.get(k, d))
    yc = g['yc'] + env('YEJE', '0.0'); RR = env('RREF', '0.085'); H = env('PASO', '0.004')
    def a_b_h(Q):
        th = np.arctan2(Q[:, 0], -(Q[:, 1] - yc)); r = np.hypot(Q[:, 0], Q[:, 1] - yc)
        return th * RR, Q[:, 2], r
    def a_inv(a, b, h):
        th = a / RR; return np.stack([h * np.sin(th), yc - h * np.cos(th), b], -1)
    A_, B_, R_ = a_b_h(P)
    Nw = np.array([(M3 @ v.normal).normalized()[:] for v in bm.verts])
    radial = np.stack([np.sin(A_ / RR), -np.cos(A_ / RR), np.zeros(len(P))], 1)
    fuera = (Nw * radial).sum(1)
    TM = np.radians(env('TMAX', '85')) * RR
    del_ = (fuera > env('NFU', '0.35')) & (f > 0.01) & (np.abs(A_) < TM + 0.02)
    as_ = np.arange(-TM, TM + 1e-9, H); bs = np.arange(g['z0'] - 0.03, g['z1'] + 1e-9, H)
    GA, GB = np.meshgrid(as_, bs, indexing='ij'); GQ = np.stack([GA.ravel(), GB.ravel()], 1)
    kd = cKDTree(np.stack([A_[del_], B_[del_]], 1)); Rd = R_[del_]; fd = f[del_]
    Sy = np.full(GA.size, np.nan)
    for n_, vec in enumerate(kd.query_ball_point(GQ, 0.006)):
        if vec: Sy[n_] = Rd[vec].max()
    Sy = Sy.reshape(GA.shape); hayS = ~np.isnan(Sy)
    dd4, ii4 = kd.query(GQ, k=4); w4 = 1 / np.maximum(dd4, 1e-4) ** 2
    Sl = ((Rd[ii4] * w4).sum(1) / w4.sum(1)).reshape(GA.shape)
    dd, ii = kd.query(GQ); fg = np.where(dd < 0.01, fd[ii], 0).reshape(GA.shape)
    UMB = env('UMB', '0.3'); FR = env('FR', '0.45')
    def limpia(m):
        m = binary_fill_holes(binary_opening(m, iterations=2)); lb, nl = label(m)
        if nl > 1: m = lb == (np.argmax(np.bincount(lb.ravel())[1:]) + 1)
        return gaussian_filter(m.astype(float), 1.5) > 0.5
    techo = GB < g['z1'] - env('ZTOP', '0.0')
    mask = limpia(hayS & (fg > UMB) & techo)
    zona = binary_dilation(mask, iterations=6) & hayS
    def bola(r):
        n = int(np.ceil(r / H)); a_ = np.arange(-n, n + 1) * H; d2 = a_[:, None] ** 2 + a_[None, :] ** 2
        return np.where(d2 <= r * r, np.sqrt(np.maximum(r * r - d2, 0)) - r, -1.0)
    # relleno de lo que no tiene piel (para que el cierre/apertura no vea escalones en el borde)
    h0 = np.where(hayS, Sy, np.nan)
    m_ = ~np.isnan(h0); h0f = np.where(m_, h0, 0)
    for _ in range(40):
        gw = gaussian_filter(m_.astype(float), 2); gv = gaussian_filter(np.where(m_, h0f, 0), 2) / np.maximum(gw, 1e-6)
        h0f = np.where(m_, h0, gv)
    h1 = grey_closing(h0f, structure=bola(env('RC', '0.02')))      # tapa ojos y boca
    h2 = grey_opening(h1, structure=bola(env('RO', '0.025')))      # quita nariz y labios
    E = gaussian_filter(h2, env('SIG2', '0.008') / H)
    if os.environ.get('DBG'):
        i0 = np.argmin(np.abs(as_))
        for j in range(0, len(bs), 2): print('DBGk', round(bs[j], 3), round(float(Sy[i0, j]) if hayS[i0, j] else -1, 4), round(float(h0f[i0, j]), 4), round(float(h1[i0, j]), 4), round(float(h2[i0, j]), 4), round(float(E[i0, j]), 4), int(mask[i0, j]))
    gA = np.gradient(E, H, axis=0) - 0 ; gB = np.gradient(E, H, axis=1)
    # inclinación respecto de la dirección radial (en la superficie cilíndrica, 1 = de frente)
    fr2 = 1 / np.sqrt(1 + (gA * RR / np.maximum(E, 0.03)) ** 2 + gB ** 2)
    mask = limpia(hayS & (fg > UMB) & (fr2 > FR) & techo)
    dist = gaussian_filter(distance_transform_edt(mask) * H, 1.0) * mask
    BORDE = env('BORDE', '0.016'); FUERA = env('FUERA', '0.0008'); HUND = env('HUND', '0.002')
    t_ = sm(dist / BORDE)
    Hm = (1 - t_) * (np.minimum(Sl, E) - HUND) + t_ * (E + FUERA)
    SNAPC = os.environ.get('SNAPC') == '1'
    if SNAPC: Hm = E - env('MASKB', '0.0006')
    idx = -np.ones(GA.shape, int); nv0 = len(bm.verts); nuevos = []
    for i, j in zip(*np.nonzero(mask)):
        p = a_inv(GA[i, j], GB[i, j], Hm[i, j])
        v = bm.verts.new(MI @ Vector(p)); idx[i, j] = len(nuevos); nuevos.append(v)
    kd3 = cKDTree(P[del_]); orig_ = np.nonzero(del_)[0]; bm.verts.ensure_lookup_table()
    pesos_ = {}
    for v in nuevos:
        _, kk = kd3.query(np.array((MW @ v.co)[:]), k=6); acc = {}
        for k in orig_[kk]:
            if k not in pesos_: pesos_[k] = {gi: w_ for gi, w_ in bm.verts[k][dl].items()}
            for gi, w_ in pesos_[k].items(): acc[gi] = acc.get(gi, 0) + w_ / 6
        for gi, w_ in acc.items():
            if w_ > 1e-3: v[dl][gi] = w_
    caras = []
    for i in range(GA.shape[0] - 1):
        for j in range(GA.shape[1] - 1):
            q = [idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]]
            if min(q) < 0: continue
            try: fc = bm.faces.new([nuevos[k] for k in q])
            except ValueError: continue
            fc.smooth = True; caras.append(fc)
    caras = bmesh.ops.triangulate(bm, faces=caras, quad_method='BEAUTY')['faces']
    for fc in caras:
        for lo in fc.loops: lo[uvl].uv = uv0
        fc.normal_update()
        cc = sum((MW @ v.co for v in fc.verts), Vector()) / len(fc.verts)
        if (M3 @ fc.normal).dot(Vector((cc.x, cc.y - yc, 0))) < 0: fc.normal_flip()
    # vértices originales bajo la máscara (todo lo de delante: nariz, ojos, boca, su interior) → ocultos
    dI = RGI((as_, bs), dist, bounds_error=False, fill_value=0.0)
    di = dI(np.stack([A_, B_], 1))
    OCULTO = env('OCULTO', '0.006')
    mI = RGI((as_, bs), mask.astype(float), method='nearest', bounds_error=False, fill_value=0.0)(np.stack([A_, B_], 1)) > 0.5
    if SNAPC:
        # la piel de la cara se apoya en la superficie lisa (radialmente), con una transición de RAMPA m por fuera de la
        # máscara: sin costura. Lo hondo (ojos, interior de la boca) se oculta: la máscara, justo detrás, tapa los huecos
        zona2 = binary_dilation(mask, iterations=int(os.environ.get('DIL2', '5'))) & hayS
        dz_ = gaussian_filter(distance_transform_edt(zona2) * H, 1.0) * zona2
        Q2 = np.stack([A_, B_], 1)
        Ev = RGI((as_, bs), E, bounds_error=False, fill_value=np.nan)(Q2)
        wv = sm(RGI((as_, bs), dz_, bounds_error=False, fill_value=0.0)(Q2) / env('RAMPA', '0.015'))
        CAV = env('CAV', '0.006')
        abajo = (Nw[:, 2] < -env('ABAJO', '0.4')) & (di < 0.02)
        # «por fuera»: lo más adelantado en su entorno (a, b) de 3 mm; lo que queda detrás de otra lámina (párpados por
        # dentro, labios por dentro, fosas nasales) se lleva detrás de la superficie
        cabz = (np.abs(A_) < TM + 0.01) & (wh > 0.02)
        kdv = cKDTree(np.stack([A_[cabz], B_[cabz]], 1)); Rc = R_[cabz]; Smax = R_.copy()
        for k_, vec in zip(np.nonzero(cabz)[0], kdv.query_ball_point(np.stack([A_[cabz], B_[cabz]], 1), env('RVEC', '0.003'))):
            Smax[k_] = Rc[vec].max()
        cav = ~np.isnan(Ev) & (di > 0.004) & ((R_ <= Ev - CAV) | (R_ < Smax - env('TOLV', '0.002')))
        sup = (np.abs(A_) < TM) & (wh > 0.05) & ~np.isnan(Ev) & ((fuera > 0.15) | (di > 0.006) | cav) & ~abajo
        wv = np.where(sup, wv, 0)
        objetivo = np.nan_to_num(Ev) - np.where(cav, env('CAVB', '0.003'), 0.0)
        nR = R_ + wv * (objetivo - R_)
        Pn = a_inv(A_, B_, nR)
        bm.verts.ensure_lookup_table()
        for k in np.nonzero(wv > 1e-4)[0]: bm.verts[k].co = MI @ Vector(Pn[k])
        MODIF = list(np.nonzero(wv > 1e-4)[0])
        oculto = np.zeros(len(P), bool) if os.environ.get('OCULTA') != '1' else (cav & mI)
        print('liso: piel apoyada', int((wv > 0.01).sum()), 'mov máx', float(np.abs(nR - R_).max()))
    else:
        oculto = (di > OCULTO) & mI & (np.abs(A_) < TM) & (wh > 0.05) & ((Nw[:, 2] > -float(os.environ.get('ABAJO', '0.4'))) | (di > 0.02))   # lo de debajo de la barbilla (mira al suelo) se ve desde abajo: no se oculta
        # un triángulo de la cara original solo se oculta si todos sus vértices están bien dentro (sin agujeros en el borde)
        bm.verts.ensure_lookup_table(); dentro = (di > 0.004) & mI
        for _ in range(int(os.environ.get('EROS', '1'))):
            ok_ = oculto.copy()
            for k in np.nonzero(oculto)[0]:
                if k < len(bm.verts) and any(not dentro[e.other_vert(bm.verts[k]).index] for e in bm.verts[k].link_edges if e.other_vert(bm.verts[k]).index < len(P)): ok_[k] = False
            oculto = ok_
    CARA_ORIG = np.where(oculto, 2.0, 0.0)
    print('liso: cilindro, máscara', len(nuevos), 'caras', len(caras), 'ocultos', int(oculto.sum()))
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    P, wh, f, g = campo()
elif METODO != 'cabeza':
    c = np.array([0.0, g['yc'], (g['z0'] + g['z1']) / 2 + 0.01])
    D = P - c; R = np.linalg.norm(D, axis=1); U = D / R[:, None]
    ex = [e for e in itertools.product(range(5), repeat=3) if sum(e) <= 4]
    B = lambda U: np.stack([U[:, 0] ** a * U[:, 1] ** b * U[:, 2] ** k for a, b, k in ex], 1)
    sel = (wh > 0.5) & (P[:, 2] > g['z0'] + 0.015); Bs = B(U[sel]); Rs = R[sel]; w = np.ones(len(Rs))
    for _ in range(6):
        sw = np.sqrt(w)[:, None]
        co_ = np.linalg.solve((Bs * sw).T @ (Bs * sw) + 1e-5 * np.eye(len(ex)), (Bs * sw).T @ (Rs * sw[:, 0]))
        w = np.where(Rs - Bs @ co_ < -0.003, 0.02, 1.0)
    Rf = B(U) @ co_
    def sup(q):
        u = (q - c) / np.linalg.norm(q - c, axis=1)[:, None]; return c + u * (B(u) @ co_ - OFFS)[:, None]
    OFFS = float(os.environ.get('OFFS', '0.004'))   # la cara lisa queda algo por dentro de la original (nada sobresale)
    UMB = float(os.environ.get('UMB', '0.6'))
    cono = (-U[:, 1] > float(os.environ.get('CONO', '0.5'))) & (P[:, 2] > g['z0'] + float(os.environ.get('ZJ', '0.035')))
    borrar = ((f > UMB) | ((R < Rf - 0.008) & (f > 0.3))) & cono
    n_old = int((~borrar).sum())
    fl = bm.verts.layers.int.new('fijo')
    for v in bm.verts: v[fl] = 1
    esfijo = lambda v: v[fl] == 1
    bl = bm.verts.layers.int.new('borde0')                     # bordes abiertos que ya existían (no se tapan)
    for e in bm.edges:
        if e.is_boundary:
            for v in e.verts: v[bl] = 1
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(borrar)[0]], context='VERTS')
    bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
    cerca = lambda v: np.linalg.norm(np.array((MW @ v.co)[:]) - c) < 0.16
    bnd = [e for e in bm.edges if e.is_boundary and not all(v[bl] == 1 for v in e.verts) and all(cerca(v) and v[dl].get(gH, 0) > 0.02 for v in e.verts)]
    _mx('antes de tapar')
    hf = bmesh.ops.holes_fill(bm, edges=bnd, sides=0)['faces']
    for fc in hf: fc.material_index = fc.material_index
    pf = bmesh.ops.triangulate(bm, faces=hf, quad_method='BEAUTY', ngon_method='BEAUTY')['faces']
    for fc in pf: fc.tag = True
    print('liso: parche, borrados', int(borrar.sum()), 'borde', len(bnd), 'triángulos', len(pf))
    def sup_frente(q):
        # cada punto conserva x y z y se lleva por delante (-Y) hasta la superficie suave (bisección)
        lo = np.full(len(q), c[1] - 0.25); hi = np.full(len(q), c[1] + 0.02)
        def dentro_(y):
            p_ = q.copy(); p_[:, 1] = y; d_ = p_ - c; r_ = np.linalg.norm(d_, axis=1); u_ = d_ / r_[:, None]
            return r_ < (B(u_) @ co_ - OFFS)
        ok = dentro_(hi) & ~dentro_(lo)
        for _ in range(30):
            m_ = (lo + hi) / 2; dm = dentro_(m_); hi = np.where(dm, m_, hi); lo = np.where(dm, lo, m_)
        out = sup(q); out[ok, 1] = hi[ok]; out[ok, 0] = q[ok, 0]; out[ok, 2] = q[ok, 2]
        return out
    def relaja(it):
        movil = [v for v in bm.verts if not esfijo(v)]
        if not movil: return
        for _ in range(it):
            nue = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), 0.6) for v in movil}
            for v, q in nue.items(): v.co = q
            Qm = sup_frente(np.array([(MW @ v.co)[:] for v in movil]))
            for v, q in zip(movil, Qm): v.co = MI @ Vector(q)
    _mx('tapado'); relaja(20)
    for _ in range(int(os.environ.get('NSUB', '3'))):
        ein = [e for e in bm.edges if e.link_faces and all(fc2.tag for fc2 in e.link_faces) and not (esfijo(e.verts[0]) and esfijo(e.verts[1]) and e.is_boundary)]
        r_ = bmesh.ops.subdivide_edges(bm, edges=ein, cuts=1, use_grid_fill=True)
        # los vértices nuevos (cortes de arista y relleno interior) se mueven: la capa se interpolaba a 1 y los huecos
        # de memoria de lo borrado se reutilizan (no van al final de la lista)
        for clave in ('geom_split', 'geom_inner', 'geom'):
            for x in r_.get(clave, []):
                if isinstance(x, bmesh.types.BMVert): x[fl] = 0
        bm.verts.ensure_lookup_table()
        # caras del parche: las que tienen algún vértice móvil
        bm.faces.ensure_lookup_table()
        pf = [fc for fc in bm.faces if any(not esfijo(v) for v in fc.verts) or fc.tag]
        pf = bmesh.ops.triangulate(bm, faces=pf, quad_method='BEAUTY', ngon_method='BEAUTY')['faces']
        for fc in bm.faces: fc.tag = any(not esfijo(v) for v in fc.verts) or fc.tag
        _mx('subdiv'); relaja(40); _mx('relajado')
    pf = [fc for fc in bm.faces if fc.tag]
    movil = [v for v in bm.verts if not esfijo(v)]
    # costura: anillo de vértices originales junto al parche, alisado (sin escalón entre parche y cara)
    from collections import deque
    dist_ = {v: 0 for v in movil}; cola = deque(movil)
    while cola:
        v = cola.popleft()
        if dist_[v] >= 4: continue
        for e in v.link_edges:
            u = e.other_vert(v)
            if u not in dist_: dist_[u] = dist_[v] + 1; cola.append(u)
    anillo = [v for v, d in dist_.items() if 0 < d <= 4]
    for _ in range(int(os.environ.get('ITC', '20'))):
        for lam in (0.5, -0.53):
            nue = {v: v.co + (sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges) - v.co) * lam * (1 - (dist_[v] - 1) / 4) for v in anillo}
            for v, q in nue.items(): v.co = q
    print('liso: costura, vértices', len(anillo)); _mx('costura')
    for v in movil:
        for gi in list(v[dl].keys()): del v[dl][gi]
        v[dl][gH] = 1.0
    for fc in pf:
        for lo in fc.loops: lo[uvl].uv = uv0
        fc.normal_update()
        cc = sum((MW @ v.co for v in fc.verts), Vector()) / len(fc.verts)
        if (M3 @ fc.normal).dot(cc - Vector(c)) < 0: fc.normal_flip()
    print('liso: parche, vértices nuevos', len(movil))
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    P, wh, f, g = campo()

if METODO == 'cabeza': exec(compile(open('../av4/cabeza.py').read(), 'cabeza.py', 'exec'))

# mapa normal: la zona de la cara en UV se lleva a «plano» (128,128,255) conservando el alfa (id de músculo)
img = None
for m in ob.data.materials:
    if m and m.use_nodes:
        for nd in m.node_tree.nodes:
            if nd.type == 'TEX_IMAGE' and nd.image and any(l.links and l.links[0].to_node.type == 'NORMAL_MAP' for l in nd.outputs): img = nd.image
if img:
    from PIL import Image, ImageDraw, ImageFilter
    w_, h_ = img.size; px = np.array(img.pixels[:], np.float32).reshape(h_, w_, 4)
    cv = Image.new('L', (w_, h_), 0); dr = ImageDraw.Draw(cv)
    for fc in bm.faces:
        fv = np.mean([f[l.vert.index] for l in fc.loops])
        if fv < 0.05: continue
        pts = [(l[uvl].uv.x * w_, l[uvl].uv.y * h_) for l in fc.loops]
        xs, ys = [p_[0] for p_ in pts], [p_[1] for p_ in pts]
        if max(xs) - min(xs) > 0.03 * w_ or max(ys) - min(ys) > 0.03 * h_: continue
        dr.polygon(pts, fill=int(255 * min(1, fv)))
    # el punto de UV fijo de la cara también queda plano
    dr.ellipse([uv0.x * w_ - 6, uv0.y * h_ - 6, uv0.x * w_ + 6, uv0.y * h_ + 6], fill=255)
    mk = np.asarray(cv.filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
    px[..., :3] = px[..., :3] * (1 - mk[..., None]) + np.array([0.5, 0.5, 1.0], np.float32) * mk[..., None]
    img.pixels[:] = px.ravel(); img.pack()
    print('liso: mapa normal aplanado, píxeles', int((mk > 0.5).sum()))
# la cara lisa lee un solo punto del mapa (sin manchas por UV estiradas)
nfix = 0
for fc in ([] if os.environ.get('NOUV') else bm.faces):
    if min(f[l.vert.index] for l in fc.loops) > 0.6:
        for lo in fc.loops: lo[uvl].uv = uv0
        nfix += 1
print('liso: caras con UV fija', nfix, 'vértices', len(bm.verts))
for nm_ in ('fijo', 'borde0'):
    l_ = bm.verts.layers.int.get(nm_)
    if l_ is not None: bm.verts.layers.int.remove(l_)
NV_FIN = len(bm.verts)
bm.normal_update(); bm.to_mesh(ob.data); bm.free(); ob.data.update()
# normales: los vértices movidos o nuevos toman la normal geométrica (la normal propia guardada era la de la cara original)
if METODO in ('mascara', 'cilindro', 'cabeza'):
    me = ob.data; mod_ = np.zeros(NV_FIN, bool); mod_[nv0:] = True
    for k in globals().get('MODIF', []): mod_[k] = True
    cv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', cv)
    cn = np.array([n.vector[:] for n in me.corner_normals]); vn = np.array([v.vector[:] for v in me.vertex_normals])
    sel_ = mod_[cv]; cn[sel_] = vn[cv[sel_]]
    for k_, n_ in globals().get('NORM_CAB', {}).items(): vn[k_] = n_
    if globals().get('NORM_CAB'): cn[sel_] = vn[cv[sel_]]
    me.normals_split_custom_set([tuple(x) for x in cn]); me.update()
    print('liso: normales nuevas en', int(sel_.sum()), 'esquinas')
if METODO in ('mascara', 'cilindro'):
    # _CARA = 1 en la máscara: el rig mide la cabeza sin ella (la cara original sigue debajo)
    at = ob.data.attributes.get('_CARA') or ob.data.attributes.new('_CARA', 'FLOAT', 'POINT')
    vals = np.zeros(NV_FIN, np.float32); vals[nv0:] = 1.0
    if METODO == 'cilindro': vals[:len(CARA_ORIG)] = CARA_ORIG
    at.data.foreach_set('value', vals)
    print('liso: _CARA', int(vals.sum()))
# v250 (referencia de Alejandro): caderas y muslos más estilizados. Cada muslo se estrecha en horizontal hacia el eje de
# su hueso (más de lado que de delante a atrás: el glúteo se conserva); los huesos no se mueven, así que el rig y las
# animaciones siguen igual. Se desvanece hacia la rodilla y hacia la cintura.
AX_ = float(os.environ.get('ADELG_X', '0')); AY_ = float(os.environ.get('ADELG_Y', '0'))
if AX_ > 0 or AY_ > 0:
    arm_ = ob.parent; AW = arm_.matrix_world
    me = ob.data; nvv = len(me.vertices)
    P = np.array([(MW @ v.co)[:] for v in me.vertices])
    for lado in ('Left', 'Right'):
        h = np.array((AW @ arm_.data.bones['mixamorig:%sUpLeg' % lado].head_local)[:])
        k = np.array((AW @ arm_.data.bones['mixamorig:%sLeg' % lado].head_local)[:])
        L_ = np.linalg.norm(k - h); dr = (k - h) / L_
        lado_x = np.sign(h[0])
        t = ((P - h) @ dr) / L_
        ax = h + np.clip(t, 0, 1)[:, None] * (k - h)
        w = sm((0.95 - t) / 0.35) * sm((t + 0.45) / 0.3) * sm((P[:, 0] * lado_x + 0.02) / 0.03)
        w = w * np.where(t < 0, sm((t + 0.45) / 0.45) * sm((P[:, 0] * lado_x - 0.03) / 0.04), 1)
        d = P - ax
        P[:, 0] = ax[:, 0] + d[:, 0] * (1 - AX_ * w)
        P[:, 1] = ax[:, 1] + d[:, 1] * (1 - AY_ * w)
    for v, q in zip(me.vertices, P): v.co = MI @ Vector(q)
    me.update()
    print('liso: muslos estrechados', AX_, AY_)
if img and os.path.exists('relieve.json'):
    exec(compile(open('../av4/relieve.py').read(), 'relieve.py', 'exec')); relieve(ob, img, 'relieve.json', (uv0.x, uv0.y))
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//fuente.blend'))
