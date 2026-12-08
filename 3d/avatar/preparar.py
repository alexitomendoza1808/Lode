# LODE · prepara un avatar con rig de Mixamo para la vista 3D (Blender 5.x en modo sin ventana, módulo bpy).
# Uso: python preparar.py <avatar.config.json> <musculos.config.json> <fuente.glb|fbx (sin meshopt)> <salida_avatar.glb> <salida_clips.glb>
# Hace: limpia la escena, pinta las zonas de músculo (_MUSCULO), la coordenada de las estrías (_FIBRA) y el borde del
# short (_SHORT) por vértice según musculos.config.json, y exporta el avatar sin animaciones y los clips sin malla.
import bpy, sys, json, math
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
CFG = json.load(open(args[0])); MUS = json.load(open(args[1])); FUENTE, SAL_AV, SAL_CL = args[2], args[3], args[4]
P = CFG.get('prefijoHuesos', 'mixamorig:'); HN = CFG['huesos']
bpy.ops.wm.read_factory_settings(use_empty=True)
if FUENTE.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=FUENTE, automatic_bone_orientation=False)
else: bpy.ops.import_scene.gltf(filepath=FUENTE)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
mallas = [o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
for o in list(bpy.data.objects):  # fuera todo lo que no sea el esqueleto o la malla con skin
    if o is not arm and o not in mallas: bpy.data.objects.remove(o)
me = mallas[0]
if arm.animation_data: arm.animation_data.action = None
arm.data.pose_position = 'REST'
bpy.context.view_layer.update()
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
print('vértices por músculo', {IDS[k]: int((mus == k).sum()) for k in range(len(IDS)) if (mus == k).sum()})
md = me.data
def attr(nombre, arr):
    at = md.attributes.get(nombre) or md.attributes.new(nombre, 'FLOAT', 'POINT')
    at.data.foreach_set('value', arr.astype(np.float32))
attr('_MUSCULO', mus); attr('_FIBRA', fib); attr('_SHORT', sho)
# material: solo el mapa normal (color, brillo y glow los pone el motor)
for m in md.materials:
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    for n in list(nt.nodes):
        if n.type == 'TEX_IMAGE' and not any(l.to_node.type == 'NORMAL_MAP' for l in n.outputs[0].links): nt.nodes.remove(n)
    if b: b.inputs['Base Color'].default_value = (0.75, 0.76, 0.78, 1); b.inputs['Roughness'].default_value = 0.5
acciones = [a for a in bpy.data.actions]
# 1) avatar sin animaciones
bpy.ops.export_scene.gltf(filepath=SAL_AV, export_format='GLB', export_animations=False, export_attributes=True, export_skins=True,
                          export_yup=True, export_apply=False, export_extras=False, export_morph=False)
# 2) clips sin malla (mismo esqueleto): uno por acción
bpy.data.objects.remove(me)
if acciones:
    bpy.ops.export_scene.gltf(filepath=SAL_CL, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
                              export_force_sampling=True, export_frame_step=1, export_yup=True, export_def_bones=True)
print('listo', len(acciones), 'clips')
