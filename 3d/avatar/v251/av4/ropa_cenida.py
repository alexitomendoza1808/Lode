# LODE v252 · prenda ceñida: copia de la piel cortada en el nivel 0 del campo (se ejecuta desde ropa.py)
# ---------- la malla de tela: copia del cuerpo cortada en el nivel 0 ----------
rmesh = bpy.data.meshes.new('Ropa'); ropa = bpy.data.objects.new('Ropa', rmesh)
for c in me.users_collection: c.objects.link(ropa)
ropa.parent = me.parent; ropa.matrix_parent_inverse = me.matrix_parent_inverse.copy(); ropa.matrix_world = me.matrix_world.copy()
for g in me.vertex_groups: ropa.vertex_groups.new(name=g.name)
for md in me.modifiers:
    if md.type == 'ARMATURE': mm = ropa.modifiers.new('Armature', 'ARMATURE'); mm.object = md.object
bm = bmesh.new(); bm.from_mesh(me.data)
for sk in list(bm.verts.layers.shape): bm.verts.layers.shape.remove(sk)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
print('ropa: aristas abiertas del cuerpo', sum(e.is_boundary for e in bm.edges), 'no manifold', sum(not e.is_manifold for e in bm.edges))
bm.normal_update()
pos_ = lambda: np.array([v.co[:] for v in bm.verts])
F = campo(aCuerpo(pos_()))[0]; bm.verts.ensure_lookup_table()
# 1) los vértices casi encima del corte se deslizan hasta él (sin triángulos astilla)
mejor = {}
for e in bm.edges:
    a, b = e.verts[0], e.verts[1]; fa, fb = F[a.index], F[b.index]
    if (fa > 0) == (fb > 0): continue
    t = fa / (fa - fb)
    for v, o, s_ in ((a, b, t), (b, a, 1 - t)):
        if s_ < 0.22 and s_ < mejor.get(v.index, (9,))[0]: mejor[v.index] = (s_, v.co.lerp(o.co, s_))
for i, (_, p) in mejor.items(): bm.verts[i].co = p; F[i] = 0.0
# 2) se parten las aristas que cruzan y se unen los puntos del corte dentro de cada triángulo
cero = set(mejor)
cr = [(e, F[e.verts[0].index], F[e.verts[1].index]) for e in bm.edges if F[e.verts[0].index] * F[e.verts[1].index] < 0]
nuevosV = [bmesh.utils.edge_split(e, e.verts[0], fa / (fa - fb))[1] for e, fa, fb in cr]
bm.verts.index_update(); bm.verts.ensure_lookup_table()
F = np.r_[F, np.zeros(len(nuevosV))]
bmesh.ops.connect_verts(bm, verts=[v for v in bm.verts if F[v.index] == 0])
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
# 3) fuera lo que queda por debajo del nivel 0 y las islas sueltas
fc_ = np.array([np.mean([F[v.index] for v in f.verts]) for f in bm.faces]); bm.faces.ensure_lookup_table()
cen_ = np.array([f.calc_center_median()[:] for f in bm.faces]); fuera = (fc_ < 0) | ((fc_ == 0) & (campo(aCuerpo(cen_))[0] < 0))
bmesh.ops.delete(bm, geom=[f for f, q in zip(bm.faces, fuera) if q], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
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
for i_ in islas: q_ = aCuerpo(np.array([v.co[:] for v in i_])); print('ropa: isla', len(i_), 'bordes', sum(e.is_boundary for v in i_ for e in v.link_edges) // 2, q_.min(0).round(3).tolist(), q_.max(0).round(3).tolist())
for isla in islas:
    if len(isla) < 200: bmesh.ops.delete(bm, geom=isla, context='VERTS')
bm.verts.index_update(); bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
nc = len(bm.verts)
P0 = pos_(); N0 = np.array([v.normal[:] for v in bm.verts]); B0 = aCuerpo(P0)
Fr, cual = campo(B0); Fr = np.maximum(Fr, 0)
ec = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
def media(ar, n): A_ = csr_matrix((np.ones(2 * len(ar)), (np.r_[ar[:, 0], ar[:, 1]], np.r_[ar[:, 1], ar[:, 0]])), shape=(n, n)); return diags(1 / np.maximum(A_.sum(1).A1, 1)) @ A_
Wn = media(ec, nc)
borde = np.zeros(nc, bool)
for e in bm.edges:
    if e.is_boundary: borde[e.verts[0].index] = borde[e.verts[1].index] = True

# ---------- forma: alisada (sin surcos de músculo), separada de la piel y sin entrar nunca en ella ----------
off = np.zeros(nc); suav = np.zeros(nc)
if 'short' in RO:
    S_ = RO['short']; tm_, am_ = muslo(B0); o0, o1 = S_['holgura']; s1 = cual == 1
    off = np.where(s1, o0 + (o1 - o0) * smt(np.clip(tm_ / S_['dobladillo'], 0, 1)) ** 1.5, off); suav = np.where(s1, S_.get('suave', 8), suav)
if 'top' in RO: off = np.where(cual == 2, RO['top']['holgura'], off); suav = np.where(cual == 2, RO['top'].get('suave', 14), suav)
off = off * (RO.get('bordePegado', 0.55) + (1 - RO.get('bordePegado', 0.55)) * smt(Fr / 0.012))     # el borde se ciñe a la piel
it = int(max(suav.max(), 1)); f = (suav / it * smt(Fr / 0.02))[:, None]
Pn = P0.copy(); Nn = N0.copy()
for _ in range(it):                                 # Taubin: alisa sin encoger
    Pn = Pn + 0.5 * f * (Wn @ Pn - Pn); Pn = Pn - 0.53 * f * (Wn @ Pn - Pn)
for _ in range(max(it, 8)): Nn = Nn + 0.5 * (Wn @ Nn - Nn)
Nn /= np.maximum(np.linalg.norm(Nn, axis=1), 1e-9)[:, None]
of = off * esc; Pc = Pn + Nn * of[:, None]
bvh = BVHTree.FromPolygons([v.co[:] for v in me.data.vertices], [tuple(p.vertices) for p in me.data.polygons])
def separar(P, dmin, solo=None):
    """empuja hacia fuera los puntos a menos de dmin (unidades del objeto) de SU piel (entre los muslos la más cercana puede ser la del otro)"""
    P = P.copy()
    for i in (range(len(P)) if solo is None else solo):
        p, n, _, dd = bvh.find_nearest(Vector(P[i]))
        if p is None or n.dot(Vector(N0[i])) < 0.2: p, n = Vector(P0[i]), Vector(N0[i])
        s = (Vector(P[i]) - p).dot(n)
        if s < dmin[i]: P[i] += np.array(n[:]) * (dmin[i] - s)
    return P
interior = ~borde
# membrana: la tela se tensa como una lámina (promedio de vecinos) y la piel la empuja; salva ingles, canal del pecho y glúteos
nm_ = np.zeros(nc)
for k, nm in ((1, 'short'), (2, 'top')):
    if nm in RO: nm_[cual == k] = RO[nm].get('membrana', 6)
for r_ in range(int(nm_.max())):
    m_ = (interior & (r_ < nm_))[:, None] * 0.5 * smt(Fr / 0.015)[:, None]
    Pc = Pc + m_ * (Wn @ Pc - Pc)
    if r_ % 3 == 2: Pc = separar(Pc, 0.8 * of, np.nonzero(m_[:, 0])[0])
for _ in range(2):
    Pc = separar(Pc, 0.8 * of); Pc[interior] = (Pc + 0.3 * (Wn @ Pc - Pc))[interior]
Pc = separar(Pc, 0.85 * of)
def _bucles():
    ad = {}
    for e in bm.edges:
        if e.is_boundary:
            a, b = e.verts[0].index, e.verts[1].index; ad.setdefault(a, []).append(b); ad.setdefault(b, []).append(a)
    v_ = set(); r = []
    for s0 in ad:
        if s0 in v_: continue
        p_ = [s0]; c_ = []; v_.add(s0)
        while p_:
            a = p_.pop(); c_.append(a)
            for b in ad[a]:
                if b not in v_: v_.add(b); p_.append(b)
        r.append((len(c_), B0[c_].mean(0).round(3).tolist(), (B0[c_].max(0) - B0[c_].min(0)).round(3).tolist()))
    return sorted(r, reverse=True)
for b_ in _bucles(): print('ropa: borde cerrado', b_)
_fb = np.array([Fr[e.verts[0].index] for e in bm.edges if e.is_boundary]); print('ropa: borde fuera del corte', int((_fb > 1e-3).sum()), 'de', len(_fb), B0[[e.verts[0].index for e in bm.edges if e.is_boundary and Fr[e.verts[0].index] > 1e-3]][:6].round(3).tolist())
print('ropa: holgura mm', np.percentile(np.linalg.norm(Pc - P0, axis=1) / esc * 1000, [5, 50, 95]).round(1))
for v, p in zip(bm.verts, Pc): v.co = p
bmesh.ops.beautify_fill(bm, faces=bm.faces[:], edges=[e for e in bm.edges if not e.is_boundary], method='ANGLE')   # sin triángulos astilla
# pliegues: triángulos doblados sobre sí mismos (se veían como rayitas claras) → se relajan en su sitio
for _r in range(12):
    bm.normal_update(); _m = np.zeros(nc)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.9:
            for f_ in e.link_faces:
                for v in f_.verts: _m[v.index] = 1
    if _r == 0: print('ropa: pliegues', int(_m.sum()), B0[_m > 0][:8].round(3).tolist())
    if not _m.any(): break
    _m = np.maximum(_m, 0.6 * (Wn @ _m > 0)); _m[borde] = 0; Pc = np.array([v.co[:] for v in bm.verts])
    for _ in range(6): Pc = Pc + 0.5 * _m[:, None] * (Wn @ Pc - Pc)
    for v, p in zip(bm.verts, Pc): v.co = p
print('ropa: pliegues al final', int((_m > 0).sum()))
# dobladillo: el borde se dobla hacia dentro (grosor de tela)
uv = bm.loops.layers.uv.active; lay = bm.verts.layers.int.new('orig')
for v in bm.verts: v[lay] = v.index
uvv = {}
for fc in bm.faces:
    for lo in fc.loops: uvv.setdefault(lo.vert.index, lo[uv].uv.copy())
bnd = [e for e in bm.edges if e.is_boundary]
for e in bnd: e.smooth = False
res = bmesh.ops.extrude_edge_only(bm, edges=bnd)
snuevos = {g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)}
gros = RO.get('grosor', 0.002) * esc
for v in snuevos:
    j = v[lay]; v.co = v.co - Vector(Nn[j]) * (of[j] * 0.85 + gros)
for fc in bm.faces:
    for lo in fc.loops:
        if lo.vert in snuevos: lo[uv].uv = uvv[lo.vert[lay]]
bm.normal_update(); bm.to_mesh(rmesh)
orig = np.array([v[lay] for v in bm.verts]); bm.free(); rmesh.update()

# ---------- pesos: suavizados por dentro (se dobla sin pellizcos) y los de la piel en el borde (nunca se despega) ----------
rd = ropa.data
if rd.attributes.get('custom_normal'): rd.attributes.remove(rd.attributes['custom_normal'])   # la tela lleva sus normales, no las de la piel
rd.shade_smooth(); nr = len(rd.vertices); ng = len(ropa.vertex_groups)
W0 = np.zeros((nr, ng))
for v in rd.vertices:
    for g in v.groups: W0[v.index, g.group] = g.weight
er = np.array([e.vertices[:] for e in rd.edges]); Wrn = media(er, nr); Wr = W0.copy()
for _ in range(int(RO.get('suavePesos', 12))): Wr = Wr + 0.5 * (Wrn @ Wr - Wr)
# el borde: pesos alisados a lo largo de la línea (cada vértice solo con sus vecinos de borde), para que al agacharse no haga sierra
_bo = Fr[orig] < 1e-4; _eb = er[_bo[er[:, 0]] & _bo[er[:, 1]]]; Wb0 = W0.copy()
if len(_eb):
    _Mb = media(_eb, nr); _tb = (np.bincount(_eb.ravel(), minlength=nr) > 0)
    for _ in range(40): Wb0[_tb] += 0.5 * ((_Mb @ Wb0)[_tb] - Wb0[_tb])
    _li = ~_bo; Wx = Wb0.copy()                      # y hacia dentro se funde en unas filas
    for _ in range(6): Wx[_li] += 0.5 * ((Wrn @ Wx)[_li] - Wx[_li])
    Wb0 = Wx
wb = smt(Fr[orig] / RO.get('pesosBorde', 0.03))[:, None]; Wr = Wr * wb + Wb0 * (1 - wb)
Wr[Wr < 0.01] = 0; Wr /= np.maximum(Wr.sum(1), 1e-9)[:, None]
for j in range(ng):
    vg = ropa.vertex_groups[j]; col = Wr[:, j]
    nz = np.nonzero(col > 0)[0]; z0 = np.nonzero(col == 0)[0]
    if len(z0): vg.remove([int(i) for i in z0])
    for i in nz: vg.add([int(i)], float(col[i]), 'REPLACE')
if me.data.materials:                               # material propio (mismas texturas que la piel)
    mt = me.data.materials[0].copy(); mt.name = 'Tela'; rd.materials.clear(); rd.materials.append(mt)
if rd.attributes.get('_ROPA'): rd.attributes.remove(rd.attributes['_ROPA'])
# en la tela, _SHORT = distancia (m) al borde con cinturilla: la cintura del short y la banda de abajo del top
dts = np.zeros(nc); Bc = aCuerpo(Pc)                  # medida en la tela ya colocada: costuras rectas
if 'short' in RO: dts = np.where(cual == 1, np.clip(cS(Bc), 0, 0.3), dts)
if 'top' in RO: dts = np.where(cual == 2, np.clip(aT(Bc), 0, 0.3), dts)
at = rd.attributes.get('_SHORT') or rd.attributes.new('_SHORT', 'FLOAT', 'POINT'); at.data.foreach_set('value', dts[orig].astype(np.float32))
hem = np.full(nc, 0.3)
if 'short' in RO: hem = np.where(cual == 1, np.clip(bS(Bc), 0, 0.3), hem)            # _FIBRA de la tela = distancia (m) al bajo: pespunte
at = rd.attributes.get('_FIBRA') or rd.attributes.new('_FIBRA', 'FLOAT', 'POINT'); at.data.foreach_set('value', hem[orig].astype(np.float32))
print('ropa: tela', nr, 'vértices,', len(rd.polygons), 'caras')
