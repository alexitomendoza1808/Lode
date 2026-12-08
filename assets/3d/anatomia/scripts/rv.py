# render rápido Cycles: python rv.py archivo.blend objeto salida_prefijo [zoomcabeza]
import bpy, sys, math
from mathutils import Vector
f,obj,out=sys.argv[1:4]; zoom=len(sys.argv)>4
bpy.ops.wm.open_mainfile(filepath=f)
sc=bpy.context.scene
for o in list(sc.objects):
    if o.type in ('LIGHT','CAMERA'): bpy.data.objects.remove(o)
o=bpy.data.objects[obj]
for x in sc.objects: x.hide_render = (x is not o) and x.type=='MESH'
mat=bpy.data.materials.get('PielPrev') or bpy.data.materials.new('PielPrev'); mat.use_nodes=True
b=mat.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.62,0.63,0.65,1); b.inputs['Roughness'].default_value=0.45
if not zoom or True:
    if len(o.data.materials)==0: o.data.materials.append(mat)
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.device='CPU'; sc.cycles.use_denoising=False
sc.render.resolution_x=420; sc.render.resolution_y=640 if not zoom else 420
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.05,0.05,0.06,1); w.node_tree.nodes['Background'].inputs[1].default_value=1
def luz(p,e,t='AREA',s=2):
    L=bpy.data.objects.new('l',bpy.data.lights.new('l',t)); L.data.energy=e; 
    if t=='AREA': L.data.size=s
    L.location=p; L.rotation_euler=(Vector((0,0,1.1))-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(L)
luz((1.5,-3,3.2),600); luz((-2,2.5,2.5),400); luz((-2.5,-2,1.5),150)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.lens=50
tz=1.72 if zoom else 0.95; dist=1.1 if zoom else 5.2
for i,a in enumerate([0,90,180]):
    r=math.radians(a); d=Vector((math.sin(r),-math.cos(r),0))
    cam.location=Vector((0,0,tz))+d*dist; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'{out}_{a}.png'; bpy.ops.render.render(write_still=True)
