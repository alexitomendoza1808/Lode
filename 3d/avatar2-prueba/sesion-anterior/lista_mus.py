import bpy, json
bpy.ops.wm.open_mainfile(filepath='/tmp/claude-0/s/748396924703/scratchpad/avatar2/dl/za/Z-Anatomy/Startup.blend', load_ui=False)
c = bpy.data.collections['4: Muscular system']
out = []
def rec(c, ruta):
    for o in c.objects:
        if o.type == 'MESH': out.append([ruta, o.name, len(o.data.polygons)])
    for h in c.children: rec(h, ruta + '/' + h.name)
rec(c, '')
json.dump(out, open('za_musculos.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), sum(x[2] for x in out))
