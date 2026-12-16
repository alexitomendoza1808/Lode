# Extrae de Z-Anatomy (CC BY-SA 4.0) los músculos superficiales que usa LODE y puntos de referencia del esqueleto.
import bpy, re, numpy as np, json
bpy.ops.wm.open_mainfile(filepath='dl/za/Z-Anatomy/Startup.blend', load_ui=False)
MAPA = [  # (regex sobre el nombre sin .l/.r, id LODE, prioridad: más alta gana cuando hay varias capas cerca)
 (r'^Clavicular head of pectoralis major', 'pecho_sup', 1), (r'^Sternocostal head of pectoralis major', 'pecho_med', 1),
 (r'^\(Abdominal part of pectoralis major', 'pecho_inf', 1),
 (r'^Clavicular part of deltoid', 'delt_ant', 1), (r'^Acromial part of deltoid', 'delt_lat', 1), (r'^Scapular spinal part of deltoid', 'delt_post', 1),
 (r'^(Infraspinatus|Teres minor)', 'delt_post', 0),
 (r'^Descending part of trapezius', 'trap_sup', 1), (r'^(Transverse|Ascending) part of trapezius', 'trap_med', 1),
 (r'^(Latissimus dorsi|Teres major)', 'dorsal', 1), (r'^Rhomboid (major|minor)', 'romboides', 2),
 (r'^(Long|Short) head of biceps brachii', 'biceps', 1), (r'^(Brachialis|Coracobrachialis)', 'biceps', 0),
 (r'head of triceps brachii|^Anconeus', 'triceps', 1),
 (r'^(Brachioradialis|Extensor carpi|Extensor digitorum$|Extensor digiti minimi|Flexor carpi|Palmaris longus|Pronator teres|.*head of pronator teres|Humeral head of|Ulnar head of|.*flexor digitorum superficialis|Extensor pollicis|Abductor pollicis longus)', 'antebrazo', 1),
 (r'^Rectus abdominis', 'abs', 1), (r'^External abdominal oblique', 'oblicuos', 1), (r'^Serratus anterior', 'oblicuos', 0),
 (r'^(Gluteus maximus|Gluteus medius|Tensor fasciae latae)', 'gluteos', 1),
 (r'^(Rectus femoris|Vastus lateralis|Vastus medialis|Sartorius)', 'cuadriceps', 1),
 (r'^(Long head of biceps femoris|Short head of biceps femoris|Semitendinosus|Semimembranosus)', 'isquios', 1),
 (r'^(Adductor longus|Adductor magnus|Adductor brevis|Gracilis|Pectineus)', 'aductores', 1),
 (r'^(Lateral head of gastrocnemius|Medial head of gastrocnemius|Soleus|Tibialis anterior|Fibularis longus|Fibularis brevis|Extensor digitorum longus)', 'pantorrillas', 1),
]
dg = bpy.context.evaluated_depsgraph_get()
V, F, M = [], [], []; info = []; base = 0
for o in bpy.data.objects:
    if o.type != 'MESH' or re.search(r'\.(j|g)$', o.name): continue
    lado = o.name[-2:] if re.search(r'\.[lr]$', o.name) else ''
    n = re.sub(r'\.[lr]$', '', o.name)
    if re.search(r'fascia|bursa|sheath|retinacul|tendon', n, re.I): continue
    hit = next(((m, p) for r, m, p in MAPA if re.search(r, n)), None)
    if not hit: continue
    e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
    mw = np.array(o.matrix_world)
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    v = v @ mw[:3, :3].T + mw[:3, 3]
    t = np.empty(len(me.loop_triangles) * 3, dtype=np.int64); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    k = len(info); info.append({'nombre': o.name, 'm': hit[0], 'prio': hit[1], 'nv': len(v), 'nt': len(t)})
    V.append(v); F.append(t + base); M.append(np.full(len(t), k)); base += len(v)
    e.to_mesh_clear()
V = np.concatenate(V); F = np.concatenate(F); M = np.concatenate(M)
print('músculos', len(info), 'vértices', len(V), 'triángulos', len(F))
# puntos de referencia (lado izquierdo = +x) a partir de los huesos
def pts(nombre):
    o = bpy.data.objects[nombre]; e = o.evaluated_get(dg); me = e.to_mesh()
    mw = np.array(o.matrix_world); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    v = v @ mw[:3, :3].T + mw[:3, 3]; e.to_mesh_clear(); return v
def extremo(v, eje, alto, frac=0.04):
    s = v[:, eje]; lo, hi = s.min(), s.max(); c = hi - frac * (hi - lo) if alto else lo + frac * (hi - lo)
    sel = v[s >= c] if alto else v[s <= c]; return sel.mean(0)
L = {}
for lado, s in (('l', 1), ('r', -1)):
    hu = pts('Humerus.' + lado); ra = pts('Radius.' + lado); ul = pts('Ulna.' + lado); fe = pts('Femur.' + lado); ti = pts('Tibia.' + lado)
    L['hombro_' + lado] = extremo(hu, 2, True, 0.08); L['codo_' + lado] = extremo(hu, 2, False, 0.05)
    L['muneca_' + lado] = 0.5 * (extremo(ra, 2, False, 0.03) + extremo(ul, 2, False, 0.03))
    cab = fe[fe[:, 2] > fe[:, 2].max() - 0.05]; cab = cab[np.abs(cab[:, 0]) < np.abs(cab[:, 0]).min() + 0.04]
    L['cadera_' + lado] = cab.mean(0); L['rodilla_' + lado] = extremo(fe, 2, False, 0.04); L['tobillo_' + lado] = extremo(ti, 2, False, 0.03)
mn = pts('Manubrium of sternum'); L['yugular'] = extremo(mn, 2, True, 0.1)
L['craneo'] = extremo(pts('Frontal bone'), 2, True, 0.05)
sa = pts('Sacrum'); L['sacro'] = extremo(sa, 2, True, 0.1)
for k, v in L.items(): print(k, np.round(v, 3))
np.savez_compressed('za_mus.npz', V=V, F=F, M=M, **{'L_' + k: v for k, v in L.items()})
json.dump(info, open('za_info.json', 'w'), indent=0)
