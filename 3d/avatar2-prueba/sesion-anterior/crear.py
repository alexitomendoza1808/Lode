import sys, bpy, os
import addon_utils
bpy.ops.wm.read_factory_settings(use_empty=True)
print(addon_utils.enable('bl_ext.user_default.mpfb', default_set=True))
import importlib
HumanService = importlib.import_module('bl_ext.user_default.mpfb.services.humanservice').HumanService
TargetService = importlib.import_module('bl_ext.user_default.mpfb.services.targetservice').TargetService
macro = TargetService.get_default_macro_info_dict()
macro.update({'gender': 1.0, 'age': 0.5, 'muscle': 0.9, 'weight': 0.45, 'proportions': 0.8, 'height': 0.55})
macro['race'] = {'asian': 0.2, 'caucasian': 0.5, 'african': 0.3}
bm = HumanService.create_human(macro_detail_dict=macro, mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True)
print('basemesh', bm.name, len(bm.data.vertices), len(bm.data.polygons), [k.name for k in bm.data.shape_keys.key_blocks][:10] if bm.data.shape_keys else None)
rig = HumanService.add_builtin_rig(bm, 'mixamo', import_weights=True)
print('rig', rig.name, len(rig.data.bones), [b.name for b in rig.data.bones][:12])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('humano.blend'))
