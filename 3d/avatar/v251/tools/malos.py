import bpy,sys,numpy as np,bmesh
bpy.ops.wm.open_mainfile(filepath=sys.argv[-1])
me=[o for o in bpy.data.objects if o.type=='MESH'][0]; gn=[g.name for g in me.vertex_groups]
bm=bmesh.new(); bm.from_mesh(me.data); bm.normal_update()
# aristas con ángulo entre caras > 100° (pliegues) y triángulos astilla
pl=[]; 
for e in bm.edges:
    if len(e.link_faces)==2:
        a=e.calc_face_angle(0)
        if a>1.9: pl.append(((e.verts[0].co+e.verts[1].co)/2,round(a*57.3),e.verts[0].index,e.verts[1].index))
pl=[p for p in pl if abs(p[0].x)<0.35 and p[0].z<1.55]
print('pliegues',len(pl))
for c,a,i,j in pl[:40]: print([round(x,3) for x in c],a)
# pesos: vértice muy distinto a la media de sus vecinos
W=np.zeros((len(bm.verts),len(gn)))
for v in me.data.vertices:
    for g in v.groups: W[v.index,g.group]=g.weight
r=[]
for v in bm.verts:
    nb=[e.other_vert(v).index for e in v.link_edges]; d=np.abs(W[v.index]-W[nb].mean(0)).sum()
    if d>0.35 and abs(v.co.x)<0.35 and 0.7<v.co.z<1.55: r.append((round(d,2),[round(x,3) for x in v.co],{gn[k][10:]:round(W[v.index,k],2) for k in np.argsort(-W[v.index])[:4] if W[v.index,k]>0}))
r.sort(key=lambda x:-x[0]); print('pesos raros',len(r))
for x in r[:14]: print(x)
