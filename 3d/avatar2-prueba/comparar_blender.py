# LODE · prueba avatar 2 · comparación en Blender (sin navegador): el avatar actual y el nuevo, lado a lado, haciendo una
# versión simplificada del ejercicio (poses clave interpoladas, no las specs de la app) con los músculos foco encendidos.
# Uso: python -I comparar_blender.py <actual.glb> <nuevo.glb> <carpeta> <ejercicio> [cuadros] [muestras]
import sys, math, os
import bpy
from mathutils import Vector, Matrix
A_GLB, B_GLB, OUT, EJ = sys.argv[1:5]
NF = int(sys.argv[5]) if len(sys.argv) > 5 else 36; SAMP = int(sys.argv[6]) if len(sys.argv) > 6 else 24
IDS = ["", "pecho_sup", "pecho_med", "pecho_inf", "delt_ant", "delt_lat", "delt_post", "trap_sup", "trap_med", "dorsal", "romboides",
       "biceps", "triceps", "antebrazo", "abs_sup", "abs_inf", "oblicuos", "gluteos", "cuadriceps", "isquios", "aductores", "pantorrillas"]
V = lambda x, y, z: Vector((x, y, z)).normalized()
# direcciones del hueso (lado izquierdo; el derecho se refleja en x), en coordenadas del cuerpo de Blender: +x izquierda, -y adelante, +z arriba
EJS = {
    'remoPoleaBaja': dict(focos=['dorsal'], sentado=True,
        ini={'Arm': V(.12, -.95, -.3), 'ForeArm': V(0, -1, -.25), 'UpLeg': V(.08, -1, -.12), 'Leg': V(.03, -1, -.45)},
        fin={'Arm': V(.25, .75, -.6), 'ForeArm': V(-.1, -1, 0), 'UpLeg': V(.08, -1, -.12), 'Leg': V(.03, -1, -.45)},
        cam=(Vector((2.2, 3.3, 1.9)), Vector((0, 0, 0.75)))),
    'facePull': dict(focos=['delt_post'],
        ini={'Arm': V(.15, -1, .15), 'ForeArm': V(.05, -1, .12)},
        fin={'Arm': V(1, .3, .1), 'ForeArm': V(.15, -.1, 1)},
        cam=(Vector((1.6, 3.8, 2.0)), Vector((0, 0, 1.25)))),
    'pressBanca': dict(focos=['pecho_med', 'pecho_inf'], banco=True,
        ini={'Arm': V(.9, .3, .05), 'ForeArm': V(.05, -1, .05), 'UpLeg': V(.12, .3, -1), 'Leg': V(.05, 1, -.25)},
        fin={'Arm': V(.3, -1, .05), 'ForeArm': V(.05, -1, 0), 'UpLeg': V(.12, .3, -1), 'Leg': V(.05, 1, -.25)},
        cam=(Vector((0.0, -2.2, 3.3)), Vector((0, 1.15, 0.5))), sep=0.85),
}
E = EJS[EJ]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def importar(glb, nombre):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    arm = [o for o in nuevos if o.type == 'ARMATURE'][0]
    malla = [o for o in nuevos if o.type == 'MESH' and o.data.attributes.get('_MUSCULO')][0]
    for o in nuevos:
        if o.type == 'MESH' and o is not malla: bpy.data.objects.remove(o)
    raiz = bpy.data.objects.new('raiz_' + nombre, None); sc.collection.objects.link(raiz)
    top = arm
    while top.parent: top = top.parent
    top.parent = raiz
    return raiz, arm, malla

ROJO = (1.0, 0.24, 0.11)
RAIZ_INFO = None
def material(malla, fibra_nueva):
    nm_img = None
    for m in malla.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and any(l.to_node.type == 'NORMAL_MAP' for l in n.outputs[0].links): nm_img = n.image
    mat = bpy.data.materials.new('lode_' + malla.name); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; Lk = nt.links.new
    bs = N['Principled BSDF']; bs.inputs['Roughness'].default_value = 0.45
    if nm_img:
        nm_img.colorspace_settings.name = 'Non-Color'
        tx = N.new('ShaderNodeTexImage'); tx.image = nm_img
        nmap = N.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = 1.6
        Lk(tx.outputs['Color'], nmap.inputs['Color']); Lk(nmap.outputs['Normal'], bs.inputs['Normal'])
    at = lambda n: (lambda a: (setattr(a, 'attribute_name', n), a)[1])(N.new('ShaderNodeAttribute'))
    mus, fib, sho = at('_MUSCULO'), at('_FIBRA'), at('_SHORT')
    def op(o, a, b=None, c=None):
        m = N.new('ShaderNodeMath'); m.operation = o
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if isinstance(x, (int, float)): m.inputs[i].default_value = x
            else: Lk(x, m.inputs[i])
        return m.outputs[0]
    # máscara de los músculos foco
    import numpy as np
    mv = np.zeros(len(malla.data.vertices), np.float32); malla.data.attributes['_MUSCULO'].data.foreach_get('value', mv)
    km = np.isin(np.rint(mv).astype(int), [IDS.index(f) for f in E['focos']]).astype(np.float32)
    ak = malla.data.attributes.new('_K', 'FLOAT', 'POINT'); ak.data.foreach_set('value', km)
    k = at('_K').outputs['Fac']
    pul = N.new('ShaderNodeValue'); pul.name = 'pulso'; pul.outputs[0].default_value = 0.6
    enS = op('GREATER_THAN', sho.outputs['Fac'], 0.0)
    kk = op('MULTIPLY', k, op('SUBTRACT', 1.0, enS))
    # estrías
    frec = 55.0 if not fibra_nueva else 120.0
    s = op('SINE', op('MULTIPLY', fib.outputs['Fac'], 6.2831 * frec))
    s = op('ADD', op('MULTIPLY', s, 0.5), 0.5)
    lo_, hi_ = (0.6, 1.0) if not fibra_nueva else (0.72, 1.0)
    f_ = op('SMOOTHSTEP' if hasattr(bpy.types, 'ShaderNodeMath') else 'SMOOTH_MIN', s) if False else None
    f_ = op('MAP_RANGE' if False else 'SUBTRACT', s, lo_); f_ = op('DIVIDE', f_, hi_ - lo_); f_ = op('MAXIMUM', op('MINIMUM', f_, 1.0), 0.0)
    f_ = op('MULTIPLY', f_, f_)
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35
    rim = op('POWER', lw.outputs['Facing'], 2.2)
    # emisión = (rojo + núcleo rosado en las estrías + borde) * k * pulso
    def rgb(c):
        n = N.new('ShaderNodeRGB'); n.outputs[0].default_value = (*c, 1); return n.outputs[0]
    mixc = N.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'ADD'; mixc.clamp_result = False
    if not fibra_nueva:
        base_e, fibra_c, rim_c, kb = rgb((0.95 * ROJO[0], 0.95 * ROJO[1], 0.95 * ROJO[2])), (1.0, 0.37, 0.45), (1, .72, .92), 2.1
    else:  # propuesta: base roja oscura, estrías rojas brillantes finas, sin halo rosado
        base_e, fibra_c, rim_c, kb = rgb((0.35, 0.03, 0.02)), (1.0, 0.16, 0.06), (1.0, 0.25, 0.12), 2.4
    cf = N.new('ShaderNodeMix'); cf.data_type = 'RGBA'; cf.blend_type = 'MULTIPLY'; cf.inputs['Factor'].default_value = 1
    cf.inputs[6].default_value = (*fibra_c, 1); Lk(f_, cf.inputs[7]) if False else None
    sep = N.new('ShaderNodeCombineColor'); Lk(f_, sep.inputs[0]); Lk(f_, sep.inputs[1]); Lk(f_, sep.inputs[2])
    Lk(sep.outputs[0], cf.inputs[7])
    cr = N.new('ShaderNodeMix'); cr.data_type = 'RGBA'; cr.blend_type = 'MULTIPLY'; cr.inputs['Factor'].default_value = 1
    cr.inputs[6].default_value = (*rim_c, 1)
    sr = N.new('ShaderNodeCombineColor'); rr = op('MULTIPLY', rim, 2.2 if not fibra_nueva else 0.9)
    Lk(rr, sr.inputs[0]); Lk(rr, sr.inputs[1]); Lk(rr, sr.inputs[2]); Lk(sr.outputs[0], cr.inputs[7])
    a1 = N.new('ShaderNodeMix'); a1.data_type = 'RGBA'; a1.blend_type = 'ADD'; a1.inputs['Factor'].default_value = 1
    Lk(base_e, a1.inputs[6]); Lk(cf.outputs[2], a1.inputs[7])
    a2 = N.new('ShaderNodeMix'); a2.data_type = 'RGBA'; a2.blend_type = 'ADD'; a2.inputs['Factor'].default_value = 1
    Lk(a1.outputs[2], a2.inputs[6]); Lk(cr.outputs[2], a2.inputs[7])
    Lk(a2.outputs[2], bs.inputs['Emission Color'])
    Lk(op('MULTIPLY', op('MULTIPLY', kk, pul.outputs[0]), kb), bs.inputs['Emission Strength'])
    # color base: piel satinada gris, short negro, músculo activo oscurecido hacia el rojo
    piel = N.new('ShaderNodeMix'); piel.data_type = 'RGBA'
    piel.inputs[6].default_value = (0.66, 0.67, 0.7, 1); piel.inputs[7].default_value = (0.012, 0.012, 0.014, 1); Lk(enS, piel.inputs['Factor'])
    act = N.new('ShaderNodeMix'); act.data_type = 'RGBA'
    Lk(piel.outputs[2], act.inputs[6]); act.inputs[7].default_value = (0.25 * ROJO[0], 0.25 * ROJO[1], 0.25 * ROJO[2], 1)
    Lk(op('MULTIPLY', kk, 0.8), act.inputs['Factor'])
    Lk(act.outputs[2], bs.inputs['Base Color'])
    Lk(op('ADD', op('MULTIPLY', enS, 0.41), 0.45), bs.inputs['Roughness'])
    malla.data.materials.clear(); malla.data.materials.append(mat)
    return pul

A = importar(A_GLB, 'A'); B = importar(B_GLB, 'B')
SEP = E.get('sep', 0.62)
A[0].location.x = -SEP; B[0].location.x = SEP
pulsos = [material(A[2], False), material(B[2], True)]
for raiz, arm, malla in (A, B):
    if E.get('sentado'): raiz.location.z = -0.48
    if E.get('banco'): raiz.rotation_euler.x = -math.pi / 2; raiz.location.z = 0.58; raiz.location.y = -0.05

def cubo(nombre, size, loc, color):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = nombre; o.scale = size
    m = bpy.data.materials.new(nombre); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    o.data.materials.append(m); return o
cubo('suelo', (8, 8, 0.02), (0, 0, -0.01), (0.03, 0.032, 0.036))
for x in (-SEP, SEP):
    if E.get('sentado'): cubo('asiento', (0.32, 0.4, 0.44), (x, 0.05, 0.22), (0.05, 0.05, 0.06))
    if E.get('banco'): cubo('banco', (0.3, 1.15, 0.45), (x, 1.25, 0.225), (0.05, 0.05, 0.06))
barras = []
if E.get('banco'):
    for x in (-SEP, SEP):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.014, depth=1.5, rotation=(0, math.pi / 2, 0)); bb = bpy.context.object
        mb = bpy.data.materials.new('barra'); mb.use_nodes = True; p = mb.node_tree.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (0.6, 0.6, 0.62, 1); p.inputs['Metallic'].default_value = 1; p.inputs['Roughness'].default_value = 0.3
        bb.data.materials.append(mb)
        for sx in (-0.62, 0.62):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.05, location=(sx, 0, 0), rotation=(0, math.pi / 2, 0)); d = bpy.context.object
            md_ = bpy.data.materials.new('disco'); md_.use_nodes = True; md_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.02, 0.022, 1)
            d.data.materials.append(md_); d['dx'] = sx; d.name = 'disco_%s_%d' % (bb.name, int(sx > 0))
        barras.append(bb)

# luces como la app: principal cálida, dos de contorno azuladas, cielo oscuro
def sol(n, dirv, e, c):
    l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = c; o = bpy.data.objects.new(n, l); sc.collection.objects.link(o)
    o.rotation_euler = (-Vector(dirv)).to_track_quat('-Z', 'Y').to_euler()
sol('key', (1.4, -2.6, 4.2), 2.6, (1, .95, .91)); sol('rim', (-1.6, 3.2, 3.2), 3.0, (.49, .65, 1)); sol('rim2', (2.4, 2.2, 2.4), 1.2, (.61, .75, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.07, 0.075, 0.09, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 38; cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
pos, mira = E['cam']; cam.location = pos; cam.rotation_euler = (mira - pos).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update()
if (cam.matrix_world.inverted() @ A[0].matrix_world.translation).x > 0:  # el actual siempre a la izquierda del cuadro
    A[0].location.x, B[0].location.x = B[0].location.x, A[0].location.x
    for o in bpy.data.objects:
        if o.name.startswith(('asiento', 'banco')): pass
    bpy.context.view_layer.update()
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMP; sc.cycles.use_denoising = True
sc.render.resolution_x = 960; sc.render.resolution_y = 540
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy' if 'AgX - Punchy' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['look'].enum_items] else 'None'

BASE = {}
def poner(arm, dirs):
    if arm.name not in BASE: BASE[arm.name] = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}
    for pb in arm.pose.bones: pb.matrix_basis = BASE[arm.name][pb.name]
    bpy.context.view_layer.update()
    for lado, s in (('Left', 1), ('Right', -1)):
        for b in ('Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg'):
            clave = 'ForeArm' if b == 'Hand' else b
            if clave not in dirs: continue
            d = dirs[clave].copy(); d.x *= s
            pb = arm.pose.bones.get('mixamorig:' + lado + b)
            if not pb: continue
            bpy.context.view_layer.update()
            y = (pb.tail - pb.head).normalized(); cab = pb.head.copy()
            R = y.rotation_difference(d).to_matrix().to_4x4()
            pb.matrix = Matrix.Translation(cab) @ R @ Matrix.Translation(-cab) @ pb.matrix
    bpy.context.view_layer.update()
os.makedirs(OUT, exist_ok=True)
for i in range(NF):
    t = i / NF; q = 0.5 - 0.5 * math.cos(2 * math.pi * t)   # 0 inicio -> 1 contracción -> 0
    dirs = {k: E['ini'][k].slerp(E['fin'][k], q) if hasattr(Vector, 'slerp') else E['ini'][k].lerp(E['fin'][k], q).normalized() for k in E['ini']}
    for (raiz, arm, malla) in (A, B): poner(arm, dirs)
    for p in pulsos: p.outputs[0].default_value = 0.58 + 0.42 * q
    for bb, (raiz, arm, malla) in zip(barras, (A, B)):
        mw = arm.matrix_world
        hs = [mw @ arm.pose.bones['mixamorig:%sHand' % l].tail for l in ('Left', 'Right')]
        bb.location = (hs[0] + hs[1]) / 2 + Vector((0, 0, -0.01))
        for d in bpy.data.objects:
            if d.name.startswith('disco_%s_' % bb.name): d.location = bb.location + Vector((d['dx'], 0, 0))
    sc.render.filepath = os.path.join(OUT, '%04d.png' % i)
    bpy.ops.render.render(write_still=True)
    print('cuadro', i, flush=True)
