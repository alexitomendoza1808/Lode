import bpy, sys
bpy.ops.wm.open_mainfile(filepath='humano.blend')
for o in bpy.data.objects:
    print(o.name, o.type, o.parent.name if o.parent else None, [m.type for m in getattr(o,'modifiers',[])])
    if o.type=='MESH':
        print(' groups', [g.name for g in o.vertex_groups if not g.name.startswith('mixamorig')][:80])
        print(' dims', tuple(o.dimensions))
    if o.type=='ARMATURE':
        for b in o.data.bones:
            if any(k in b.name for k in ['Arm','Hand','Hips','Head','Shoulder','Foot','HandIndex1']):
                print('  ', b.name, tuple(round(x,3) for x in b.head_local), tuple(round(x,3) for x in b.tail_local))
