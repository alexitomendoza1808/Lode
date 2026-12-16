# crea un atributo de color por cara (_VIS) según _MUSCULO con una paleta fija y guarda una copia
import sys, bpy, numpy as np, colorsys
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
me=[o for o in bpy.data.objects if o.type=='MESH'][0]; md=me.data
mus=np.zeros(len(md.vertices),np.float32); md.attributes['_MUSCULO'].data.foreach_get('value',mus)
PAL={1:(1,.15,.15),2:(.85,.05,.05),3:(.55,0,0),4:(1,.85,0),5:(1,.5,0),6:(.6,.35,0),7:(0,.9,.9),8:(0,.5,.7),9:(.2,.2,1),10:(.7,.2,1),
11:(0,1,0),12:(0,.5,0),13:(.6,1,.6),14:(1,.4,.8),15:(.8,0,.6),16:(1,1,.6),17:(.3,.2,.1),18:(.1,.4,1),19:(.9,.6,.4),20:(.4,.9,1),21:(1,0,1)}
ca=md.color_attributes.new('_VIS','FLOAT_COLOR','CORNER')
cols=np.zeros((len(md.loops),4),np.float32)
for p in md.polygons:
    ids=[int(round(mus[v])) for v in p.vertices]; k=max(set(ids),key=ids.count)
    c=PAL.get(k,(.75,.75,.75))
    for li in p.loop_indices: cols[li]=(*c,1)
ca.data.foreach_set('color',cols.ravel())
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
