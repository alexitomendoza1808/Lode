# Crea el humano masculino de MakeHuman (MPFB2, CC0) con el rig de Mixamo, en T-pose, y lo guarda en .blend
# Uso: python -I humano.py - <salida.blend>   (MPFB2 instalado como extensión: ~/.config/blender/5.3/extensions/user_default/mpfb)
import sys, importlib, math
src, salida = sys.argv[1], sys.argv[2]
import bpy, addon_utils
bpy.ops.wm.read_factory_settings(use_empty=True)
print('enable', addon_utils.enable('bl_ext.user_default.mpfb', default_set=True))
def dyn(pkg, key):
    for m in list(sys.modules):
        if m.endswith(pkg):
            return getattr(importlib.import_module(m), key)
    raise ValueError(pkg)
HS = dyn('mpfb.services.humanservice', 'HumanService')
TS = dyn('mpfb.services.targetservice', 'TargetService')
HOP = dyn('mpfb.entities.objectproperties', 'HumanObjectProperties')

h = HS.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True)
for k, v in dict(gender=1.0, age=0.5, muscle=1.0, weight=0.5, height=0.55, proportions=1.0,
                 african=0.2, asian=0.2, caucasian=0.6).items():
    HOP.set_value(k, v, entity_reference=h)
TS.reapply_macro_details(h)
import os
LS = dyn('mpfb.services.locationservice', 'LocationService')
troot = LS.get_mpfb_data('targets')
EXTRA = {'torso/torso-vshape-incr': 0.6, 'torso/torso-muscle-dorsi-incr': 0.6, 'torso/torso-muscle-pectoral-incr': 0.6,
         'torso/measure-shoulder-dist-incr': 0.35, 'torso/measure-waist-circ-decr': 0.3, 'neck/neck-scale-horiz-incr': 0.3}
for lado in 'lr':
    EXTRA.update({'arms/%s-upperarm-muscle-incr' % lado: 0.6, 'arms/%s-upperarm-shoulder-muscle-incr' % lado: 0.6,
                  'arms/%s-lowerarm-muscle-incr' % lado: 0.4, 'legs/%s-upperleg-muscle-incr' % lado: 0.5, 'legs/%s-lowerleg-muscle-incr' % lado: 0.4})
for k, w in EXTRA.items():
    TS.load_target(h, os.path.join(troot, k + '.target.gz'), weight=w)
rig = HS.add_builtin_rig(h, 'mixamo', import_weights=True)
print('rig', rig.name, len(rig.data.bones))
# borrar los helpers (ropa / pelo) del basemesh: solo queda el cuerpo
bpy.context.view_layer.objects.active = h
for o in bpy.context.selected_objects: o.select_set(False)
h.select_set(True)
# hornear las formas de MakeHuman a la malla
if h.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
vg = h.vertex_groups.get('body')
if vg:
    idx = vg.index
    borrar = [v.index for v in h.data.vertices if not any(g.group == idx and g.weight > 0.5 for g in v.groups)]
    import bmesh
    bm = bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in borrar], context='VERTS')
    bm.to_mesh(h.data); bm.free()
print('verts', len(h.data.vertices), 'tris', sum(len(p.vertices) - 2 for p in h.data.polygons))
for b in ['mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand', 'mixamorig:Hips', 'mixamorig:Head']:
    bb = rig.data.bones[b]
    print(b, tuple(round(x, 3) for x in rig.matrix_world @ bb.head_local), tuple(round(x, 3) for x in rig.matrix_world @ bb.tail_local))
print('vgroups', [g.name for g in h.vertex_groups][:80])
bpy.ops.wm.save_as_mainfile(filepath=salida)

# ---- ajustes: T-pose (brazos horizontales, palmas abajo) aplicada como reposo, mano hacia los dedos, cabeza lisa
import bmesh
from mathutils import Vector, Matrix
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='POSE')
def alinear(nombre, dirv):
    pb = rig.pose.bones[nombre]
    bpy.context.view_layer.update()
    cab = pb.head.copy(); y = (pb.tail - pb.head).normalized()
    R = y.rotation_difference(dirv).to_matrix().to_4x4()
    pb.matrix = Matrix.Translation(cab) @ R @ Matrix.Translation(-cab) @ pb.matrix
    bpy.context.view_layer.update()
for lado, s_ in (('Left', 1), ('Right', -1)):
    d = Vector((s_, 0, 0))
    for b in ('Arm', 'ForeArm', 'Hand'):
        alinear('mixamorig:%s%s' % (lado, b), d)
bpy.ops.object.mode_set(mode='OBJECT')
# hornear la pose en la malla y volverla el reposo
bpy.context.view_layer.objects.active = h
mod = [m for m in h.modifiers if m.type == 'ARMATURE'][0]
for m in list(h.modifiers):
    if m.type == 'MASK': h.modifiers.remove(m)
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
m2 = h.modifiers.new('Armature', 'ARMATURE'); m2.object = rig
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
for lado in ('Left', 'Right'):
    hnd = eb['mixamorig:%sHand' % lado]; mid = eb['mixamorig:%sHandMiddle1' % lado]
    hnd.tail = mid.head
for b in ['mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand']:
    print('T', b, tuple(round(x, 3) for x in eb[b].head), tuple(round(x, 3) for x in eb[b].tail))
bpy.ops.object.mode_set(mode='OBJECT')
gh = h.vertex_groups.get('mixamorig:Head')
wh = {}
for v in h.data.vertices:
    for g in v.groups:
        if g.group == gh.index: wh[v.index] = g.weight
co = [v.co.copy() for v in h.data.vertices]
vec = [[] for _ in co]
for e in h.data.edges:
    a, b = e.vertices; vec[a].append(b); vec[b].append(a)
hc = rig.data.bones['mixamorig:Head'].head_local
def paso(co, lam):
    nuevo = list(co)
    for i, w in wh.items():
        if w < 0.35 or not vec[i]: continue
        cara = 1.0 if co[i].y < hc.y - 0.02 else 0.45   # la cara (al frente, -y) se alisa más que el cráneo
        k = lam * min(1.0, (w - 0.35) * 2.0) * cara
        m = sum((co[j] for j in vec[i]), Vector()) / len(vec[i])
        nuevo[i] = co[i] + (m - co[i]) * k
    return nuevo
for it in range(70):  # Taubin: alisa sin encoger
    co = paso(co, 0.6); co = paso(co, -0.62)
for v, c in zip(h.data.vertices, co): v.co = c
print('verts', len(h.data.vertices))
bpy.ops.wm.save_as_mainfile(filepath=salida)
