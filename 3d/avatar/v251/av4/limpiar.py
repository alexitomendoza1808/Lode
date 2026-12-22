# LODE v252 · limpieza de la malla del cuerpo (se ejecuta con exec en preparar2.py, antes de medir nada).
# 1) triángulos doblados sobre sí mismos (pliegues de la escultura en axilas, columna, bajo pecho): se relajan en su sitio
# 2) pesos que no se parecen a los de sus vecinos: se promedian (tiraban de la piel en la axila al levantar el brazo)
import bmesh as _b
from scipy.sparse import csr_matrix as _csr, diags as _dg
def limpiar(me, ang=1.35, zonas=None):
    bm = _b.new(); bm.from_mesh(me.data); bm.normal_update(); bm.verts.ensure_lookup_table(); n = len(bm.verts)
    es = lambda p: abs(p.x) < 0.36 and 0.72 < p.z < 1.52        # tronco, hombros y cadera (manos, pies y cara no se tocan)
    ed = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
    A = _csr((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(n, n)); W_ = _dg(1 / np.maximum(A.sum(1).A1, 1)) @ A
    tot = 0; toc = np.zeros(n)
    for vuelta in range(8):
        bm.normal_update(); m = np.zeros(n)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > ang and es(e.verts[0].co):
                for f in e.link_faces:
                    for v in f.verts: m[v.index] = 1
        if not m.any(): break
        if vuelta == 0: tot = int(m.sum())
        for _ in range(3): m = np.maximum(m, 0.75 * (W_ @ m > 0.05) * np.minimum(W_ @ m * 3, 1))
        toc = np.maximum(toc, m)
        P = np.array([v.co[:] for v in bm.verts])
        for _ in range(12): P = P + 0.5 * m[:, None] * (W_ @ P - P)
        for v in bm.verts:
            if m[v.index] > 0: v.co = P[v.index]
    bm.normal_update(); q = sum(1 for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > ang and es(e.verts[0].co))
    cn = me.data.attributes.get('custom_normal')
    for v, w in zip(bm.verts, me.data.vertices): w.co = v.co
    print('limpiar: vértices en pliegues', tot, 'quedan aristas dobladas', q)
    # donde se abrió un pliegue, ni las normales guardadas ni el relieve del mapa valen ya: eran los de la piel doblada (con el
    # brazo arriba salía una banda azul rota en la axila). Normales nuevas y mapa plano, con transición.
    mc = me.data; mc.update()
    for _ in range(2): toc = np.maximum(toc, 0.8 * (W_ @ toc))
    toc[toc < 0.05] = 0; ax = np.array([abs(v.co.x) > 0.12 and v.co.z > 1.2 for v in mc.vertices]); toc = toc * ax      # solo axilas y hombros
    if toc.any():
        LV = np.zeros(len(mc.loops), int); mc.loops.foreach_get('vertex_index', LV)
        CN = np.array([c.vector[:] for c in mc.corner_normals]); mc.calc_loop_triangles(); T = np.array([t.vertices[:] for t in mc.loop_triangles]); TL = np.array([t.loops[:] for t in mc.loop_triangles])
        Pn = np.array([v.co[:] for v in mc.vertices]); fn = np.cross(Pn[T[:, 1]] - Pn[T[:, 0]], Pn[T[:, 2]] - Pn[T[:, 0]]); vn = np.zeros((n, 3))
        for k in range(3): np.add.at(vn, T[:, k], fn)
        for _ in range(3): vn = 0.5 * vn + 0.5 * (W_ @ vn)
        vn /= np.linalg.norm(vn, axis=1)[:, None] + 1e-12; w = np.clip(toc[LV] * 1.6, 0, 1)[:, None]; CN = CN * (1 - w) + vn[LV] * w; CN /= np.linalg.norm(CN, axis=1)[:, None] + 1e-12
        mc.normals_split_custom_set([tuple(c) for c in CN])
        ims = [nd.image for mt in mc.materials if mt for nd in mt.node_tree.nodes if nd.type == 'TEX_IMAGE' and nd.image and any(l.links and l.links[0].to_node.type == 'NORMAL_MAP' for l in nd.outputs)]
        if ims:
            im = ims[0]; w_, h_ = im.size; px = np.zeros(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4)
            UV = np.zeros(len(mc.loops) * 2); mc.uv_layers.active.data.foreach_get('uv', UV); UV = UV.reshape(-1, 2) * [w_, h_] - 0.5; nt = 0
            for t in np.nonzero(toc[T].max(1) > 0.05)[0]:
                u = UV[TL[t]]; x0, y0 = np.floor(u.min(0)).astype(int) - 2; x1, y1 = np.ceil(u.max(0)).astype(int) + 2; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, w_ - 1), min(y1, h_ - 1)
                de = (u[1, 0] - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (u[1, 1] - u[0, 1])
                if abs(de) < 1e-9 or x1 - x0 > 300 or y1 - y0 > 300: continue
                gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
                b1 = ((gx - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (gy - u[0, 1])) / de; b2 = ((u[1, 0] - u[0, 0]) * (gy - u[0, 1]) - (gx - u[0, 0]) * (u[1, 1] - u[0, 1])) / de
                tol = 1.5 / np.sqrt(abs(de)); ok = (b1 > -tol) & (b2 > -tol) & (b1 + b2 < 1 + tol); a_ = toc[T[t]]
                k = np.clip((a_[0] * (1 - b1 - b2) + a_[1] * b1 + a_[2] * b2) * 1.6, 0, 1)[ok][:, None]; X, Y = gx[ok], gy[ok]
                px[Y, X, :3] = px[Y, X, :3] * (1 - k) + np.array([.5, .5, 1.]) * k; nt += 1
            im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); print('limpiar: relieve plano en', nt, 'triángulos de axila')
    # pesos
    ng = len(me.vertex_groups); W = np.zeros((n, ng))
    for v in me.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    zona = np.array([es(v.co) for v in bm.verts]); camb = np.zeros(n, bool)
    for _ in range(30):
        M = W_ @ W; d = np.abs(W - M).sum(1); mal = zona & (d > 0.3)
        if not mal.any(): break
        W[mal] = 0.5 * W[mal] + 0.5 * M[mal]; camb |= mal
    for i in np.nonzero(camb)[0]:
        for j in range(ng):
            if W[i, j] > 1e-3: me.vertex_groups[j].add([int(i)], float(W[i, j]), 'REPLACE')
            else: me.vertex_groups[j].remove([int(i)])
    print('limpiar: pesos suavizados', int(camb.sum())); bm.free(); me.data.update()
