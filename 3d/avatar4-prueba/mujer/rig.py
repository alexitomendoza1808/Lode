# Esqueleto estilo Mixamo (nombres mixamorig:) ajustado al avatar 4, pesos automáticos y pose T aplicada como reposo.
import bpy, os, numpy as np
from mathutils import Vector, Matrix
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('bajo.blend'))
sc = bpy.context.scene; me = bpy.data.objects['Cuerpo']
hi = bpy.data.objects['Alto']
P = 'mixamorig:'
C = {  # mujer (ren752): (cabeza, cola) del lado izquierdo (+x); el derecho es el espejo. -y = delante; suelo en z = -0.046
 'Hips': ((0, 0.02, 0.92), (0, 0.025, 1.02)), 'Spine': ((0, 0.025, 1.02), (0, 0.03, 1.12)), 'Spine1': ((0, 0.03, 1.12), (0, 0.035, 1.24)),
 'Spine2': ((0, 0.035, 1.24), (0, 0.04, 1.47)), 'Neck': ((0, 0.04, 1.47), (0, 0.035, 1.57)), 'Head': ((0, 0.035, 1.57), (0, 0.025, 1.76)),
 'LeftShoulder': ((0.035, 0.03, 1.44), (0.158, 0.055, 1.385)), 'LeftArm': ((0.158, 0.055, 1.385), (0.266, 0.05, 1.19)),
 'LeftForeArm': ((0.266, 0.05, 1.19), (0.36, 0.003, 1.035)), 'LeftHand': ((0.36, 0.003, 1.035), (0.395, -0.02, 0.955)),
 'LeftHandIndex1': ((0.398, -0.03, 0.952), (0.406, -0.036, 0.92)), 'LeftHandIndex2': ((0.406, -0.036, 0.92), (0.412, -0.037, 0.895)),
 'LeftHandIndex3': ((0.412, -0.037, 0.895), (0.418, -0.034, 0.872)),
 'LeftUpLeg': ((0.092, 0.02, 0.88), (0.091, 0.058, 0.495)), 'LeftLeg': ((0.091, 0.058, 0.495), (0.088, 0.08, 0.115)),
 'LeftFoot': ((0.088, 0.08, 0.115), (0.095, 0.005, -0.022)), 'LeftToeBase': ((0.095, 0.005, -0.022), (0.097, -0.05, -0.034)),
}
PADRE = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'Shoulder': 'Spine2', 'Arm': 'Shoulder',
         'ForeArm': 'Arm', 'Hand': 'ForeArm', 'HandIndex1': 'Hand', 'HandIndex2': 'HandIndex1', 'HandIndex3': 'HandIndex2',
         'UpLeg': 'Hips', 'Leg': 'UpLeg', 'Foot': 'Leg', 'ToeBase': 'Foot'}
J = {}
for k, (h, t) in C.items():
    J[k] = (h, t)
    if k.startswith('Left'): J['Right' + k[4:]] = ((-h[0], h[1], h[2]), (-t[0], t[1], t[2]))
ad = bpy.data.armatures.new('Armature'); arm = bpy.data.objects.new('Armature', ad); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for k, (h, t) in J.items():
    b = ad.edit_bones.new(P + k); b.head = h; b.tail = t; b.roll = 0
    b.use_deform = 'HandIndex' not in k
for k in J:
    base = k.replace('Left', '').replace('Right', ''); lado = k[:4] if k.startswith('Left') else ('Right' if k.startswith('Right') else '')
    p = PADRE.get(base)
    if p:
        pn = (lado + p) if p not in ('Hips', 'Spine', 'Spine1', 'Spine2') else p
        ad.edit_bones[P + k].parent = ad.edit_bones[P + pn]
        ad.edit_bones[P + k].use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
# pesos automáticos
for o in sc.objects: o.select_set(o in (me, arm))
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
sin = sum(1 for v in me.data.vertices if not any(g.weight > 0.01 for g in v.groups))
print('vértices sin peso', sin)
for g in me.vertex_groups: hi.vertex_groups.new(name=g.name)
dt = hi.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = me; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = hi; bpy.ops.object.modifier_apply(modifier='dt')
ah = hi.modifiers.new('Armature', 'ARMATURE'); ah.object = arm
# ---- pose T: brazo, antebrazo, mano y dedo índice hacia ±X, palma hacia abajo
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
def girar(pb, q, piv):
    M = Matrix.Translation(piv) @ q.to_matrix().to_4x4() @ Matrix.Translation(-piv)
    pb.matrix = arm.matrix_world.inverted() @ M @ arm.matrix_world @ pb.matrix
    bpy.context.view_layer.update()
for lado, s in (('Left', 1), ('Right', -1)):
    for k in ('Arm', 'ForeArm', 'Hand', 'HandIndex1', 'HandIndex2', 'HandIndex3'):
        pb = arm.pose.bones[P + lado + k]
        h = arm.matrix_world @ pb.head; t = arm.matrix_world @ pb.tail
        q = (t - h).normalized().rotation_difference(Vector((s, 0, 0)))
        girar(pb, q, h)
    from mathutils import Quaternion as Qf
    PIE = float(os.environ.get('PIE', 34))
    pb = arm.pose.bones[P + lado + 'Foot']; h = arm.matrix_world @ pb.head
    girar(pb, Qf((1, 0, 0), -np.radians(PIE)), h)   # la punta sube (hacia -y y arriba): planta plana
    pb = arm.pose.bones[P + lado + 'ToeBase']; h = arm.matrix_world @ pb.head
    girar(pb, Qf((1, 0, 0), np.radians(PIE * 0.9)), h)  # los dedos vuelven a apoyarse
bpy.ops.object.mode_set(mode='OBJECT')
# palma exactamente hacia abajo: eje menor de los vértices de la mano (ya en pose) alineado con -Z girando la mano sobre su eje
dg = bpy.context.evaluated_depsgraph_get(); ev = me.evaluated_get(dg); vm = ev.to_mesh()
Pv = np.array([me.matrix_world @ v.co for v in vm.vertices]); ev.to_mesh_clear()
G = {g.index: g.name for g in me.vertex_groups}
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
for lado, s in (('Left', 1), ('Right', -1)):
    gi = [i for i, n in G.items() if n == P + lado + 'Hand'][0]
    idx = [v.index for v in me.data.vertices if any(g.group == gi and g.weight > 0.6 for g in v.groups)]
    X = Pv[idx] - Pv[idx].mean(0); u, sv, vt = np.linalg.svd(X, full_matrices=False); n = vt[2]
    n = n - np.array([1, 0, 0]) * n[0]; n /= np.linalg.norm(n)
    if n[2] > 0: n = -n
    ang = np.arctan2(-n[1], -n[2])  # giro sobre X que lleva n a (0,0,-1)
    print(lado, 'normal palma', np.round(n, 3), 'giro', round(np.degrees(ang), 1))
    pb = arm.pose.bones[P + lado + 'Hand']; h = arm.matrix_world @ pb.head
    from mathutils import Quaternion
    girar(pb, Quaternion((1, 0, 0), float(ang)), h)
bpy.ops.object.mode_set(mode='OBJECT')
# aplicar la pose como reposo
for ob in (hi,):
    bpy.context.view_layer.objects.active = ob
    mod = [m for m in ob.modifiers if m.type == 'ARMATURE'][0]
    bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
print('lista; mano L', [round(x, 3) for x in arm.data.bones[P + 'LeftHand'].head_local], [round(x, 3) for x in arm.data.bones[P + 'LeftHandIndex3'].tail_local])
# axilas: suavizado Taubin local (los hilos de piel estirada desaparecen)
md = hi.data; n = len(md.vertices)
co = np.empty(n * 3, np.float32); md.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64)
ed = np.empty(len(md.edges) * 2, np.int32); md.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
w = np.zeros(n)
for sx in (1, -1):
    c = np.array([sx * 0.17, 0.05, 1.33]); d = np.linalg.norm((co - c) * [1.0, 1.0, 0.8], axis=1)
    w = np.maximum(w, np.clip(1 - d / 0.09, 0, 1) ** 0.7)
deg = np.bincount(ed.ravel(), minlength=n).astype(float)
for it in range(60):
    for lam in (0.6, -0.62):
        acc = np.zeros((n, 3)); np.add.at(acc, ed[:, 0], co[ed[:, 1]]); np.add.at(acc, ed[:, 1], co[ed[:, 0]])
        avg = acc / np.maximum(deg, 1)[:, None]
        co += (lam * w)[:, None] * (avg - co)
md.vertices.foreach_set('co', co.astype(np.float32).ravel()); md.update()
print('axilas suavizadas', int((w > 0).sum()), 'vértices')
# nueva malla baja sacada de la escultura ya en pose T, con UV propias, pesos copiados y relieve horneado
bpy.data.objects.remove(me)
me = hi.copy(); me.data = hi.data.copy(); me.name = 'Cuerpo'; sc.collection.objects.link(me)
for m in list(me.modifiers): me.modifiers.remove(m)
bpy.context.view_layer.objects.active = me
for o in sc.objects: o.select_set(o is me)
d = me.modifiers.new('dec', 'DECIMATE'); d.ratio = 36000 / len(hi.data.polygons) / (1 if hi.data.polygons[0].loop_total == 3 else 2); d.use_symmetry = True; d.symmetry_axis = 'X'
bpy.ops.object.modifier_apply(modifier='dec')
for p in me.data.polygons: p.use_smooth = True
print('baja', sum(len(p.vertices) - 2 for p in me.data.polygons), 'triángulos')
while me.data.uv_layers: me.data.uv_layers.remove(me.data.uv_layers[0])
me.data.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, area_weight=0.6); bpy.ops.uv.pack_islands(margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')
for g in list(me.vertex_groups): me.vertex_groups.remove(g)
for g in hi.vertex_groups: me.vertex_groups.new(name=g.name)
dt = me.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = hi; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.ops.object.modifier_apply(modifier='dt')
m2 = me.modifiers.new('Armature', 'ARMATURE'); m2.object = arm; me.parent = arm
RES = 2048
img = bpy.data.images.new('lode_normal', RES, RES, alpha=False); img.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('piel'); mat.use_nodes = True; nt = mat.node_tree; bs = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
me.data.materials.clear(); me.data.materials.append(mat)
for n in nt.nodes: n.select = False
tx.select = True; nt.nodes.active = tx
hi.data.materials.clear(); hi.data.materials.append(bpy.data.materials.new('alto'))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.margin = 12
for o in sc.objects: o.select_set(o in (hi, me))
bpy.context.view_layer.objects.active = me
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', use_selected_to_active=True, cage_extrusion=0.008, max_ray_distance=0.03)
img.filepath_raw = os.path.abspath('normal.png'); img.file_format = 'PNG'; img.save(); img.pack()
hi.hide_render = True; hi.modifiers.clear() if False else None
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('rig.blend'))
