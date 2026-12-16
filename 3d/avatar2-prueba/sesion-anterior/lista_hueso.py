import bpy, json
bpy.ops.wm.open_mainfile(filepath='dl/za/Z-Anatomy/Startup.blend', load_ui=False)
import re
for c in bpy.data.collections:
    if 'Skeletal' in c.name:
        for o in c.all_objects:
            if o.type=='MESH' and re.search(r'(Humerus|Femur|Radius|Ulna|Tibia|Fibula|Sternum|Manubrium|Clavicle|Scapula|Hip bone|Coxal|Sacrum|vertebra|Skull|Calcaneus|Patella|Frontal bone|Occipital)', o.name):
                bb=[o.matrix_world @ __import__('mathutils').Vector(v) for v in o.bound_box]
                print(o.name, [round(min(b[i] for b in bb),3) for i in range(3)], [round(max(b[i] for b in bb),3) for i in range(3)], [m.type for m in o.modifiers])
o=bpy.data.objects.get('Latissimus dorsi muscle.l'); print('lat', o and [m.type for m in o.modifiers], o and tuple(o.dimensions), o and o.matrix_world.to_scale())
