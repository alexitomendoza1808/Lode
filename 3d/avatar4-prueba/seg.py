# Marca los 21 músculos en la escultura (pose T): 1) zonas aproximadas con las reglas de LODE (musculos.config.json),
# 2) se encogen a su núcleo, 3) crecen otra vez por la superficie con un costo alto al cruzar surcos: los bordes caen
# en los surcos reales de la escultura.
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
L = '/home/user/lode/3d/avatar/'
CFG = json.load(open(L + 'avatar.config.json')); MUS = json.load(open(L + 'musculos.config.json'))
P = CFG.get('prefijoHuesos', 'mixamorig:'); HN = CFG['huesos']
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rig.blend'))
arm = bpy.data.objects['Armature']; me = bpy.data.objects['Alto']
AW = arm.matrix_world
def cab(n, lado=''):
    b = arm.data.bones.get(P + HN.get(lado + n, lado + n))
    return AW @ b.head_local
# coordenadas del cuerpo: x lateral, y arriba, z adelante (el avatar de Blender mira a -Y)
def cuerpo(v): return np.array([v.x, v.z, -v.y])
L = {k: cuerpo(cab(k)) for k in ['Hips', 'Neck', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot']}
hip, cue, anchoH = L['Hips'][1], L['Neck'][1], abs(L['LeftArm'][0])
MW = me.matrix_world
co = np.array([cuerpo(MW @ v.co) for v in me.data.vertices])
gn = [g.name.replace(P, '') for g in me.vertex_groups]
dom = []
for v in me.data.vertices:
    gs = [g for g in v.groups if g.weight > 0]
    dom.append(gn[max(gs, key=lambda g: g.weight).group] if gs else '')
def sinlado(n): return n.replace('Left', '').replace('Right', '')
TORSO = {'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck'}
# línea media delante/detrás del torso según la altura
tor = [i for i, d in enumerate(dom) if d in TORSO or sinlado(d) == 'Shoulder']
zb = np.linspace(hip - 0.3, cue + 0.1, 40); cen = []
for a, b in zip(zb, zb[1:]):
    s = [co[i, 2] for i in tor if a <= co[i, 1] < b and abs(co[i, 0]) < 0.35 * anchoH]
    cen.append(float(np.median(s)) if s else 0.0)
def zcen(y): return float(np.interp(y, (zb[:-1] + zb[1:]) / 2, cen))
def angulo(p, a, b, ref0, ref90):
    ax = (b - a) / np.linalg.norm(b - a); q = p - a
    t = float(q.dot(ax) / np.linalg.norm(b - a)); q = q - ax * q.dot(ax)
    r0 = ref0 - ax * ref0.dot(ax); r0 /= np.linalg.norm(r0); r9 = ref90 - ax * ref90.dot(ax) - r0 * ref90.dot(r0); r9 /= np.linalg.norm(r9)
    return t, math.degrees(math.atan2(q.dot(r9), q.dot(r0)))
def dentro(v, r):
    return r is None or (r[0] <= v <= r[1])
def dentro_ang(g, r):
    if r is None: return True
    lo, hi = r; g = (g - lo) % 360 + lo
    return lo <= g <= hi
ADEL, ARR = np.array([0, 0, 1.0]), np.array([0, 1.0, 0])
IDS = MUS['ids']; I = {k: i for i, k in enumerate(IDS)}
mus = np.zeros(len(co)); fib = np.zeros(len(co)); sho = np.full(len(co), -1.0)
espejo = lambda p: np.array([abs(p[0]), p[1], p[2]])
for i, (p, d) in enumerate(zip(co, dom)):
    s = 1.0 if p[0] >= 0 else -1.0; pe = espejo(p); base = sinlado(d)
    a = abs(p[0]) / anchoH; h = (p[1] - hip) / (cue - hip)
    zona = None; t = ang = 0
    if base == 'Arm' or (base == 'Shoulder' and a > 0.78):
        zona = 'brazo'; t, ang = angulo(pe, L['LeftArm'], L['LeftForeArm'], ADEL, ARR)
    elif base == 'ForeArm':
        zona = 'antebrazo'; t, ang = angulo(pe, L['LeftForeArm'], L['LeftHand'], ADEL, ARR)
    elif base == 'UpLeg':
        zona = 'muslo'; t, ang = angulo(pe, L['LeftUpLeg'], L['LeftLeg'], ADEL, np.array([1.0, 0, 0]))
    elif base == 'Leg':
        zona = 'pierna'; t, ang = angulo(pe, L['LeftLeg'], L['LeftFoot'], ADEL, np.array([1.0, 0, 0]))
    elif d in TORSO or base == 'Shoulder':
        zona = 'torso'
    cara = 'frente' if p[2] > zcen(p[1]) else 'espalda'
    for r in MUS['reglas'] if zona else []:
        if r['zona'] != zona: continue
        if zona == 'torso':
            if r.get('cara') and r['cara'] != cara: continue
            if not (dentro(h, r.get('h')) and dentro(a, r.get('a'))): continue
            e = r.get('elipse')  # [a centro, h centro, radio a, radio h]
            if e and ((a - e[0]) / e[2]) ** 2 + ((h - e[1]) / e[3]) ** 2 > 1: continue
        else:
            if not (dentro(t, r.get('t')) and dentro_ang(ang, r.get('ang'))): continue
        mus[i] = I[r['m']]
        f = np.array(r.get('fibra', [0, 1, 0]), dtype=float); f[0] *= s; f /= np.linalg.norm(f)
        perp = np.cross(f, ADEL)
        if np.linalg.norm(perp) < 1e-3: perp = np.cross(f, np.array([1.0, 0, 0]))
        fib[i] = float(p.dot(perp / np.linalg.norm(perp)))
        break
    if d in TORSO or base == 'UpLeg':
        sho[i] = min(p[1] - (hip + CFG['short']['abajo']), (hip + CFG['short']['arriba']) - p[1])

IDS0 = IDS
# ---------- tronco: contornos dibujados sobre ESTA escultura (|x|, z) en metros, cara frontal o dorsal
from matplotlib.path import Path
POL = [  # (id, cara, polígono); el primero que encaja gana
 ('trap_sup', 'F', [(0.065,1.53),(0.13,1.505),(0.20,1.475),(0.20,1.455),(0.12,1.47),(0.075,1.49)]),
 ('pecho', 'F', [(0.0,1.485),(0.09,1.49),(0.15,1.47),(0.20,1.44),(0.215,1.40),(0.20,1.36),(0.165,1.325),(0.12,1.30),(0.07,1.293),(0.03,1.303),(0.0,1.31)]),
 ('abs', 'F', [(0.0,1.305),(0.068,1.295),(0.068,0.93),(0.0,0.93)]),
 ('dorsal', 'F', [(0.16,1.36),(0.25,1.36),(0.25,1.20),(0.16,1.20)]),
 ('oblicuos', 'F', [(0.068,1.30),(0.12,1.30),(0.165,1.325),(0.25,1.33),(0.25,0.93),(0.068,0.93)]),
 ('trap_sup', 'B', [(0.0,1.62),(0.045,1.62),(0.07,1.52),(0.13,1.49),(0.21,1.465),(0.20,1.44),(0.12,1.445),(0.0,1.445)]),
 ('romboides', 'B', [(0.022,1.43),(0.07,1.43),(0.095,1.40),(0.09,1.33),(0.06,1.30),(0.022,1.31)]),
 ('trap_med', 'B', [(0.0,1.445),(0.12,1.445),(0.10,1.42),(0.07,1.40),(0.05,1.33),(0.035,1.24),(0.0,1.20)]),
 ('delt_post', 'B', [(0.09,1.435),(0.16,1.445),(0.21,1.42),(0.20,1.35),(0.15,1.31),(0.10,1.32),(0.09,1.36)]),
 ('', 'B', [(0.0,1.22),(0.045,1.22),(0.045,0.95),(0.0,0.95)]),
 ('dorsal', 'B', [(0.03,1.30),(0.10,1.31),(0.15,1.30),(0.21,1.35),(0.25,1.33),(0.25,1.10),(0.16,1.06),(0.10,1.00),(0.045,1.02),(0.045,1.22),(0.03,1.24)]),
 ('oblicuos', 'B', [(0.12,1.10),(0.25,1.10),(0.25,0.95),(0.12,0.95)]),
 ('gluteos', 'B', [(0.0,0.975),(0.08,0.975),(0.15,0.955),(0.185,0.88),(0.18,0.78),(0.12,0.725),(0.04,0.735),(0.0,0.76)]),
]
POL = [(m, c, Path(p)) for m, c, p in POL]
Xw = np.array([MW @ v.co for v in me.data.vertices])
zs = np.linspace(0.7, 1.65, 60); yc = []
for z0 in zs:
    q = Xw[(np.abs(Xw[:, 2] - z0) < 0.01) & (np.abs(Xw[:, 0]) < 0.06)]
    yc.append(0.5 * (q[:, 1].min() + q[:, 1].max()) if len(q) else 0.0)
yc = np.array(yc)
cambia = 0
for i, d in enumerate(dom):
    b = sinlado(d)
    x, y, z = Xw[i]; ax = abs(x)
    torso = d in TORSO or (b == 'Shoulder' and ax / anchoH <= 0.78)
    glut = b == 'UpLeg' and z > 0.72
    if not (torso or glut): continue
    cara = 'F' if y < np.interp(z, zs, yc) else 'B'
    m_ = None
    for k, c, p in POL:
        if c != cara: continue
        if glut and k != 'gluteos': continue
        if p.contains_point((ax, z)): m_ = k; break
    if m_ is None:
        if glut: continue
        m_ = ''
    if m_ == 'pecho': m_ = 'pecho_sup' if z > 1.43 else ('pecho_med' if z > 1.37 else 'pecho_inf')
    if m_ == 'abs': m_ = 'abs_sup' if z > 1.115 else 'abs_inf'
    mus[i] = I[m_]; cambia += 1
print('tronco repintado', cambia)

n = len(co)
md = me.data
ed = np.empty(len(md.edges) * 2, np.int32); md.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
X = np.array([MW @ v.co for v in md.vertices])
nr = np.array([(MW.to_3x3() @ v.normal).normalized() for v in md.vertices])
deg = np.bincount(ed.ravel(), minlength=n).astype(float)
def lap(Y):
    acc = np.zeros_like(Y); np.add.at(acc, ed[:, 0], Y[ed[:, 1]]); np.add.at(acc, ed[:, 1], Y[ed[:, 0]]); return acc / np.maximum(deg, 1)[:, None]
# profundidad bajo la superficie suavizada (> 0 = surco)
S = X.copy()
for it in range(40):
    S += 0.6 * (lap(S) - S); S -= 0.62 * (lap(S) - S) * 0  # suavizado fuerte (encoge un poco, se compensa abajo)
prof = np.einsum('ij,ij->i', S - X, nr)
prof -= np.median(prof)
print('profundidad p5/p50/p95', np.percentile(prof, [5, 50, 95]).round(4))
lab = mus.astype(int)
# núcleos: se erosiona cada zona hasta dejar ~35 % (máx. 30 anillos)
semilla = lab.copy()
nb = [[] for _ in range(n)]
for a_, b_ in ed: nb[a_].append(b_); nb[b_].append(a_)
for k in np.unique(lab):
    m = lab == k; tot = m.sum()
    for it in range(30):
        bord = np.zeros(n, bool)
        x = m[ed[:, 0]] != m[ed[:, 1]]
        bord[ed[x, 0]] = True; bord[ed[x, 1]] = True
        m2 = m & ~bord
        if m2.sum() < 0.35 * tot: break
        m = m2
    semilla[(lab == k) & ~m] = -1
print('semillas', int((semilla >= 0).sum()), 'de', n)
a_, b_ = ed[:, 0], ed[:, 1]
ln = np.linalg.norm(X[a_] - X[b_], axis=1)
g = np.clip(np.maximum(prof[a_], prof[b_]) / 0.002, 0, None)
cost = ln * (1 + 12 * g ** 1.5)
G = csr_matrix((np.concatenate([cost, cost]), (np.concatenate([a_, b_]), np.concatenate([b_, a_]))), shape=(n, n))
src_ = np.nonzero(semilla >= 0)[0]
dist, pred, srcs = dijkstra(G, directed=False, indices=src_, min_only=True, return_predecessors=True)
nuevo = np.where(srcs >= 0, semilla[np.maximum(srcs, 0)], lab)
bo = np.zeros(n, bool); x_ = lab[ed[:, 0]] != lab[ed[:, 1]]; bo[ed[x_, 0]] = True; bo[ed[x_, 1]] = True
G1 = csr_matrix((np.concatenate([ln, ln]), (np.concatenate([a_, b_]), np.concatenate([b_, a_]))), shape=(n, n))
db = dijkstra(G1, directed=False, indices=np.nonzero(bo)[0], min_only=True, limit=0.05)
nuevo = np.where(db < 0.03, nuevo, lab)
print('cambian', int((nuevo != lab).sum()), 'vértices')
for nm, arr in (('_MUS0', lab), ('_MUSCULO', nuevo), ('_PROF', prof)):
    at = md.attributes.get(nm) or md.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', arr.astype(np.float32))
np.savez('seg.npz', X=X, lab=lab, nuevo=nuevo, prof=prof, fib=fib)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('seg.blend'))
