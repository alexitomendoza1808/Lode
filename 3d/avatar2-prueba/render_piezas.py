# LODE · prueba avatar 2 · opción 1: render del remo inclinado con polea (vista trasera 3/4) con el maniquí gris y las
# piezas de músculo rojas con fibras. Uso: python -I render_piezas.py <piezas_hi.blend> <salida.png|carpeta> [muestras] [cuadros]
import sys, math, os
import numpy as np
import bpy
from mathutils import Vector, Matrix
SRC, OUT = sys.argv[1], sys.argv[2]; SAMP = int(sys.argv[3]) if len(sys.argv) > 3 else 64; NF = int(sys.argv[4]) if len(sys.argv) > 4 else 1
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
mus = bpy.data.objects['musculos']; cuerpo = [o for o in bpy.data.objects if o.type == 'MESH' and o is not mus][0]
V3 = lambda x, y, z: Vector((x, y, z)).normalized()
def cab(n): return rig.matrix_world @ rig.data.bones['mixamorig:' + n].head_local
hipz = cab('Hips').z

# ---- short (malla del cuerpo): de la cintura a media pierna
md = cuerpo.data
co = np.array([v.co[:] for v in md.vertices])
sho = np.where(np.abs(co[:, 0]) < 0.3, np.minimum(co[:, 2] - (hipz - 0.27), (hipz + 0.04) - co[:, 2]), -1.0).astype(np.float32)  # distancia con signo al borde
at = md.attributes.new('_SH', 'FLOAT', 'POINT'); at.data.foreach_set('value', sho)

# ---- materiales
def nodos(mat):
    mat.use_nodes = True; return mat.node_tree.nodes, mat.node_tree.links.new
def op(N, Lk, o, a, b=None):
    m = N.new('ShaderNodeMath'); m.operation = o
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[i].default_value = x
        else: Lk(x, m.inputs[i])
    return m.outputs[0]
def attr(N, n):
    a = N.new('ShaderNodeAttribute'); a.attribute_name = n; return a.outputs['Fac']
# maniquí
nm_img = None
for m in md.materials:
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE': nm_img = n.image
mb = bpy.data.materials.new('maniqui'); N, Lk = nodos(mb); bs = N['Principled BSDF']
gris = N.new('ShaderNodeMix'); gris.data_type = 'RGBA'
gris.inputs[6].default_value = (0.42, 0.43, 0.46, 1); gris.inputs[7].default_value = (0.012, 0.012, 0.014, 1)
sh_ = op(N, Lk, 'GREATER_THAN', attr(N, '_SH'), 0.0); Lk(sh_, gris.inputs['Factor']); Lk(gris.outputs[2], bs.inputs['Base Color'])
Lk(op(N, Lk, 'ADD', op(N, Lk, 'MULTIPLY', sh_, 0.1), 0.48), bs.inputs['Roughness'])
bs.inputs['Coat Weight'].default_value = 0.0
if nm_img:
    tx = N.new('ShaderNodeTexImage'); tx.image = nm_img; nm_img.colorspace_settings.name = 'Non-Color'
    nmap = N.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = 1.0
    Lk(tx.outputs['Color'], nmap.inputs['Color']); Lk(nmap.outputs['Normal'], bs.inputs['Normal'])
md.materials.clear(); md.materials.append(mb)
# músculo: rojo anaranjado con estrías finas que siguen la fibra, tendones blancos
mm = bpy.data.materials.new('musculo'); N, Lk = nodos(mm); bs = N['Principled BSDF']
fc, tend = attr(N, '_FC'), attr(N, '_TEND')
nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60.0; nz.inputs['Detail'].default_value = 3.0
tc = N.new('ShaderNodeTexCoord'); Lk(tc.outputs['Object'], nz.inputs['Vector'])
fase = op(N, Lk, 'ADD', op(N, Lk, 'MULTIPLY', fc, 2 * math.pi / 0.0028), op(N, Lk, 'MULTIPLY', nz.outputs['Fac'], 5.0))
s = op(N, Lk, 'ADD', op(N, Lk, 'MULTIPLY', op(N, Lk, 'SINE', fase), 0.5), 0.5)
nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 9.0; Lk(tc.outputs['Object'], nz2.inputs['Vector'])
var = op(N, Lk, 'MULTIPLY', nz2.outputs['Fac'], 0.5)
col = N.new('ShaderNodeMix'); col.data_type = 'RGBA'
col.inputs[6].default_value = (0.38, 0.035, 0.015, 1); col.inputs[7].default_value = (1.0, 0.26, 0.1, 1)
Lk(op(N, Lk, 'ADD', op(N, Lk, 'ADD', op(N, Lk, 'MULTIPLY', s, 0.32), var), 0.22), col.inputs['Factor'])
blanco = N.new('ShaderNodeMix'); blanco.data_type = 'RGBA'
Lk(col.outputs[2], blanco.inputs[6]); blanco.inputs[7].default_value = (0.86, 0.82, 0.78, 1); Lk(tend, blanco.inputs['Factor'])
valle = attr(N, '_VALLE')
osc = N.new('ShaderNodeMix'); osc.data_type = 'RGBA'; Lk(blanco.outputs[2], osc.inputs[6]); osc.inputs[7].default_value = (0.22, 0.035, 0.016, 1)
Lk(op(N, Lk, 'POWER', valle, 1.5), osc.inputs['Factor'])
fu = N.new('ShaderNodeMix'); fu.data_type = 'RGBA'; fu.inputs[6].default_value = (0.42, 0.43, 0.46, 1); Lk(osc.outputs[2], fu.inputs[7])
Lk(op(N, Lk, 'POWER', attr(N, '_FUNDE'), 0.7), fu.inputs['Factor'])
Lk(fu.outputs[2], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.38; bs.inputs['Coat Weight'].default_value = 0.25; bs.inputs['Coat Roughness'].default_value = 0.3
bs.inputs['Subsurface Weight'].default_value = 0.12; bs.inputs['Subsurface Radius'].default_value = (0.004, 0.0015, 0.001)
bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.0006
Lk(op(N, Lk, 'MULTIPLY', s, op(N, Lk, 'SUBTRACT', 1.0, tend)), bump.inputs['Height']); Lk(bump.outputs['Normal'], bs.inputs['Normal'])
mus.data.materials.clear(); mus.data.materials.append(mm)
for o in (cuerpo, mus):
    if not any(m.type == 'SUBSURF' for m in o.modifiers):
        s_ = o.modifiers.new('sub', 'SUBSURF'); s_.levels = 0; s_.render_levels = 1 if o is mus else 2

# ---- pose: remo inclinado con polea
POSE_A = {'Hips': V3(0, -.75, .66), 'Spine': V3(0, -.88, .48), 'Spine1': V3(0, -.9, .44), 'Spine2': V3(0, -.9, .44),
          'Neck': V3(0, -.85, .52), 'Head': V3(0, -.62, .78),
          'UpLeg': V3(.06, .2, -1), 'Leg': V3(.02, -.12, -1), 'Arm': V3(.1, -.2, -.97), 'ForeArm': V3(0, -.25, -.97)}   # brazos estirados
POSE_B = dict(POSE_A, Arm=V3(.3, .62, -.72), ForeArm=V3(.06, -.3, -.95))                                            # codos atrás
ORDEN = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'UpLeg', 'Leg', 'Arm', 'ForeArm', 'Hand']
BASE = {pb.name: pb.matrix_basis.copy() for pb in rig.pose.bones}
def poner(d):
    for pb in rig.pose.bones: pb.matrix_basis = BASE[pb.name]
    bpy.context.view_layer.update()
    for b in ORDEN:
        for lado, s in ((('Left', 1), ('Right', -1)) if b in ('UpLeg', 'Leg', 'Arm', 'ForeArm', 'Hand') else (('', 1),)):
            clave = 'ForeArm' if b == 'Hand' else b
            dv = d[clave].copy(); dv.x *= s
            pb = rig.pose.bones['mixamorig:' + lado + b]
            bpy.context.view_layer.update()
            y = (pb.tail - pb.head).normalized(); c = pb.head.copy()
            pb.matrix = Matrix.Translation(c) @ y.rotation_difference(dv).to_matrix().to_4x4() @ Matrix.Translation(-c) @ pb.matrix
    bpy.context.view_layer.update()

# ---- escena
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.004, 0.004, 0.005, 1)
def area(nombre, pos, mira, e, tam, col=(1, 1, 1)):
    l = bpy.data.lights.new(nombre, 'AREA'); l.energy = e; l.size = tam; l.color = col
    o = bpy.data.objects.new(nombre, l); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(mira) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
area('clave', (1.2, 1.3, 3.0), (0, 0.1, 1.1), 150, 1.6, (1, 0.97, 0.94))
area('contra', (-1.7, 0.6, 1.7), (0, 0, 1.15), 170, 1.0, (0.85, 0.9, 1.0))
area('relleno', (1.6, 0.2, 1.0), (0, 0, 1.0), 25, 1.2)
pm = bpy.data.materials.new('suelo'); N, Lk = nodos(pm); N['Principled BSDF'].inputs['Base Color'].default_value = (0.006, 0.006, 0.007, 1)
N['Principled BSDF'].inputs['Roughness'].default_value = 0.5
bpy.ops.mesh.primitive_plane_add(size=20); suelo = bpy.context.object; suelo.data.materials.append(pm)
metal = bpy.data.materials.new('metal'); N, Lk = nodos(metal); p = N['Principled BSDF']
p.inputs['Base Color'].default_value = (0.55, 0.56, 0.58, 1); p.inputs['Metallic'].default_value = 1; p.inputs['Roughness'].default_value = 0.28
bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.35, -1.25, 1.1)); col_ = bpy.context.object; col_.scale = (0.12, 0.12, 2.2); col_.data.materials.append(metal)
bpy.ops.mesh.primitive_cylinder_add(radius=0.004, depth=1); cable = bpy.context.object; cable.data.materials.append(metal)
bpy.ops.mesh.primitive_cylinder_add(radius=0.011, depth=0.2); cuerda = bpy.context.object
cm = bpy.data.materials.new('cuerda'); N, Lk = nodos(cm); N['Principled BSDF'].inputs['Base Color'].default_value = (0.05, 0.05, 0.055, 1); cuerda.data.materials.append(cm)
POLEA = Vector((-0.02, -1.15, 0.35))
def cilindro(o, a, b):
    o.location = (a + b) / 2; d = b - a; o.scale = (1, 1, d.length) if o is cable else (1, 1, d.length / 0.2)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()

cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 62
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMP; sc.cycles.use_denoising = True
sc.render.resolution_x = 1250; sc.render.resolution_y = 1000
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -1.6

def cuadro(q, ruta):
    d = {k: POSE_A[k].slerp(POSE_B[k], q) if k in ('Arm', 'ForeArm') else POSE_A[k] for k in POSE_A}
    poner(d)
    dg = bpy.context.evaluated_depsgraph_get(); ev = cuerpo.evaluated_get(dg)
    zmin = min((cuerpo.matrix_world @ v.co).z for v in ev.data.vertices)
    rig.location.z -= zmin; bpy.context.view_layer.update()
    mw = rig.matrix_world
    hs = [mw @ rig.pose.bones['mixamorig:%sHand' % l].tail for l in ('Left', 'Right')]
    cuerda_a, cuerda_b = hs[1] + Vector((0, 0, -0.03)), hs[0] + Vector((0, 0, -0.03))
    cilindro(cuerda, cuerda_a, cuerda_b); cilindro(cable, (cuerda_a + cuerda_b) / 2, POLEA)
    pecho = mw @ rig.pose.bones['mixamorig:Spine2'].head
    cam.location = pecho + Vector((0.95, 1.7, 0.8)); cam.rotation_euler = (pecho + Vector((0.02, 0.05, -0.2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = ruta; bpy.ops.render.render(write_still=True)
    rig.location.z = 0

if NF == 1: cuadro(0.85, OUT)
else:
    os.makedirs(OUT, exist_ok=True)
    for i in range(NF):
        q = 0.5 - 0.5 * math.cos(2 * math.pi * i / NF); cuadro(q, os.path.join(OUT, '%04d.png' % i)); print('cuadro', i, flush=True)
