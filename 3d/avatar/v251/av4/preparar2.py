# LODE · prueba avatar 2 · copia de 3d/avatar/preparar.py que acepta un .blend que YA trae _MUSCULO y _FIBRA (de asignar.py)
# y el mapa normal horneado (hornear.py): solo añade _SHORT, las formas de agarre y exporta. Si la malla no trae
# _MUSCULO, pinta las zonas con musculos.config.json como el original.
# LODE · prepara un avatar con rig de Mixamo para la vista 3D (Blender 5.x en modo sin ventana, módulo bpy).
# Uso: python preparar.py <avatar.config.json> <musculos.config.json> <fuente.glb|fbx (sin meshopt)> <salida_avatar.glb> <salida_clips.glb>
# Hace: limpia la escena, pinta las zonas de músculo (_MUSCULO), la coordenada de las estrías (_FIBRA) y el borde del
# short (_SHORT) por vértice según musculos.config.json, y exporta el avatar sin animaciones y los clips sin malla.
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
CFG = json.load(open(args[0])); MUS = json.load(open(args[1])); FUENTE, SAL_AV, SAL_CL = args[2], args[3], args[4]
P = CFG.get('prefijoHuesos', 'mixamorig:'); HN = CFG['huesos']
if FUENTE.lower().endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=FUENTE)
else: bpy.ops.wm.read_factory_settings(use_empty=True)
if FUENTE.lower().endswith('.blend'): pass
elif FUENTE.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=FUENTE, automatic_bone_orientation=False)
else: bpy.ops.import_scene.gltf(filepath=FUENTE)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
mallas = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
for o in list(bpy.data.objects):  # fuera todo lo que no sea el esqueleto o la malla con skin
    if o is not arm and o not in mallas: bpy.data.objects.remove(o)
me = mallas[0]
for g in list(me.vertex_groups):  # MakeHuman trae grupos de ayuda (body, Left, JointCubes...): solo quedan los huesos
    if g.name not in arm.data.bones: me.vertex_groups.remove(g)
if arm.animation_data: arm.animation_data.action = None
arm.data.pose_position = 'REST'
for pb in arm.pose.bones: pb.matrix_basis.identity()  # sin restos de pose: el GLB sale en reposo exacto
bpy.context.view_layer.update()
exec(open('../av4/limpiar.py').read()); limpiar(me)
print('malla', me.name, 'tris', sum(len(p.vertices) - 2 for p in me.data.polygons), 'huesos', len(arm.data.bones))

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
YA = me.data.attributes.get('_MUSCULO') is not None
if YA:
    me.data.attributes['_MUSCULO'].data.foreach_get('value', mus); me.data.attributes['_FIBRA'].data.foreach_get('value', fib)
    mus = mus.astype(float); fib = fib.astype(float)
espejo = lambda p: np.array([abs(p[0]), p[1], p[2]])
TOP = json.load(open('top.json')) if os.path.exists('top.json') else None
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
        if YA and not r.get('forzar'): continue   # v250: con el mapa ya pintado solo se aplican las reglas «forzar»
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
        SH = (TOP or {}).get('short', CFG['short'])
        sho[i] = min(p[1] - (hip + SH['abajo']), (hip + SH['arriba']) - p[1])
    if TOP and (d in TORSO or base == 'Shoulder'):  # top deportivo (avatar mujer): otra banda en el torso, del bajo pecho a la axila
        sho[i] = max(sho[i], min(p[1] - (hip + TOP['abajo']), (hip + TOP['arriba']) - p[1]))
print('vértices por músculo', {IDS[k]: int((mus == k).sum()) for k in range(len(IDS)) if (mus == k).sum()})
md = me.data
def attr(nombre, arr):
    at = md.attributes.get(nombre) or md.attributes.new(nombre, 'FLOAT', 'POINT')
    at.data.foreach_set('value', arr.astype(np.float32))
if os.path.exists('mapa.npy'):
    # v252: músculo y distancia (mm) a su borde por VÉRTICE, leídos del mapa pintado. El abultamiento del músculo los usa en
    # el vertex shader: con la textura, los vértices duplicados de una costura UV se movían distinto y se abría una rendija.
    _mp, _ds = np.load('mapa.npy'), np.load('dist.npy'); _R = _mp.shape[0]
    _uv = np.zeros(len(md.loops) * 2); md.uv_layers.active.data.foreach_get('uv', _uv); _uv = _uv.reshape(-1, 2)
    _vi = np.zeros(len(md.loops), int); md.loops.foreach_get('vertex_index', _vi)
    _px = np.clip((_uv * _R).astype(int), 0, _R - 1); _m = _mp[_px[:, 1], _px[:, 0]]; _d = _ds[_px[:, 1], _px[:, 0]]
    _v = np.zeros((len(co), int(_mp.max()) + 1)); np.add.at(_v, (_vi, _m), 1); mus = _v.argmax(1).astype(float)
    fib = np.full(len(co), 1e9); np.minimum.at(fib, _vi, _d); fib = np.where(fib > 1e8, 0, fib)
attr('_MUSCULO', mus); attr('_FIBRA', fib); attr('_SHORT', sho)
if md.attributes.get('_FINO'): md.attributes.remove(md.attributes['_FINO'])
# material: solo el mapa normal (color, brillo y glow los pone el motor)
for m in md.materials:
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    for n in list(nt.nodes):
        if n.type == 'TEX_IMAGE' and not any(l.to_node.type == 'NORMAL_MAP' for l in n.outputs[0].links): nt.nodes.remove(n)
    if b: b.inputs['Base Color'].default_value = (0.75, 0.76, 0.78, 1); b.inputs['Roughness'].default_value = 0.5
# ---------- pose de agarre (mano cerrada) como forma de la malla («shape key» agarre_L / agarre_R). Los dedos doblan
# en sus tres articulaciones alrededor de un mango de radio R_AG (barra, mancuerna o maneral) que pasa bajo la palma
# junto a los nudillos; lo que llega a tocar el mango se apoya sobre él (nunca lo atraviesa). El motor activa la forma
# cuando la mano sostiene equipo y coloca el mango en el centro del puño que se guarda en el GLB (extras «lode»).
R_AG = CFG['mano'].get('radioAgarre', 0.017)
if not me.data.shape_keys: me.shape_key_add(name='Basis', from_mix=False)
agarre = {}
mwi = me.matrix_world.inverted()
for lado, s in (() if os.environ.get('SIN_FORMA') else (('Left', 1), ('Right', -1))):
    H = cab('Hand', lado); I1 = AW @ arm.data.bones[P + lado + HN['dedos'][0]].head_local
    # vértices de la mano (Blender: x a lo largo del brazo, -y adelante, z arriba)
    idx = [i for i, d in enumerate(dom) if d.startswith(lado + 'Hand')]
    W = {i: MW @ me.data.vertices[i].co for i in idx}
    X = lambda v: s * v.x
    x0 = X(I1) - 0.004
    # pulgar: rama que cuelga bajo la palma (crece por aristas desde lo claramente separado)
    vec = {i: set() for i in idx}
    for e in me.data.edges:
        a_, b_ = e.vertices
        if a_ in vec and b_ in vec: vec[a_].add(b_); vec[b_].add(a_)
    zpal = np.median([W[i].z for i in idx if X(W[i]) > x0 - 0.02 and X(W[i]) < x0])
    semilla = [i for i in idx if X(W[i]) > X(H) + 0.065 and W[i].z < zpal - 0.012 and X(W[i]) < x0 + 0.03]
    pul = set(semilla); cola = list(semilla)
    while cola:
        i = cola.pop()
        for j in vec[i]:
            if j not in pul and W[j].z < zpal - 0.004 and X(W[j]) > X(H) + 0.035 and X(W[j]) < x0 + 0.035: pul.add(j); cola.append(j)
    dedosV = [i for i in idx if i not in pul and X(W[i]) > x0]
    zp = min(W[i].z for i in idx if i not in pul and x0 - 0.012 < X(W[i]) < x0 + 0.012)
    # «cuánto es pulgar» cada vértice: 1 en el pulgar, 0 en el resto, difuminado por la malla (sin cortes)
    t = {i: (1.0 if i in pul else 0.0) for i in idx}
    for it in range(12):
        t = {i: (t[i] * 0.4 + 0.6 * sum(t[j] for j in vec[i]) / len(vec[i])) if vec[i] else t[i] for i in idx}
    def suave(a, b, x): u = min(1.0, max(0.0, (x - a) / (b - a))); return u * u * (3 - 2 * u)
    # línea media de los dedos (entre cara interna y dorso) como superficie SUAVE z(x, y): se ajusta un polinomio
    # cuadrático a muestras de toda la mano, así el arco de los nudillos queda incluido y no hay saltos entre dedos
    A = np.array([(X(W[i]), W[i].y, W[i].z) for i in idx if t[i] < 0.4 and X(W[i]) > x0 - 0.01])
    mx, my, mz = [], [], []
    for bx0 in np.arange(A[:, 0].min(), A[:, 0].max(), 0.003):
        for by0 in np.arange(A[:, 1].min(), A[:, 1].max(), 0.004):
            m = (np.abs(A[:, 0] - bx0) < 0.003) & (np.abs(A[:, 1] - by0) < 0.004)
            if m.sum() >= 4:
                lo, hi = A[m, 2].min(), A[m, 2].max()
                mx.append(bx0); my.append(by0); mz.append(0.5 * (lo + hi) - 0.15 * (hi - lo))
    mx, my, mz = map(np.array, (mx, my, mz))
    base = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1)
    coef = np.linalg.lstsq(base(mx - x0, my), mz, rcond=None)[0]
    def zmed(x, y): return float(base(np.array([x - x0]), np.array([y]))[0] @ coef)
    fin = np.percentile(A[:, 0], 99.5)
    REP = [0.95, 1.15, 0.75]
    def doblar(v, k):
        largo = fin - x0
        x, y, z = X(v), v.y, v.z
        for f, a_ in reversed(list(zip((0.0, 0.42, 0.7), REP))):
            hx = x0 + f * largo; hz = zmed(hx + 0.002, y)
            w = suave(hx - 0.005, hx + 0.005, X(v))
            ang_ = -a_ * k * w
            c, sn = math.cos(ang_), math.sin(ang_)
            dx, dz = x - hx, z - hz
            x, z = hx + c * dx - sn * dz, hz + sn * dx + c * dz
        return Vector((s * x, y, z))
    todos = [i for i in idx if X(W[i]) > X(H) + 0.01]
    Cz = min(W[i].z for i in idx if t[i] < 0.5 and abs(X(W[i]) - (x0 - 0.002)) < R_AG) - R_AG - 0.0008
    C = (x0 - 0.002, Cz)
    M_ = R_AG + 0.0012; dl = 0.003
    def forma(k):
        out = {}
        for i in todos:
            v = W[i]
            wf = (1 - t[i]) ** 2 * suave(x0 - 0.012, x0, X(v))
            p = v + (doblar(v, k) - v) * wf
            dx, dz = X(p) - C[0], p.z - C[1]
            dd = math.hypot(dx, dz)
            if dd < M_ + 5 * dl and dd > 1e-6:  # nada dentro del mango: lo que lo toca se apoya y se aplasta un poco
                d2 = M_ + dl * math.log1p(math.exp((dd - M_) / dl))
                p = Vector((s * (C[0] + dx / dd * d2), p.y, C[1] + dz / dd * d2))
            out[i] = p
        return out
    fing = [i for i in todos if t[i] < 0.3 and X(W[i]) > x0 + 0.01]
    # el cierre: hasta que la cara interna de los dedos llega al mango (el aplastado suave evita atravesarlo)
    k = 0.0
    while k < 1.3:
        F0 = {i: W[i] + (doblar(W[i], k + 0.05) - W[i]) for i in fing}
        if min(math.hypot(X(p) - C[0], p.z - C[1]) for p in F0.values()) < R_AG - 0.002: break
        k += 0.05
    ang = k
    F = forma(ang)
    rl = min(math.hypot(X(p) - C[0], p.z - C[1]) for p in F.values())
    print(lado, 'centro', tuple(round(float(c), 3) for c in C), 'cierre', round(ang, 2), 'radio libre', round(rl, 4))
    nuevo = {i: p for i, p in F.items() if (p - W[i]).length > 1e-6}
    sk = me.shape_key_add(name='agarre_' + lado[0], from_mix=False)
    for i, v in nuevo.items(): sk.data[i].co = mwi @ v
    # centro del puño en el marco «convencional» de la mano (Y hacia los dedos, Z hacia afuera de la palma, X = Y×Z),
    # en coordenadas de three (x, z, -y de Blender): es lo que usa rig.js para llevar el puño al mango
    T3 = lambda v: np.array([v[0], v[2], -v[1]])
    yC = float(np.mean([W[i].y for i in fing]))
    Pc = T3((s * C[0], yC, C[1])); H3 = T3(H); I3 = T3(I1)
    ey = (I3 - H3) / np.linalg.norm(I3 - H3); pr = np.array(CFG['mano'].get('palmaReposo', [0, -1, 0]), float)
    ez = pr - pr.dot(ey) * ey; ez /= np.linalg.norm(ez); ex = np.cross(ey, ez)
    vv = Pc - H3
    agarre[lado] = [round(float(vv.dot(ex)), 4), round(float(vv.dot(ey)), 4), round(float(vv.dot(ez)), 4)]
if agarre:
    ag = {'L': agarre['Left'], 'R': agarre['Right'], 'radio': R_AG}
    print('agarre', ag)
    ex = {'agarre': ag}
    if TOP and TOP.get('piel'): ex['piel'] = TOP['piel']
    if TOP and TOP.get('medidas'): ex['medidas'] = TOP['medidas']
    if os.path.exists('tela.json'): ex['tela'] = json.load(open('tela.json'))
    arm['lode'] = me['lode'] = json.dumps(ex)
else:
    ex = {'dedos': True}
    if TOP and TOP.get('piel'): ex['piel'] = TOP['piel']
    if TOP and TOP.get('medidas'): ex['medidas'] = TOP['medidas']
    if os.path.exists('tela.json'): ex['tela'] = json.load(open('tela.json'))
    arm['lode'] = me['lode'] = json.dumps(ex)
    if me.data.shape_keys and len(me.data.shape_keys.key_blocks) == 1: me.shape_key_clear()  # en la malla también: la optimización aplana el nodo del esqueleto
# ---------- v247 · pesos de la cadera: la entrepierna sigue a la pelvis (no se pliega entre los dos muslos en la sentadilla
# profunda) y la transición pelvis ↔ muslo ↔ espalda baja se difunde por la piel (sin pliegues duros en la ingle ni el glúteo)
if os.environ.get('PESOS_CADERA', '1') == '1':
    from scipy.sparse import csr_matrix, diags
    nv = len(me.data.vertices)
    gi = {g.name: g.index for g in me.vertex_groups}
    nombres = [P + HN.get(k, k) for k in ['Hips', 'LeftUpLeg', 'RightUpLeg', 'Spine']]
    if all(nm in gi for nm in nombres):
        Wg = np.zeros((nv, 4))
        for v in me.data.vertices:
            for g in v.groups:
                for j, nm in enumerate(nombres):
                    if g.group == gi[nm]: Wg[v.index, j] = g.weight
        s0 = Wg.sum(1)
        sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
        y = co[:, 1] - hip; ax = np.abs(co[:, 0])
        cruz = (1 - sm((ax - 0.03) / 0.045)) * sm((y + 0.2) / 0.05) * (1 - sm((y + 0.01) / 0.05))
        mov = cruz[:, None] * Wg[:, 1:3]
        Wg[:, 1:3] -= mov; Wg[:, 0] += mov.sum(1)
        ed = np.array([e.vertices[:] for e in me.data.edges])
        Ad = csr_matrix((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nv, nv))
        Wn = diags(1 / np.maximum(Ad.sum(1).A1, 1)) @ Ad
        zona = sm((y + 0.36) / 0.06) * (1 - sm((y - 0.03) / 0.05)) * (1 - sm((ax - 0.3) / 0.05)) * (s0 > 1e-4)
        for _ in range(int(os.environ.get('IT_PESOS', 20))):
            Wg = Wg + (0.5 * zona)[:, None] * (Wn @ Wg - Wg)
        # v252: la pelvis no tira de la cara interna del muslo por debajo de la entrepierna (al abrir las rodillas el muslo gira
        # ~40° y esa mezcla, distinta en cada vértice, ondulaba la piel): su peso se apaga en 9 cm y pasa al muslo de su lado
        linea = ax < 0.008; yc = max(-0.13, float(np.sort(y[linea & (y > -0.3) & (y < 0.0)])[:4].mean())) if (linea & (y > -0.3) & (y < 0.0)).any() else -0.12
        fuera = (1 - sm((y - yc + 0.085) / 0.09)) * sm((ax - 0.004) / 0.02) * Wg[:, 0]
        Wg[:, 0] -= fuera; izq = sm((co[:, 0] + 0.01) / 0.02); Wg[:, 1] += fuera * izq; Wg[:, 2] += fuera * (1 - izq)
        for _ in range(10): Wg = Wg + (0.5 * zona)[:, None] * (Wn @ Wg - Wg)
        print('pesos de cadera: entrepierna a', round(yc, 3))
        Wg = np.clip(Wg, 0, None); t = Wg.sum(1); Wg *= np.where(t > 1e-6, s0 / np.maximum(t, 1e-6), 0)[:, None]
        for j, nm in enumerate(nombres):
            vg = me.vertex_groups[nm]
            for i in np.nonzero((zona > 0) | (cruz > 0))[0]:
                if Wg[i, j] > 1e-3: vg.add([int(i)], float(Wg[i, j]), 'REPLACE')
                else: vg.remove([int(i)])
        print('pesos de cadera: entrepierna', int((cruz > 0.5).sum()), 'zona', int((zona > 0.01).sum()))
# v248: pesos sueltos. Un vértice con influencia de un hueso que NINGUNO de sus vecinos tiene (p. ej. Spine2 en medio de la
# axila, que es todo brazo) sale disparado en las poses extremas (picos de 10 cm). Se cambian por la media de los vecinos.
if os.environ.get('PESOS_SUELTOS', '1') == '1':
    from scipy.sparse import csr_matrix, diags
    nv = len(me.data.vertices); ng = len(me.vertex_groups)
    W = np.zeros((nv, ng))
    for v in me.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    ed = np.array([e.vertices[:] for e in me.data.edges])
    Ad = csr_matrix((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nv, nv))
    Wn = diags(1 / np.maximum(Ad.sum(1).A1, 1)) @ Ad
    tot = 0
    for _ in range(3):
        malos = np.zeros(nv, bool)
        for j in range(ng):
            c = W[:, j]
            if c.max() <= 0.08: continue
            vmax = Ad.multiply(c[None, :]).max(axis=1).toarray().ravel()
            malos |= (c > 0.08) & (vmax < 0.03)
        if not malos.any(): break
        M = Wn @ W
        W[malos] = M[malos]; tot += int(malos.sum())
        cambio = np.nonzero(malos)[0]
        for j in range(ng):
            vg = me.vertex_groups[j]
            for i in cambio:
                if W[i, j] > 1e-3: vg.add([int(i)], float(W[i, j]), 'REPLACE')
                else: vg.remove([int(i)])
    print('pesos sueltos corregidos', tot)
# v252: glTF guarda 4 huesos por vértice. Cortar sin más los pequeños hacía un diente de sierra donde se juntan 5 (cintura: pelvis,
# muslos y dos vértebras): al agacharse, vecinos con pesos algo distintos se separaban 1-2 cm. Se resta el quinto peso a todos
# (corte continuo) y antes se difunde la zona de la cintura.
def cuatro(W, de=None):
    if W.shape[1] < 5: return W
    t = -np.sort(-W, axis=1)[:, 4:5]; Q = np.clip(W - t, 0, None); return Q / np.maximum(Q.sum(1), 1e-9)[:, None]
def leerPesos(ob):
    W = np.zeros((len(ob.data.vertices), len(ob.vertex_groups)))
    for v in ob.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    return W / np.maximum(W.sum(1), 1e-9)[:, None]
def ponerPesos(ob, W, antes):
    for j in range(W.shape[1]):
        vg = ob.vertex_groups[j]; fuera = np.nonzero((W[:, j] <= 1e-4) & (antes[:, j] > 0))[0]
        if len(fuera): vg.remove([int(i) for i in fuera])
        for i in np.nonzero((W[:, j] > 1e-4) & (np.abs(W[:, j] - antes[:, j]) > 1e-6))[0]: vg.add([int(i)], float(W[i, j]), 'REPLACE')
_W0 = leerPesos(me); _W = _W0.copy(); _sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); _y = co[:, 1] - hip
# la cintura es de la pelvis: el muslo deja de tirar de ella por encima de la ingle (al agacharse la cinturilla se torcía)
_n = {g.name.split(':')[-1]: g.index for g in me.vertex_groups}; _c = (json.load(open('ropa.json')) if os.path.exists('ropa.json') else {}).get('pelvis', [-0.01, 0.11])
_f = _sm((_y - _c[0]) / (_c[1] - _c[0])) * (np.abs(co[:, 0]) < 0.3)
for k in ('LeftUpLeg', 'RightUpLeg'): _q = _W[:, _n[k]] * _f; _W[:, _n[k]] -= _q; _W[:, _n['Hips']] += _q
_z = _sm((_y + 0.02) / 0.05) * (1 - _sm((_y - 0.24) / 0.08)) * (1 - _sm((np.abs(co[:, 0]) - 0.2) / 0.04))
_ed = np.array([e.vertices[:] for e in me.data.edges]); from scipy.sparse import csr_matrix, diags
_A = csr_matrix((np.ones(2 * len(_ed)), (np.r_[_ed[:, 0], _ed[:, 1]], np.r_[_ed[:, 1], _ed[:, 0]])), shape=(len(co), len(co))); _A = diags(1 / np.maximum(_A.sum(1).A1, 1)) @ _A
for _ in range(int(os.environ.get('IT_CINTURA', 24))): _W = _W + (0.5 * _z)[:, None] * (_A @ _W - _W)
# v253: el talón es del pie. El reparto automático le daba casi la mitad a la pantorrilla y, con el pie hacia arriba (abdominales, remo
# invertido), el talón salía en punta: por debajo del tobillo la pantorrilla deja de tirar, con una franja suave alrededor de la articulación
_zt = np.zeros(len(co))
for k in ('Left', 'Right'):
    _tb = cuerpo(cab('Foot', k)); _lado = np.sign(co[:, 0]) == np.sign(_tb[0]); _dy = co[:, 1] - _tb[1]
    _tope = np.where(_lado, _sm((_dy + 0.03) / 0.09), 1.0); _p = _W[:, _n[k + 'Leg']]; _q = np.maximum(0, _p - _tope); _W[:, _n[k + 'Leg']] -= _q; _W[:, _n[k + 'Foot']] += _q
    _zt = np.maximum(_zt, _lado * _sm((_dy + 0.07) / 0.03) * (1 - _sm((_dy - 0.05) / 0.04)))
for _ in range(int(os.environ.get('IT_TALON', 6))): _W = _W + (0.5 * _zt)[:, None] * (_A @ _W - _W)
_W = cuatro(_W); ponerPesos(me, _W, _W0); print('pesos: cintura', int((_z > .01).sum()), 'con más de 4 huesos', int(((_W0 > 0).sum(1) > 4).sum()))
if os.path.exists('ropa.json'): exec(open('__S__/av4/ropa.py').read())
if bpy.data.objects.get('Ropa'): _r = bpy.data.objects['Ropa']; _w = leerPesos(_r); ponerPesos(_r, cuatro(_w), _w)
# v253: planta del pie. A los dos lados de la costura UV las normales guardadas no coincidían y en el talón salía una muesca triangular:
# de la bola del pie hacia atrás se usan las de la forma, soldadas por posición y suavizadas
_ym = co[:, 1].min(); _tz = cuerpo(cab('Foot', 'Left'))[2]
_ws = (1 - _sm((co[:, 1] - _ym - 0.015) / 0.035)) * (1 - _sm((co[:, 2] - _tz - 0.06) / 0.04))
_, _iv = np.unique(np.round(np.array([v.co[:] for v in me.data.vertices]), 5), axis=0, return_inverse=True); _iv = np.asarray(_iv).ravel()
_ng = _iv.max() + 1; _vn = np.array([v.vector[:] for v in me.data.vertex_normals]); _nz = lambda M: M / (np.linalg.norm(M, axis=1)[:, None] + 1e-9)
_N = np.zeros((_ng, 3)); np.add.at(_N, _iv, _vn); _N = _nz(_N); _wg = np.zeros(_ng); np.maximum.at(_wg, _iv, _ws)
_eg = np.unique(np.sort(_iv[_ed], axis=1), axis=0); _eg = _eg[_eg[:, 0] != _eg[:, 1]]
_AG = csr_matrix((np.ones(2 * len(_eg)), (np.r_[_eg[:, 0], _eg[:, 1]], np.r_[_eg[:, 1], _eg[:, 0]])), shape=(_ng, _ng)); _AG = diags(1 / np.maximum(_AG.sum(1).A1, 1)) @ _AG
for _ in range(int(os.environ.get('IT_PLANTA', 25))): _N = _nz(_N + (0.6 * _wg)[:, None] * (_AG @ _N - _N))
_lv = np.zeros(len(me.data.loops), np.int64); me.data.loops.foreach_get('vertex_index', _lv)
_cn = np.array([c.vector[:] for c in me.data.corner_normals]); _kk = _ws[_lv][:, None]; _cn = _nz(_cn * (1 - _kk) + _N[_iv[_lv]] * _kk)
me.data.normals_split_custom_set([tuple(c) for c in _cn]); me.data.update(); print('pesos: planta lisa', int((_ws > .01).sum()))
acciones = [a for a in bpy.data.actions]
# 1) avatar sin animaciones
bpy.ops.export_scene.gltf(filepath=SAL_AV, export_format='GLB', export_animations=False, export_attributes=True, export_skins=True,
                          export_yup=True, export_apply=False, export_extras=True, export_morph=True, export_morph_normal=True)
# 2) clips sin malla (mismo esqueleto): uno por acción
bpy.data.objects.remove(me)
if bpy.data.objects.get('Ropa'): bpy.data.objects.remove(bpy.data.objects['Ropa'])
if acciones:
    bpy.ops.export_scene.gltf(filepath=SAL_CL, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
                              export_force_sampling=True, export_frame_step=1, export_yup=True, export_def_bones=True)
print('listo', len(acciones), 'clips')
