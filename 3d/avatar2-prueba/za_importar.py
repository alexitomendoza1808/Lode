# LODE · prueba avatar 2 · importa un FBX de Z-Anatomy (CC BY-SA 4.0) a .blend y lista sus mallas.
import sys, bpy, json
fbx = sys.argv[1]; salida = sys.argv[2]  # salida .blend (y un .json con la lista)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx)
out = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    bb = [o.matrix_world @ __import__('mathutils').Vector(c) for c in o.bound_box]
    mn = [min(v[i] for v in bb) for i in range(3)]; mx = [max(v[i] for v in bb) for i in range(3)]
    out.append({'n': o.name, 'v': len(o.data.vertices), 'mn': [round(x, 3) for x in mn], 'mx': [round(x, 3) for x in mx], 'parent': o.parent.name if o.parent else None})
json.dump(out, open(salida.replace('.blend', '.json'), 'w'), ensure_ascii=False, indent=0)
print('mallas', len(out), 'otros', len([o for o in bpy.data.objects if o.type != 'MESH']))
bpy.ops.wm.save_as_mainfile(filepath=salida)
