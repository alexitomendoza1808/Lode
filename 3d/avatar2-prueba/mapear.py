# LODE · prueba avatar 2 · lleva los músculos de Z-Anatomy (CC BY-SA 4.0) al cuerpo de MakeHuman (CC0) en T-pose.
# Uso: python -I mapear.py <za_musculos.blend> <za_esqueleto.blend> <humano.blend> <salida.npz>
# Salida: nube de puntos de músculo en el espacio del humano (Blender, -Y adelante, Z arriba) con su etiqueta fina
# (un músculo de Z-Anatomy por lado), el id de la app (0..21) y la dirección de sus fibras.
import sys, re, json, math
import numpy as np
import bpy
ZA_M, ZA_E, HUM, SAL = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:5]
rng = np.random.default_rng(7)

IDS = ["", "pecho_sup", "pecho_med", "pecho_inf", "delt_ant", "delt_lat", "delt_post", "trap_sup", "trap_med", "dorsal", "romboides",
       "biceps", "triceps", "antebrazo", "abs_sup", "abs_inf", "oblicuos", "gluteos", "cuadriceps", "isquios", "aductores", "pantorrillas"]
# nombre de Z-Anatomy (sin lado) -> id de la app. Lo que no está aquí cuenta como «otro músculo» (id 0) y sirve de tapón.
MAPA = [
    (r'^Clavicular head of pectoralis major', 'pecho_sup'), (r'^Sternocostal head of pectoralis major', 'pecho_med'),
    (r'Abdominal part of pectoralis major', 'pecho_inf'),
    (r'^Clavicular part of deltoid', 'delt_ant'), (r'^Acromial part of deltoid', 'delt_lat'), (r'^Scapular spinal part of deltoid', 'delt_post'),
    (r'^Descending part of trapezius', 'trap_sup'), (r'^(Transverse|Ascending) part of trapezius', 'trap_med'),
    (r'^Latissimus dorsi', 'dorsal'), (r'^Teres major', 'dorsal'), (r'^Rhomboid', 'romboides'),
    (r'head of biceps brachii', 'biceps'), (r'^Brachialis', 'biceps'),
    (r'head of triceps brachii', 'triceps'), (r'^Anconeus', 'triceps'),
    (r'^(Brachioradialis|Extensor carpi|Extensor digitorum\.|Extensor digiti minimi|Flexor carpi|Humeral head of|Ulnar head of|Humero-ulnar head|Radial head of flexor digitorum|Palmaris longus|Superficial head of pronator|Abductor pollicis longus|Extensor pollicis)', 'antebrazo'),
    (r'^Rectus abdominis', 'abs'), (r'^Pyramidalis', 'abs'), (r'^External abdominal oblique', 'oblicuos'),
    (r'^Gluteus (maximus|medius)', 'gluteos'),
    (r'^(Rectus femoris|Vastus lateralis|Vastus medialis)', 'cuadriceps'),
    (r'^(Long head of biceps femoris|Short head of biceps femoris|Semitendinosus|Semimembranosus)', 'isquios'),
    (r'^(Adductor longus|Adductor magnus|Gracilis|Pectineus)', 'aductores'),
    (r'head of gastrocnemius|^Soleus', 'pantorrillas'),
]
SALTAR = re.compile(r'fascia|bursa|sheath|septum|tendon|aponeuros|retinacul|ligament|Cross Section|sesamoid|intercostal|Transversus|Internal abdominal|'
                    r'Pectoralis minor|Subscapularis|Vastus intermedius|Psoas|Iliacus|Quadratus|ultifidus|Rotatores|Diaphragm|Semispinalis|'
                    r'nterspinal|ntertransvers|evatores|Serratus posterior|Obturator|emellus|Piriformis|Gluteus minimus|Tibialis posterior|'
                    r'Flexor digitorum longus|Flexor hallucis longus|Popliteus|Supinator|Pronator quadratus|profundus|Flexor pollicis longus|'
                    r'Extensor indicis|Adductor brevis|Adductor minimus|Longissimus|Iliocostalis|Spinalis|Splenius|Longus|capitis|pharyn|aryt|'
                    r'glossus|hyoid|Subclavius|Coccygeus|coccygeus|anal|Diaphragm|Rhomboid|Supraspinatus|Plantaris|Linea alba', re.I)

def sinlado(n): return re.sub(r'\.(l|r)$', '', n)
def lado(n): return 1 if n.endswith('.l') else (-1 if n.endswith('.r') else 0)
def idapp(n):
    for pat, m in MAPA:
        if re.search(pat, sinlado(n)): return m
    return ''

# ---------- 1) Z-Anatomy: vértices de cada músculo (submuestreo) ----------
bpy.ops.wm.open_mainfile(filepath=ZA_M)
nombres, P, L = [], [], []
romb = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    n = o.name
    es_romb = bool(re.match(r'^Rhomboid', n))
    if SALTAR.search(n) and not es_romb: continue
    co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    M = np.array(o.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]
    if len(co) > 1500: co = co[rng.choice(len(co), max(1500, len(co) // 3), replace=False)]
    if es_romb:
        romb.append((n, co)); continue
    nombres.append(n); P.append(co); L.append(np.full(len(co), len(nombres) - 1))
P = np.concatenate(P); L = np.concatenate(L)
print('músculos', len(nombres), 'puntos', len(P), 'romboides', len(romb))

# ---------- 2) Z-Anatomy: puntos de referencia del esqueleto (lado izquierdo, +x) ----------
bpy.ops.wm.open_mainfile(filepath=ZA_E)
def vts(n):
    o = bpy.data.objects[n]; co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co)
    M = np.array(o.matrix_world); return co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
hum, fem, tib = vts('Humerus.l'), vts('Femur.l'), vts('Tibia.l'); rad = np.concatenate([vts('Radius.l'), vts('Ulna.l')])
ZA = {
    'hombro': hum[hum[:, 2] > hum[:, 2].max() - 0.035].mean(0),
    'codo': hum[hum[:, 2] < hum[:, 2].min() + 0.02].mean(0),
    'muneca': rad[rad[:, 2] < rad[:, 2].min() + 0.015].mean(0),
    'cadera': fem[(fem[:, 2] > fem[:, 2].max() - 0.045) & (fem[:, 0] < np.median(fem[:, 0]))].mean(0),
    'rodilla': fem[fem[:, 2] < fem[:, 2].min() + 0.02].mean(0),
    'tobillo': tib[tib[:, 2] < tib[:, 2].min() + 0.02].mean(0),
}
print('ZA', {k: v.round(3).tolist() for k, v in ZA.items()})

# ---------- 3) MakeHuman: articulaciones del rig y vértices ----------
bpy.ops.wm.open_mainfile(filepath=HUM)
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; me = [o for o in bpy.data.objects if o.type == 'MESH'][0]
def cab(n): return np.array(rig.matrix_world @ rig.data.bones['mixamorig:' + n].head_local)
MH = {'hombro': cab('LeftArm'), 'codo': cab('LeftForeArm'), 'muneca': cab('LeftHand'), 'cadera': cab('LeftUpLeg'),
      'rodilla': cab('LeftLeg'), 'tobillo': cab('LeftFoot')}
print('MH', {k: v.round(3).tolist() for k, v in MH.items()})
co = np.empty(len(me.data.vertices) * 3, np.float32); me.data.vertices.foreach_get('co', co)
Mw = np.array(me.matrix_world); V = co.reshape(-1, 3) @ Mw[:3, :3].T + Mw[:3, 3]
gn = [g.name.replace('mixamorig:', '') for g in me.vertex_groups]
dom = []
for v in me.data.vertices:
    gs = [g for g in v.groups if g.weight > 0 and gn[g.group] in {b.name.replace('mixamorig:', '') for b in rig.data.bones}]
    dom.append(gn[max(gs, key=lambda g: g.weight).group] if gs else '')
dom = np.array(dom)

# ---------- 4) transformación por segmento ----------
ADEL = np.array([0, -1.0, 0]); ARR = np.array([0, 0, 1.0]); AFU = np.array([1.0, 0, 0])
def marco(a, b, r0, r9):
    ax = (b - a) / np.linalg.norm(b - a)
    e0 = r0 - ax * r0.dot(ax); e0 /= np.linalg.norm(e0)
    e9 = np.cross(ax, e0)
    if e9.dot(r9) < 0: e9 = -e9
    return ax, e0, e9
def seg_tf(pts, s, za_a, za_b, mh_a, mh_b, za_r9, mh_r9):
    # coordenadas locales en Z-Anatomy (eje del hueso, adelante, lateral/arriba) -> mismas en MakeHuman, escala por largo
    m = lambda p: p * np.array([s, 1, 1])
    za_a, za_b, mh_a, mh_b = m(za_a), m(za_b), m(mh_a), m(mh_b)
    zr9 = za_r9 * np.array([s, 1, 1]); mr9 = mh_r9 * np.array([s, 1, 1])
    A = marco(za_a, za_b, ADEL, zr9); B = marco(mh_a, mh_b, ADEL, mr9)
    k = np.linalg.norm(mh_b - mh_a) / np.linalg.norm(za_b - za_a)
    q = pts - za_a
    loc = np.stack([q @ A[0], q @ A[1], q @ A[2]], 1) * k
    return mh_a + loc[:, :1] * B[0] + loc[:, 1:2] * B[1] + loc[:, 2:3] * B[2]
def dseg(p, a, b):
    ab = b - a; t = np.clip(((p - a) @ ab) / ab.dot(ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)
def segmentar(pts, J, s):
    # J: puntos de referencia del lado izquierdo; s: signo del lado de cada punto
    m = lambda p: p * np.array([s, 1, 1])
    cad, hom = J['cadera'], J['hombro']
    eje_a = np.array([0, cad[1], cad[2] - 0.15]); eje_b = np.array([0, hom[1], hom[2] + 0.12])
    d = {'torso': dseg(pts, eje_a, eje_b) - 0.12,
         'brazo': dseg(pts, m(hom), m(J['codo'])) - 0.045,
         'antebrazo': dseg(pts, m(J['codo']), m(J['muneca'])) - 0.035,
         'muslo': dseg(pts, m(cad), m(J['rodilla'])) - 0.07,
         'pierna': dseg(pts, m(J['rodilla']), m(J['tobillo'])) - 0.045}
    ks = list(d); D = np.stack([d[k] for k in ks], 1)
    return np.array(ks)[D.argmin(1)]

Q = np.zeros_like(P)
sgn = np.where(P[:, 0] >= 0, 1.0, -1.0)
seg = np.empty(len(P), object)
for s in (1.0, -1.0):
    msk = sgn == s; seg[msk] = segmentar(P[msk], ZA, s)
# torso: escala por bandas de altura (ancho y profundidad) entre Z-Anatomy y MakeHuman
h_za = lambda z: (z - ZA['cadera'][2]) / (ZA['hombro'][2] - ZA['cadera'][2])
h_mh = lambda z: (z - MH['cadera'][2]) / (MH['hombro'][2] - MH['cadera'][2])
mt = seg == 'torso'
TORSO_MH = np.isin(dom, ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder'])
bandas = np.linspace(-0.6, 1.9, 26)
hz, hm = h_za(P[mt, 2]), h_mh(V[TORSO_MH, 2])
def perfil(pts, hh):
    out = []
    for a, b in zip(bandas, bandas[1:]):
        k = (hh >= a) & (hh < b)
        if k.sum() < 20: out.append(None); continue
        out.append((np.percentile(np.abs(pts[k, 0]), 97), np.percentile(pts[k, 1], 3), np.percentile(pts[k, 1], 97)))
    return out
pz, pm = perfil(P[mt], hz), perfil(V[TORSO_MH], hm)
cb = (bandas[:-1] + bandas[1:]) / 2
ok = [i for i in range(len(cb)) if pz[i] and pm[i]]
sx = np.interp(hz, cb[ok], [pm[i][0] / pz[i][0] for i in ok])
y0z = np.interp(hz, cb[ok], [pz[i][1] for i in ok]); y1z = np.interp(hz, cb[ok], [pz[i][2] for i in ok])
y0m = np.interp(hz, cb[ok], [pm[i][1] for i in ok]); y1m = np.interp(hz, cb[ok], [pm[i][2] for i in ok])
Pt = P[mt]
Q[mt, 0] = Pt[:, 0] * sx
Q[mt, 1] = y0m + (Pt[:, 1] - y0z) / (y1z - y0z) * (y1m - y0m)
Q[mt, 2] = MH['cadera'][2] + hz * (MH['hombro'][2] - MH['cadera'][2])
SEGS = {'brazo': ('hombro', 'codo', AFU, ARR), 'antebrazo': ('codo', 'muneca', AFU, ARR),
        'muslo': ('cadera', 'rodilla', AFU, AFU), 'pierna': ('rodilla', 'tobillo', AFU, AFU)}
for nm, (a, b, zr, mr) in SEGS.items():
    for s in (1.0, -1.0):
        k = (seg == nm) & (sgn == s)
        if k.any(): Q[k] = seg_tf(P[k], s, ZA[a], ZA[b], MH[a], MH[b], zr, mr)
print('por segmento', {k: int((seg == k).sum()) for k in ['torso', 'brazo', 'antebrazo', 'muslo', 'pierna']})

# romboides: misma transformación (solo torso)
RB = []
for n, c in romb:
    hzz = h_za(c[:, 2]); c2 = np.empty_like(c)
    c2[:, 0] = c[:, 0] * np.interp(hzz, cb[ok], [pm[i][0] / pz[i][0] for i in ok])
    a0 = np.interp(hzz, cb[ok], [pz[i][1] for i in ok]); a1 = np.interp(hzz, cb[ok], [pz[i][2] for i in ok])
    b0 = np.interp(hzz, cb[ok], [pm[i][1] for i in ok]); b1 = np.interp(hzz, cb[ok], [pm[i][2] for i in ok])
    c2[:, 1] = b0 + (c[:, 1] - a0) / (a1 - a0) * (b1 - b0); c2[:, 2] = MH['cadera'][2] + hzz * (MH['hombro'][2] - MH['cadera'][2])
    RB.append(c2)
RB = np.concatenate(RB)

# ---------- 5) id de la app y fibras por músculo ----------
app = np.array([IDS.index(idapp(n)) if idapp(n) in IDS else (-1 if idapp(n) == 'abs' else 0) for n in nombres])
fib = np.zeros((len(nombres), 3))
for i in range(len(nombres)):
    q = Q[L == i]
    if len(q) < 10: fib[i] = (0, 0, 1); continue
    w, v = np.linalg.eigh(np.cov((q - q.mean(0)).T)); fib[i] = v[:, -1]
np.savez_compressed(SAL, Q=Q.astype(np.float32), L=L.astype(np.int32), app=app, fib=fib, nombres=np.array(nombres), RB=RB.astype(np.float32),
                    MH=json.dumps({k: v.tolist() for k, v in MH.items()}), cadera=MH['cadera'], hombro=MH['hombro'])
print('listo', SAL)
