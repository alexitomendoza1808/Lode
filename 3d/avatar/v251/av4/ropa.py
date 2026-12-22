# LODE v248 · ropa como malla propia (se ejecuta dentro de preparar2.py con exec: usa me, arm, co, hip, cue, L, dom, ...)
# La tela es una copia de las caras del cuerpo que cubre (mismas UV: el shader lee los músculos de la piel de debajo y su
# brillo se ve a través), alisada (sin surcos de músculo ni pliegue entre glúteos), separada de la piel y con dobladillo.
# Los pesos se copian del cuerpo y se suavizan: la tela se dobla en curva suave, sin pellizcos.
# El cuerpo recibe _ROPA = distancia (m) hacia dentro de la zona cubierta: el shader no lo pinta ahí (nunca asoma por la tela).
import bmesh, json
from scipy.sparse import csr_matrix, diags
from scipy.sparse.csgraph import dijkstra

RO = json.load(open('ropa.json'))
nv = len(me.data.vertices)
smt = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
X, Y, Z = co[:, 0], co[:, 1], co[:, 2]; AX = np.abs(X)
bases = np.array([sinlado(d) for d in dom])
frente = np.array([co[i, 2] > zcen(co[i, 1]) for i in range(nv)])
# posición a lo largo del muslo (0 = cadera, 1 = rodilla)
tmus = np.full(nv, 9.0); amus = np.zeros(nv)
for i in np.nonzero(bases == 'UpLeg')[0]:
    tmus[i], amus[i] = angulo(espejo(co[i]), L['LeftUpLeg'], L['LeftLeg'], ADEL, np.array([1.0, 0, 0]))
tronco_bajo = np.isin(bases, ['Hips', 'Spine', 'Spine1'])
prenda = np.zeros(nv, int)       # 0 nada, 1 short, 2 top
off = np.zeros(nv); suav = np.zeros(nv)

if 'short' in RO:
    S = RO['short']
    cint = hip + S['cintura'] - S.get('caidaFrente', 0) * frente
    # v250 (referencia): abertura lateral en el bajo (el dobladillo sube en punta en la costura de fuera)
    ab_ = S.get('abertura')
    dob = S['dobladillo'] - (ab_[0] * np.clip(1 - np.abs(amus - 90) / ab_[1], 0, 1) ** 1.5 if ab_ else 0)
    k = ((tronco_bajo & (Y <= cint)) | ((bases == 'UpLeg') & (tmus <= dob))) & (Y <= cint)
    _u = bases == 'UpLeg'; _q = _u & (AX > np.percentile(AX[_u], 90)); print('ropa: amus lado externo', np.median(amus[_q]), 'L UpLeg x', L['LeftUpLeg'][0])
    print('ropa: abertura', ab_, 'amus', np.percentile(amus[bases == 'UpLeg'], [1, 50, 99]), 'quitados', int(((bases == 'UpLeg') & (tmus <= S['dobladillo']) & (tmus > dob)).sum()))
    prenda[k] = 1
    o0, o1 = S['holgura']
    tl = np.where(bases == 'UpLeg', np.clip(tmus / S['dobladillo'], 0, 1), 0)
    offS = o0 + (o1 - o0) * smt(tl) ** 1.5

if 'top' in RO:
    T = RO['top']
    yb, yban, ypec = hip + T['abajo'], hip + T['banda'], hip + T['escote']
    zona = np.isin(bases, ['Spine1', 'Spine2', 'Shoulder', 'Neck', 'Spine'])
    # delante/detrás por la columna (la línea media de la superficie dejaba el canal entre los pechos como «espalda»)
    zcol = np.interp(Y, [hip, cue], [L['Hips'][2], L['Neck'][2]])
    frente = Z > zcol
    # delante: panel del bajo pecho al escote (más alto a los lados) y tirantes anchos hasta el hombro
    esc = ypec + T.get('escoteLados', 0.05) * smt(AX / T.get('escoteAncho', 0.12))
    if T.get('sisa'):   # v250 (referencia): por fuera del tirante el borde baja hacia la axila (sin «alas» hacia el brazo)
        esc = esc - T['sisa'] * smt((AX - T['tiranteX'] - T['tiranteAncho'] * 0.5) / 0.05)
    del_panel = frente & (Y >= yb) & (Y <= esc) & (AX < T.get('anchoDelante', 0.2))
    tir = (Y > esc - 0.03) & (Y <= cue + T.get('tiranteArriba', 0.03)) & (np.abs(AX - T['tiranteX']) < T['tiranteAncho'])
    # detrás: banda y espalda «racerback» (panel que se estrecha hacia arriba y se abre en dos tirantes)
    fr = np.clip((Y - yban) / max(cue - yban, 1e-3), 0, 1)
    xc = T['tiranteX'] * fr ** 0.8; hw = T['racer'] * (1 - fr) + T['tiranteAncho'] * fr
    det = ~frente & (Y >= yb) & ((Y <= yban) | ((Y <= cue + T.get('tiranteArriba', 0.03)) & (np.abs(AX - xc) < hw)))
    lados = (Y >= yb) & (Y <= min(esc.min(), yban + 0.06)) & ~frente
    k = zona & (del_panel | tir | det | lados) | (tronco_bajo & (Y >= yb) & (Y <= yban) )
    k &= Y >= yb
    prenda[k & (prenda == 0)] = 2

# --- contorno limpio: el indicador de cada prenda se difunde por la malla y la tela se corta en su nivel 0,5
# (la selección por vértices deja el borde en escalera; el nivel del indicador suavizado es una curva lisa)
ed = np.array([e.vertices[:] for e in me.data.edges])
AB = csr_matrix((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nv, nv))
WB = diags(1 / np.maximum(AB.sum(1).A1, 1)) @ AB
ms = []
for kp in (1, 2):
    m = (prenda == kp).astype(float)
    for _ in range(int(RO.get('contorno', 8))): m = 0.5 * m + 0.5 * (WB @ m)
    ms.append(m)
ms1, ms2 = ms
if 'short' in RO and RO['short'].get('abertura'):
    # v250: la abertura se corta después de difundir el contorno (si no, el suavizado la rellena); corte continuo y liso
    ab_ = RO['short']['abertura']; tri = np.clip(1 - np.abs(amus - (ab_[2] if len(ab_) > 2 else 90)) / ab_[1], 0, 1) ** 1.2
    dobN = RO['short']['dobladillo'] - ab_[0] * tri
    f_ = smt((dobN - tmus) / 0.035 + 0.5)
    ms1 = np.where(bases == 'UpLeg', ms1 * (1 - np.minimum(tri * 4, 1) * (1 - f_)), ms1)
msm = np.maximum(ms1, ms2)
cual = np.where(ms1 >= ms2, 1, 2)
if 'short' in RO:
    off = np.where(cual == 1, offS, off); suav = np.where(cual == 1, RO['short'].get('suave', 8), suav)
if 'top' in RO:
    off = np.where(cual == 2, RO['top']['holgura'], off); suav = np.where(cual == 2, RO['top'].get('suave', 14), suav)
mask = msm > 0.5
print('ropa: vértices short', int((prenda == 1).sum()), 'top', int((prenda == 2).sum()))

# --- grafo del cuerpo (aristas con longitud) para la distancia hacia dentro de la zona cubierta
MWo = np.array([v.co[:] for v in me.data.vertices])
ln = np.linalg.norm(MWo[ed[:, 0]] - MWo[ed[:, 1]], axis=1) * (MW.to_scale()[0])
G = csr_matrix((np.r_[ln, ln], (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nv, nv))
# distancia con signo medida desde el CORTE real (nivel 0,5 en cada arista), no desde el vértice:
# así el cuerpo se descarta exactamente hasta el borde de la tela, sin dientes ni huecos
A0, B0 = ed[:, 0], ed[:, 1]
cruz = mask[A0] != mask[B0]
ia = np.where(mask[A0], A0, B0)[cruz]; io = np.where(mask[A0], B0, A0)[cruz]
mi, mo = msm[ia], msm[io]; L = ln[cruz]
t = (mi - 0.5) / np.maximum(mi - mo, 1e-9)          # fracción de la arista entre el vértice de dentro y el corte
d_in = L * t; d_out = L * (1 - t)
dist = np.zeros(nv)
if cruz.any():
    src0 = np.full(nv, np.inf); np.minimum.at(src0, ia, d_in)
    neg = np.full(nv, np.inf); np.minimum.at(neg, io, d_out)
    S = np.nonzero(np.isfinite(src0))[0]
    # fuente virtual (nodo nv) unida a cada vértice del borde interior con su distancia al corte
    G2 = csr_matrix((np.r_[G.data, src0[S], src0[S]], (np.r_[G.tocoo().row, np.full(len(S), nv), S], np.r_[G.tocoo().col, S, np.full(len(S), nv)])), shape=(nv + 1, nv + 1))
    dd = dijkstra(G2, indices=nv, limit=0.2)[:nv]
    dist = np.where(mask, np.minimum(np.nan_to_num(dd, posinf=0.2), 0.2), 0)
    dist = np.where(np.isfinite(neg) & ~mask, -neg, dist)
attr('_ROPA', dist)
attr('_SHORT', np.full(nv, -1.0))   # sin ropa pintada: ahora es tela de verdad

# --- la malla de tela
# malla NUEVA (sin formas de agarre: copiar la del cuerpo y borrarle las formas también se las quitaba al cuerpo)
rmesh = bpy.data.meshes.new('Ropa')
ropa = bpy.data.objects.new('Ropa', rmesh)
for c in me.users_collection: c.objects.link(ropa)
ropa.parent = me.parent; ropa.matrix_parent_inverse = me.matrix_parent_inverse.copy(); ropa.matrix_world = me.matrix_world.copy()
for g in me.vertex_groups: ropa.vertex_groups.new(name=g.name)
for md in me.modifiers:
    if md.type == 'ARMATURE': mm = ropa.modifiers.new('Armature', 'ARMATURE'); mm.object = md.object
bm = bmesh.new(); bm.from_mesh(me.data)
for sk in list(bm.verts.layers.shape): bm.verts.layers.shape.remove(sk)
lay = bm.verts.layers.int.new('orig')
bm.verts.ensure_lookup_table()
for v in bm.verts: v[lay] = v.index
bm.verts.ensure_lookup_table()
guardar = set()
for fc in bm.faces:
    ids = [v.index for v in fc.verts]
    if any(mask[i] for i in ids): guardar.update(ids)
P00 = {v.index: v.co.copy() for v in bm.verts}
for v in bm.verts:
    if v.index in guardar and not mask[v.index]:
        cs = []
        for e in v.link_edges:
            u = e.other_vert(v)
            if mask[u.index]:
                a = (0.5 - msm[v.index]) / max(msm[u.index] - msm[v.index], 1e-6)
                cs.append(P00[v.index].lerp(P00[u.index], min(max(a, 0), 1)))
        if cs: v.co = sum(cs, Vector()) / len(cs)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in guardar], context='VERTS')
# fuera trocitos sueltos (islas pequeñas)
bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
vis = set(); islas = []
for v in bm.verts:
    if v in vis: continue
    pila = [v]; isla = []; vis.add(v)
    while pila:
        a = pila.pop(); isla.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in vis: vis.add(b); pila.append(b)
    islas.append(isla)
for isla in islas:
    if len(isla) < 200: bmesh.ops.delete(bm, geom=isla, context='VERTS')
bm.verts.ensure_lookup_table()
orig = np.array([v[lay] for v in bm.verts]); nc = len(orig)
P0 = np.array([v.co[:] for v in bm.verts])
N0 = np.array([me.data.vertices[int(i)].normal[:] for i in orig])
ec = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
A = csr_matrix((np.ones(2 * len(ec)), (np.r_[ec[:, 0], ec[:, 1]], np.r_[ec[:, 1], ec[:, 0]])), shape=(nc, nc))
Wn = diags(1 / np.maximum(A.sum(1).A1, 1)) @ A
esc = 1 / MW.to_scale()[0]                       # metros → unidades del objeto
f = np.clip(suav[orig] / max(suav.max(), 1), 0, 1)
bm.edges.ensure_lookup_table()
anillo = np.full(nc, 99)
fr0 = {v.index for e in bm.edges if e.is_boundary for v in e.verts}
for r in range(5):
    for i in fr0: anillo[i] = min(anillo[i], r)
    fr0 = {u for i in fr0 for u in A[i].indices if anillo[u] == 99}
f = (f * np.clip(anillo / 4.0, 0, 1))[:, None]
it = int(max(suav.max(), 1))
Pn = P0.copy(); Nn = N0.copy()
for _ in range(it):                               # Taubin: alisa sin encoger
    Pn = Pn + 0.5 * f * (Wn @ Pn - Pn); Pn = Pn - 0.53 * f * (Wn @ Pn - Pn)
    Nn = Nn + 0.5 * (Wn @ Nn - Nn)
Nn /= np.maximum(np.linalg.norm(Nn, axis=1), 1e-9)[:, None]
of = off[orig] * esc
Pc = Pn + Nn * of[:, None]
for _ in range(3):                                # nunca por dentro de la piel: al menos 2/3 de la holgura sobre su vértice
    d = ((Pc - P0) * N0).sum(1); falta = np.maximum(0, 0.66 * of + 0.0015 * esc - d)
    Pc += N0 * falta[:, None]
    Pc = Pc + 0.3 * (Wn @ Pc - Pc)
d = ((Pc - P0) * N0).sum(1); Pc += N0 * np.maximum(0, 0.85 * of + 0.001 * esc - d)[:, None]   # v248: casi toda la holgura (el pecho asomaba)
# v249 (DESPUÉS): short holgado con cinturilla y pliegues. Todo en la malla (luz y sombra reales, sin coste en el shader).
#  · cinturilla: banda de ~3,5 cm algo más gruesa con un escalón limpio abajo (se lee la costura de la pretina)
#  · pliegues verticales suaves que crecen hacia el dobladillo (siempre hacia fuera: la tela nunca entra en la piel)
if 'short' in RO and RO['short'].get('pliegues'):
    PL = RO['short']['pliegues']
    js = np.nonzero(cual[orig] == 1)[0]; oi = orig[js]
    extra = np.zeros(nc)
    dtop = cint[oi] - Y[oi]
    ancho, gro = PL.get('pretina', 0.036), PL.get('pretinaGrosor', 0.0035)
    banda = 1 - smt((dtop - ancho) / 0.005)
    surco = np.exp(-((dtop - ancho - 0.006) / 0.003) ** 2)
    extra[js] += gro * banda - 0.0012 * surco * (1 - banda)
    pierna = bases[oi] == 'UpLeg'
    tl = np.clip(tmus[oi] / RO['short']['dobladillo'], 0, 1)
    a_ = np.radians(amus[oi]); n_ = PL.get('n', 6)
    ola = 0.55 * (0.5 + 0.5 * np.sin(n_ * a_ + 0.6)) + 0.45 * (0.5 + 0.5 * np.sin(2 * n_ * a_ + 2.1 + 3 * tl))
    extra[js] += np.where(pierna, PL.get('amp', 0.005) * smt((tl - 0.2) / 0.7) * ola, 0)
    for _ in range(2): extra = extra + 0.5 * (Wn @ extra - extra)   # sin aristas duras
    Pc += Nn * (extra * esc)[:, None]
    print('ropa: pliegues', len(js), 'extra máx', extra.max())
# v250 (referencia de Alejandro): el frente del short cae recto de un muslo al otro; sin pliegue en V en la entrepierna
if 'short' in RO and RO['short'].get('relleno', 0) > 0:
    Mw = np.array(MW); Mi = np.linalg.inv(Mw)
    Wp = (np.c_[Pc, np.ones(nc)] @ Mw.T)[:, :3]; B = np.c_[Wp[:, 0], Wp[:, 2], -Wp[:, 1]]
    js = np.nonzero(cual[orig] == 1)[0]
    fr_ = np.array([B[j, 2] > zcen(B[j, 1]) for j in js]); jf = js[fr_]
    cen_ = jf[np.abs(B[jf, 0]) < 0.015]
    ycr = B[cen_, 1].min() if len(cen_) else hip - 0.1
    mov = np.zeros(nc)
    for y0 in np.arange(ycr, hip + 0.05, 0.006):
        sel = jf[np.abs(B[jf, 1] - y0) < 0.006]
        if len(sel) < 6: continue
        iz, de = sel[B[sel, 0] < 0], sel[B[sel, 0] > 0]
        if not len(iz) or not len(de): continue
        tgt = min(B[iz, 2].max(), B[de, 2].max()) - 0.006
        w = smt((y0 - ycr) / 0.04)
        for j in sel[np.abs(B[sel, 0]) < 0.11]:
            if B[j, 2] < tgt: mov[j] = max(mov[j], min(tgt - B[j, 2], RO['short']['relleno']) * w * smt((0.11 - abs(B[j, 0])) / 0.04))
    for _ in range(4): mov = np.maximum(mov, 0.5 * mov + 0.5 * (Wn @ mov))
    B[:, 2] += mov
    Wp = np.c_[B[:, 0], -B[:, 2], B[:, 1]]
    Pc = (np.c_[Wp, np.ones(nc)] @ Mi.T)[:, :3]
    print('ropa: relleno entrepierna', int((mov > 1e-4).sum()), 'máx', mov.max(), 'ycr', ycr)
# bordes limpios: la selección por vértices deja el borde en escalera; se alisa a lo largo del propio borde
bm.edges.ensure_lookup_table()
eb = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges if e.is_boundary])
if len(eb):
    Ab = csr_matrix((np.ones(2 * len(eb)), (np.r_[eb[:, 0], eb[:, 1]], np.r_[eb[:, 1], eb[:, 0]])), shape=(nc, nc))
    gb = Ab.sum(1).A1; bset = gb > 0; Bn = diags(1 / np.maximum(gb, 1)) @ Ab
    bajo_ = Y[orig] < hip - 0.02           # solo el bajo de las piernas (la cintura se alisa normal)
    for _ in range(int(RO.get('suaveBorde', 3))):   # v250: Taubin (alisar un borde cerrado sin encogerlo: el bajo no se cierra en globo)
        Pc[bset] = (Pc + 0.5 * (Bn @ Pc - Pc))[bset]
        if RO.get('bordeTaubin'): Pc[bset & bajo_] = (Pc - 0.53 * (Bn @ Pc - Pc))[bset & bajo_]
    for _ in range(6): Pc[~bset] = (Pc + 0.35 * (Wn @ Pc - Pc))[~bset]
print('ropa dbg: esc', esc, 'of', of.min(), of.max(), 'P0 rango', P0.min(0), P0.max(0), '|Pn-P0|', np.abs(Pn-P0).max(), '|Pc-P0|', np.linalg.norm(Pc-P0,axis=1).max(), 'it', it)
for v, p in zip(bm.verts, Pc): v.co = p
# pretina (cintura y bajo pecho): un poco más gruesa en los 2,5 cm junto al borde de arriba
bm.edges.ensure_lookup_table()
bnd = [e for e in bm.edges if e.is_boundary]
Pb = {v.index for e in bnd for v in e.verts}
# dobladillo: el borde se dobla hacia dentro (grosor de tela)
uv = bm.loops.layers.uv.active
uvv = {}
for fc in bm.faces:
    for lo in fc.loops: uvv.setdefault(lo.vert.index, lo[uv].uv.copy())
for e in bnd: e.smooth = False                  # v250: el doblez del bajo es una arista viva (sin redondeo en globo)
res = bmesh.ops.extrude_edge_only(bm, edges=bnd)
nuevos = [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]; snuevos = set(nuevos)
bm.verts.ensure_lookup_table()
pos = {int(o): j for j, o in enumerate(orig)}
for v in nuevos:
    j = pos.get(int(v[lay]))
    if j is None: continue
    v.co = v.co - Vector(Nn[j]) * (of[j] * 0.85 + 0.002 * esc)
for fc in bm.faces:
    for lo in fc.loops:
        if lo.vert in snuevos or lo[uv].uv.length == 0:
            jj = pos.get(int(lo.vert[lay]))
            if jj is not None and jj in uvv: lo[uv].uv = uvv[jj]
bm.normal_update()
bm.to_mesh(rmesh); bm.free()
rmesh.update()
# pesos: suavizados sobre la tela (se dobla sin pellizcos)
rd = ropa.data; nr = len(rd.vertices); ng = len(ropa.vertex_groups)
Wr = np.zeros((nr, ng))
for v in rd.vertices:
    for g in v.groups: Wr[v.index, g.group] = g.weight
er = np.array([e.vertices[:] for e in rd.edges])
Ar = csr_matrix((np.ones(2 * len(er)), (np.r_[er[:, 0], er[:, 1]], np.r_[er[:, 1], er[:, 0]])), shape=(nr, nr))
Wrn = diags(1 / np.maximum(Ar.sum(1).A1, 1)) @ Ar
for _ in range(int(RO.get('suavePesos', 12))): Wr = Wr + 0.5 * (Wrn @ Wr - Wr)
Wr[Wr < 0.01] = 0; Wr /= np.maximum(Wr.sum(1), 1e-9)[:, None]
for j in range(ng):
    vg = ropa.vertex_groups[j]; col = Wr[:, j]
    nz = np.nonzero(col > 0)[0]; z0 = np.nonzero(col == 0)[0]
    if len(z0): vg.remove([int(i) for i in z0])
    for i in nz: vg.add([int(i)], float(col[i]), 'REPLACE')
# material propio (mismas texturas: el brillo del músculo se lee a través)
if me.data.materials:
    mt = me.data.materials[0].copy(); mt.name = 'Tela'
    rd.materials.clear(); rd.materials.append(mt)
for nm in ('_ROPA',):
    if rd.attributes.get(nm): rd.attributes.remove(rd.attributes[nm])
# v249: en la tela, _SHORT = distancia (m) bajo el borde de la cintura (el shader dibuja la cinturilla y su costura)
if 'short' in RO and rd.attributes.get('orig') is not None:
    oo = np.zeros(nr, np.int32); rd.attributes['orig'].data.foreach_get('value', oo)
    dts = np.where(cual[oo] == 1, np.clip(cint[oo] - Y[oo], 0, 0.3), -1.0)
    # distancia sobre la tela desde el borde de arriba (línea limpia aunque el borde ondule)
    Pr = np.array([v.co[:] for v in rd.vertices]) / esc
    bset_r = set()
    import bmesh as _bm
    b2 = _bm.new(); b2.from_mesh(rd); b2.edges.ensure_lookup_table()
    for e in b2.edges:
        if e.is_boundary:
            for v in e.verts:
                if 0 <= dts[v.index] < 0.03: bset_r.add(v.index)
    b2.free()
    lr = np.linalg.norm(Pr[er[:, 0]] - Pr[er[:, 1]], axis=1)
    Gr = csr_matrix((np.r_[lr, lr], (np.r_[er[:, 0], er[:, 1]], np.r_[er[:, 1], er[:, 0]])), shape=(nr, nr))
    if bset_r:
        dg = dijkstra(Gr, indices=sorted(bset_r), limit=0.3, min_only=True)
        dts = np.where(dts >= 0, np.minimum(np.nan_to_num(dg, posinf=0.3), 0.3), -1.0)
    # top: banda elástica bajo el pecho (distancia sobre la tela desde el borde de abajo)
    if 'top' in RO:
        T_ = RO['top']; ybT = hip + T_['abajo']
        es_top = cual[oo] == 2
        b3 = _bm.new(); b3.from_mesh(rd); b3.edges.ensure_lookup_table()
        bt = sorted({v.index for e in b3.edges if e.is_boundary for v in e.verts if es_top[v.index] and Y[oo[v.index]] < ybT + 0.03})
        b3.free()
        if bt:
            dgt = dijkstra(Gr, indices=bt, limit=0.3, min_only=True)
            dts = np.where(es_top, np.minimum(np.nan_to_num(dgt, posinf=0.3), 0.3), dts)
            print('ropa: banda del top, vértices de borde', len(bt))
    at = rd.attributes.get('_SHORT') or rd.attributes.new('_SHORT', 'FLOAT', 'POINT')
    at.data.foreach_set('value', dts.astype(np.float32))
    print('ropa: cinturilla, vértices en la banda', int(((dts >= 0) & (dts < 0.04)).sum()))
print('ropa: tela', nr, 'vértices,', len(rd.polygons), 'caras')
