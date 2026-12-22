# LODE v252 · relieve anatómico en el mapa normal (espalda, gemelos, rodillas…), a partir de relieve.json.
#  Cada músculo es un polígono [x, z] en metros sobre el cuerpo en reposo (lado derecho e izquierdo iguales) visto desde atrás o
#  desde delante. Su altura sube desde el borde como un vientre muscular: h = alto · (1 − e^(−d / redondeo)); los surcos salen solos
#  entre músculos vecinos. La pendiente de esa altura se suma al mapa normal (no cambia la malla, ni el peso del archivo, ni los ids).
#  Se ejecuta al final de liso.py, con fuente.blend abierto.
import bpy, json, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
def relieve(ob, img, ruta, evitar=None):
    R = json.load(open(ruta)); me = ob.data; me.calc_loop_triangles(); MW = np.array(ob.matrix_world)
    P = np.array([v.co[:] for v in me.vertices]) @ MW[:3, :3].T + MW[:3, 3]
    sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    if 'ancho' in R:                                                             # silueta del tronco: factor de anchura por altura
        k = np.interp(P[:, 2], R['ancho']['z'], R['ancho']['k'], left=1, right=1); k = np.where(np.abs(P[:, 0]) < R['ancho'].get('x', 0.21), k, 1); P[:, 0] *= k
        MI_ = np.linalg.inv(MW); me.vertices.foreach_set('co', (P @ MI_[:3, :3].T + MI_[:3, 3]).ravel().astype(np.float32)); me.update()
    if 'muslo' in R:                                                             # muslos más llenos: metros hacia fuera del eje del muslo, por altura
        G_ = R['muslo']; ax_ = np.abs(P[:, 0]); base = (ax_ < 0.27) & (ax_ > 0.004); zc, cc = [], []
        for z0 in np.arange(0.52, 0.80, 0.02):
            q = P[base & (np.abs(P[:, 2] - z0) < 0.01)]; zc.append(z0); cc.append([(np.abs(q[:, 0]).min() + np.abs(q[:, 0]).max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2])
        cx_, cy_ = (np.polyfit(zc, [c[i] for c in cc], 1) for i in (0, 1)); am = np.interp(P[:, 2], G_['z'], G_['k'], left=0, right=0) * base
        dx, dy = ax_ - np.polyval(cx_, P[:, 2]), P[:, 1] - np.polyval(cy_, P[:, 2]); r_ = np.hypot(dx, dy) + 1e-6
        w_ = 0.15 + 0.85 * sm((np.maximum(dx, -dy) / r_ + 0.5) / 1.1)                # sobre todo por fuera y por delante; casi nada entre las piernas
        P[:, 0] += np.sign(P[:, 0]) * am * w_ * dx / r_; P[:, 1] += am * w_ * dy / r_
        MI_ = np.linalg.inv(MW); me.vertices.foreach_set('co', (P @ MI_[:3, :3].T + MI_[:3, 3]).ravel().astype(np.float32)); me.update()
    AL = R.get('alisar', [])                                                     # zonas de la malla que se alisan antes (escalones del modelo)
    def peso_al(q, ny):
        k = np.zeros(len(q))
        for a in AL:
            sg = 1 if a['vista'] == 'atras' else -1
            k = np.maximum(k, sm((ny * sg - 0.05) / 0.3) * sm((q[:, 2] - a['z'][0]) / a.get('borde', 0.03)) * sm((a['z'][1] - q[:, 2]) / a.get('borde', 0.03)) * sm((a['x'] - np.abs(q[:, 0])) / 0.03))
        return k
    if AL:
        from scipy.sparse import csr_matrix, diags
        n_ = len(P); e = np.array([x.vertices[:] for x in me.edges]); A = csr_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n_, n_)); A = diags(1 / np.maximum(A.sum(1).A1, 1)) @ A
        VN = np.array([v.vector[:] for v in me.vertex_normals]); k = peso_al(P, VN[:, 1])[:, None]; Q = P.copy()
        for _ in range(int(AL[0].get('it', 60))): Q[:, 1] += 0.6 * k[:, 0] * (A @ Q[:, 1] - Q[:, 1])   # solo la profundidad: la textura no se desliza
        MI_ = np.linalg.inv(MW); q = Q @ MI_[:3, :3].T + MI_[:3, 3]; me.vertices.foreach_set('co', q.ravel().astype(np.float32)); 
        cn = np.array([c.vector[:] for c in me.corner_normals]); cv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', cv); me.update()
        vn = np.array([v.vector[:] for v in me.vertex_normals]); kk = np.clip(k[cv] * 3, 0, 1); cn = cn * (1 - kk) + vn[cv] * kk; cn /= np.linalg.norm(cn, axis=1)[:, None] + 1e-9
        me.normals_split_custom_set([tuple(c) for c in cn]); me.update(); me.calc_loop_triangles(); print('liso: escalón alisado, máx (mm)', float(np.linalg.norm(Q - P, axis=1).max() * 1000)); P = Q
    T = np.array([t.vertices[:] for t in me.loop_triangles]); L = np.array([t.loops[:] for t in me.loop_triangles])
    CN = np.array([n.vector[:] for n in me.corner_normals]); UV = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', UV); UV = UV.reshape(-1, 2)
    w, h = img.size; px = np.zeros(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    if R.get('motas'):                                                           # motas del horneado: lo que se separa mucho de su entorno
        from scipy.ndimage import median_filter, binary_dilation
        md = np.stack([median_filter(px[..., i], size=31) for i in range(3)], -1); mt = binary_dilation(np.abs(px[..., :3] - md).max(-1) > R['motas'], iterations=3)
        kk = gaussian_filter(mt.astype(np.float32), 1.5)[..., None]; px[..., :3] = px[..., :3] * (1 - kk) + md * kk; print('liso: motas del mapa', int(mt.sum()))
    dn = np.zeros((h, w, 2), np.float32); plano = np.zeros((h, w), np.float32); hecho = np.zeros((h, w), bool)
    paso = 0.001; X0, X1, Z0, Z1 = 0.0, 0.40, 0.0, 1.62; nx, nz = int((X1 - X0) / paso), int((Z1 - Z0) / paso); K = 2
    for vista, signo in (('atras', 1.0), ('delante', -1.0)):                      # delante = −Y
        if vista not in R: continue
        G = R[vista]; H = np.zeros((nx, nz)); cubre = np.zeros((nx, nz), bool)
        for m in G['musculos']:
            im = Image.new('L', (nx, nz), 0); ImageDraw.Draw(im).polygon([((x - X0) / paso, (z - Z0) / paso) for x, z in m['p']], fill=1)
            M = np.asarray(im).T.astype(bool); M = gaussian_filter(np.pad(M.astype(float), ((8, 0), (0, 0)), mode='reflect'), m.get('curva', 3))[8:] > 0.5
            d = distance_transform_edt(np.pad(M, ((1, 1), (1, 1)), mode='edge') if m.get('centro') else M) * paso
            if m.get('centro'): d = d[1:-1, 1:-1]
            H += m['alto'] * (1 - np.exp(-d / m.get('redondeo', 0.009))) * M
        for s in G.get('surcos', []):                                            # línea [x, z] …, con profundidad y ancho
            q = np.array(s['p'], float); gx, gz = np.meshgrid(np.arange(nx) * paso, np.arange(nz) * paso, indexing='ij'); D = np.full((nx, nz), 9.0); F = np.zeros((nx, nz))
            for a, b in zip(q[:-1], q[1:]):
                v = b - a; t = np.clip(((gx - a[0]) * v[0] + (gz - a[1]) * v[1]) / max(v @ v, 1e-12), 0, 1); D = np.minimum(D, np.hypot(gx - a[0] - t * v[0], gz - a[1] - t * v[1]))
            H -= s['hondo'] * np.exp(-(D / s['ancho']) ** 2)
        Hm = gaussian_filter(np.concatenate([H[::-1], H], 0), G.get('suave', 0.0025) / paso)   # espejo en x = 0
        gX, gZ = np.gradient(Hm, paso); fu = G.get('fuerza', 1.0); (zA, zB) = G.get('z', [0, 9])
        nT = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); nT /= np.linalg.norm(nT, axis=1)[:, None] + 1e-12
        cz = P[T][:, :, 2]; cxx = np.abs(P[T][:, :, 0]).max(1)
        cand = np.nonzero((nT[:, 1] * signo > 0.05) & (cz.max(1) > zA) & (cz.min(1) < zB) & (cxx < X1 - 0.01))[0]
        for t in cand:
            l = L[t]; u = UV[l] * [w, h] - 0.5; p = P[T[t]]
            d1, d2 = UV[l[1]] - UV[l[0]], UV[l[2]] - UV[l[0]]; de = d1[0] * d2[1] - d2[0] * d1[1]
            if abs(de) < 1e-12: continue
            e1, e2 = p[1] - p[0], p[2] - p[0]; Ta = (e1 * d2[1] - e2 * d1[1]) / de; Bi = (e2 * d1[0] - e1 * d2[0]) / de
            Ta /= np.linalg.norm(Ta) + 1e-12; Bi /= np.linalg.norm(Bi) + 1e-12
            x0, x1 = int(np.floor(u[:, 0].min())) - 2, int(np.ceil(u[:, 0].max())) + 2; y0, y1 = int(np.floor(u[:, 1].min())) - 2, int(np.ceil(u[:, 1].max())) + 2
            if x1 - x0 > 200 or y1 - y0 > 200: continue
            gx, gy = np.meshgrid(np.arange(max(x0, 0), min(x1, w - 1) + 1), np.arange(max(y0, 0), min(y1, h - 1) + 1))
            dd = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
            A = ((u[1, 1] - u[2, 1]) * (gx - u[2, 0]) + (u[2, 0] - u[1, 0]) * (gy - u[2, 1])) / dd; B = ((u[2, 1] - u[0, 1]) * (gx - u[2, 0]) + (u[0, 0] - u[2, 0]) * (gy - u[2, 1])) / dd; C = 1 - A - B
            tol = 2.0 / max(np.sqrt(abs(dd)), 1.0); din = (A >= 0) & (B >= 0) & (C >= 0); m = (A > -tol) & (B > -tol) & (C > -tol) & (din | ~hecho[gy, gx])
            if not m.any(): continue
            A, B, C = A[m], B[m], C[m]; q = A[:, None] * p[0] + B[:, None] * p[1] + C[:, None] * p[2]; n = A[:, None] * CN[l[0]] + B[:, None] * CN[l[1]] + C[:, None] * CN[l[2]]
            n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
            ix = np.clip(((q[:, 0] + nx * paso) / paso).astype(int), 0, 2 * nx - 1); iz = np.clip((q[:, 2] / paso).astype(int), 0, nz - 1)
            f = fu * sm((n[:, 1] * signo - 0.1) / 0.45) * sm((q[:, 2] - zA) / 0.03) * sm((zB - q[:, 2]) / 0.03)
            g = np.stack([gX[ix, iz], np.zeros(len(q)), gZ[ix, iz]], 1) * f[:, None]
            yy, xx = gy[m], gx[m]; dn[yy, xx, 0] = -(g @ Ta); dn[yy, xx, 1] = -(g @ Bi); hecho[yy, xx] |= din[m]
            if AL: plano[yy, xx] = peso_al(q, n[:, 1])
    ts = px[..., :3] * 2 - 1; ts[..., :2] *= 1 - 0.85 * plano[..., None]; ts[..., :2] += dn * np.maximum(ts[..., 2:3], 0.2); ts /= np.linalg.norm(ts, axis=-1, keepdims=True) + 1e-9
    k = (np.abs(dn).sum(-1) > 1e-5) | (plano > 0.01)
    if evitar is not None: yy, xx = np.mgrid[0:h, 0:w]; k &= np.hypot(xx - evitar[0] * w, yy - evitar[1] * h) > 7
    px[k, :3] = (ts[k] + 1) / 2; img.pixels.foreach_set(px.ravel()); img.update(); img.pack()
    print('liso: relieve, píxeles', int(k.sum()), 'pendiente máx', float(np.abs(dn).max()))
