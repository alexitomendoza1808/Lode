import bpy, sys
bpy.ops.wm.open_mainfile(filepath='/tmp/claude-0/s/748396924703/scratchpad/avatar2/dl/za/Z-Anatomy/Startup.blend', load_ui=False)
def arbol(c, n=0):
    objs = [o for o in c.objects if o.type == 'MESH']
    print('  ' * n + c.name, len(c.objects), 'mallas', len(objs))
    if n < 2:
        for h in c.children: arbol(h, n + 1)
arbol(bpy.context.scene.collection)
