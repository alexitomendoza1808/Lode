import bpy, sys, math, os, json
sys.path.insert(0,'/opt/work/scripts')
from common import *
from mathutils import Vector
args=sys.argv[1:]
blend, outdir, step, res = args[0], args[1], int(args[2]), int(args[3]); clips=args[4:]
bpy.ops.wm.open_mainfile(filepath=blend)
sc=bpy.context.scene; av=bpy.data.objects['Avatar']
for o in list(bpy.data.objects):
    if o.type in ('CAMERA','LIGHT') or o.name in ('Cube',): bpy.data.objects.remove(o)
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True
try: sc.cycles.denoiser='OPENIMAGEDENOISE'
except: pass
sc.render.resolution_x=sc.render.resolution_y=res; sc.render.film_transparent=False
sc.view_settings.view_transform='AgX'; sc.view_settings.look='None'
sc.world=bpy.data.worlds.new('W'); sc.world.use_nodes=True
bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.80,0.82,0.86,1); bg.inputs[1].default_value=0.9
def light(name,kind,loc,energy,size=2):
    l=bpy.data.objects.new(name,bpy.data.lights.new(name,kind)); l.data.energy=energy; l.location=loc
    if kind=='AREA': l.data.size=size
    d=Vector((0,0,1.0))-Vector(loc); l.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(l)
light('Key','AREA',(-2.5,-3,3.5),900,3); light('Rim','AREA',(2.5,3,3),700,3); light('Fill','AREA',(3,-2.5,1.5),300,3)
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,0)); fl=bpy.context.object
m=bpy.data.materials.new('Suelo'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.55,0.57,0.6,1); fl.data.materials.append(m)
rodmat=bpy.data.materials.new('Barra'); rodmat.use_nodes=True; b=rodmat.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.75,0.75,0.78,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=0.3
cam=bpy.data.objects.new('Cam',bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
VIEW={'Remo inclinado':-70,'Triceps':-140,'Push Up':-75,'plancha':-75,'Crunch circle':-70,'Lifting Object':-55,'PickingUp':-55,'Sumo Pull':-55}
PROPS={'Press de hombros':'rod','Remo inclinado':'rod','Dominada':'bar'}
rod=None
def mkrod(length, radius):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=length, vertices=24); r=bpy.context.object; r.data.materials.append(rodmat); r.rotation_euler=(0,math.pi/2,0); return r
os.makedirs(outdir,exist_ok=True)
for name in clips:
    act=bpy.data.actions[name]; setact(av,act)
    s,e=map(int,act.frame_range)
    frames=list(range(s,e+1,step)) if step>0 else [round(s+(e-s)*i/6) for i in range(6)]
    pts=[]
    for f in range(s,e+1,2):
        sc.frame_set(f)
        for bn in ('HeadTop_End','LeftHand','RightHand','LeftToe_End','RightToe_End','Hips','LeftForeArm','RightForeArm','LeftLeg','RightLeg'): pts.append(wpos(av,bn))
    lo=Vector((min(p.x for p in pts),min(p.y for p in pts),min(min(p.z for p in pts),0)))
    hi=Vector((max(p.x for p in pts),max(p.y for p in pts),max(p.z for p in pts)))
    prop=PROPS.get(name); objs=[]
    BARS=json.load(open('/opt/work/bars.json')) if os.path.exists('/opt/work/bars.json') else {}
    bd=BARS.get(name)
    if bd and bd.get('fixed'):
        a,b=Vector(bd['fixed'][0]),Vector(bd['fixed'][1]); r=mkrod((b-a).length,0.0145); r.location=(a+b)/2; objs.append(r); hi.z=max(hi.z,a.z+0.1); prop='fixed'
    elif bd:
        r=mkrod(1.5,0.0145); objs.append(r); prop='grip'
    elif prop=='bar':
        sc.frame_set(s); z=(wpos(av,'LeftHand',True).z+wpos(av,'RightHand',True).z)/2 if False else (wpos(av,'LeftHand').z+0.05)
        y=(wpos(av,'LeftHand').y+wpos(av,'RightHand').y)/2
        r=mkrod(1.4,0.016); r.location=(0,y,z); objs.append(r); hi.z=max(hi.z,z+0.1)
    elif prop=='rod':
        r=mkrod(1.5,0.014); objs.append(r)
    c=(lo+hi)/2; size=max(hi.z-lo.z, (hi-lo).xy.length)+0.35
    ang=math.radians(float(os.environ.get('VIEWANG', VIEW.get(name,-30))))
    dirv=Vector((math.sin(ang), -math.cos(ang), 0.12)).normalized()
    cam.location=c+dirv*8; cam.rotation_euler=(-dirv).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=size
    for i,f in enumerate(frames):
        sc.frame_set(f)
        if prop=='grip':
            g=bd['grips'][f-s]; gl,gr=Vector(g['Left']),Vector(g['Right']); objs[0].location=(gl+gr)/2
            objs[0].rotation_euler=(gl-gr).normalized().to_track_quat('Z','Y').to_euler()
        if prop=='rod':
            lh=av.matrix_world@av.pose.bones['mixamorig:LeftHand'].head; rh=av.matrix_world@av.pose.bones['mixamorig:RightHand'].head
            lm=av.matrix_world@av.pose.bones['mixamorig:LeftHandMiddle1'].head; rm=av.matrix_world@av.pose.bones['mixamorig:RightHandMiddle1'].head
            mid=((lh+lm)/2+(rh+rm)/2)/2; objs[0].location=mid; d=((lh+lm)/2-(rh+rm)/2).normalized()
            objs[0].rotation_euler=d.to_track_quat('Z','Y').to_euler()
        sc.render.filepath=os.path.join(outdir,f'{name}_{i:03d}.png'); bpy.ops.render.render(write_still=True)
    for o in objs: bpy.data.objects.remove(o)
    print('RENDERED',name,len(frames))
