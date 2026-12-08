import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath="/opt/work/estudio.blend")
sc=bpy.context.scene; me=bpy.data.objects['Cuerpo']
m=bpy.data.materials.new('Vis'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='_MUSCULO'
mul=nt.nodes.new('ShaderNodeMath'); mul.operation='MULTIPLY'; mul.inputs[1].default_value=0.618
fr=nt.nodes.new('ShaderNodeMath'); fr.operation='FRACT'
hsv=nt.nodes.new('ShaderNodeCombineColor'); hsv.mode='HSV'
gt=nt.nodes.new('ShaderNodeMath'); gt.operation='GREATER_THAN'; gt.inputs[1].default_value=0.5
nt.links.new(at.outputs['Fac'],mul.inputs[0]); nt.links.new(mul.outputs[0],fr.inputs[0]); nt.links.new(fr.outputs[0],hsv.inputs[0])
nt.links.new(at.outputs['Fac'],gt.inputs[0]); nt.links.new(gt.outputs[0],hsv.inputs[1]); hsv.inputs[2].default_value=0.9
# short oscuro
at2=nt.nodes.new('ShaderNodeAttribute'); at2.attribute_name='_SHORT'
g2=nt.nodes.new('ShaderNodeMath'); g2.operation='GREATER_THAN'; g2.inputs[1].default_value=0.0
mix=nt.nodes.new('ShaderNodeMix'); mix.data_type='RGBA'
nt.links.new(at2.outputs['Fac'],g2.inputs[0]); nt.links.new(g2.outputs[0],mix.inputs[0]); nt.links.new(hsv.outputs[0],mix.inputs[6]); mix.inputs[7].default_value=(0.02,0.02,0.02,1)
nt.links.new(mix.outputs[2],b.inputs['Base Color'])
me.data.materials.clear(); me.data.materials.append(m)
sc.render.engine='CYCLES'; sc.cycles.samples=8; sc.render.resolution_x=400; sc.render.resolution_y=600
sc.world=bpy.data.worlds.new('W'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.0
cam=bpy.data.objects.new('C',bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2.0
for a in (0,180,90):
    r=math.radians(a); d=Vector((math.sin(r),-math.cos(r),0))
    cam.location=Vector((0,0,0.98))+d*5; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'/opt/work/out/mus_{a}.png'; bpy.ops.render.render(write_still=True)
