import bpy, math
from mathutils import Vector, Matrix, Euler, Quaternion
def setact(av, act):
    ad=av.animation_data or av.animation_data_create()
    ad.action=act
    if hasattr(ad,'action_slot') and act.slots:
        ad.action_slot=act.slots[0]
def wpos(av, bone, tail=False):
    pb=av.pose.bones['mixamorig:'+bone]
    return av.matrix_world @ (pb.tail if tail else pb.head)
