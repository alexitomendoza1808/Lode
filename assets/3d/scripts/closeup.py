import bpy,sys,math,os
sys.path.insert(0,'/opt/work/scripts')
from common import *
from mathutils import Vector
blend,name,out=sys.argv[1],sys.argv[2],sys.argv[3]; frames=[int(x) for x in sys.argv[4].split(',')]; angs=[float(x) for x in sys.argv[5].split(',')]
bpy.ops.wm.open_mainfile(filepath=blend)
sc=bpy.context.scene; av=bpy.data.objects['Avatar']
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.render.resolution_x=sc.render.resolution_y=420
sc.world=bpy.data.worlds.new('W'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0.8,0.82,0.86,1)
for nm,loc,e in [('K',(-2.5,-3,3.5),900),('R',(2.5,3,3),700),('F',(3,-2.5,1.5),300)]:
    l=bpy.data.objects.new(nm,bpy.data.lights.new(nm,'AREA')); l.data.energy=e; l.data.size=3; l.location=loc
    l.rotation_euler=(Vector((0,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(l)
cam=bpy.data.objects.new('C',bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=float(os.environ.get('OS','1.2'))
setact(av,bpy.data.actions[name]); os.makedirs(out,exist_ok=True)
import json
bd=json.load(open('/opt/work/bars.json')).get(name)
rod=None
if bd:
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0145, depth=1.5, vertices=32); rod=bpy.context.object
    m=bpy.data.materials.new('B'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.8,0.8,0.82,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=0.3; rod.data.materials.append(m)
for f in frames:
    sc.frame_set(f)
    if rod:
        if bd.get('fixed'): a_,b_=Vector(bd['fixed'][0]),Vector(bd['fixed'][1])
        else: g=bd['grips'][f-1]; a_,b_=Vector(g['Left']),Vector(g['Right'])
        rod.location=(a_+b_)/2; rod.rotation_euler=(a_-b_).normalized().to_track_quat('Z','Y').to_euler()
    c=wpos(av,os.environ.get('CB','Neck'))+Vector((0,0,0.0))
    for a in angs:
        r=math.radians(a); d=Vector((math.sin(r),-math.cos(r),0.15)).normalized()
        cam.location=c+d*5; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{out}/{f:03d}_{int(a)}.png'; bpy.ops.render.render(write_still=True)
