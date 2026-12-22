# ruido.py <raw.glb> : por malla, vértices de la cintura (franja) cuyo peso se separa de la media de sus vecinos
import sys, json, struct, numpy as np
b=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[20+n+8:]
T={5126:'f4',5123:'u2',5125:'u4',5121:'u1'}; C={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2,'MAT4':16}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(B,T[a['componentType']],a['count']*C[a['type']],o).reshape(a['count'],-1)
nom=[j['nodes'][k]['name'].split(':')[-1] for k in j['skins'][0]['joints']]
for m in j['meshes']:
    for p in m['primitives']:
        A=p['attributes']; P=acc(A['POSITION']); J=acc(A['JOINTS_0']); W=acc(A['WEIGHTS_0']).astype(float); W=W/W.sum(1)[:,None]
        I=acc(p['indices']).ravel().reshape(-1,3).astype(int)
        _,u=np.unique(P.round(5),axis=0,return_inverse=True); u=u.ravel(); N=u.max()+1; D=np.zeros((N,len(nom))); Q=np.zeros((N,3)); Q[u]=P
        for k in range(4): D[u,J[:,k]]=0
        for k in range(4): 
            t=np.zeros((N,len(nom))); t[u,J[:,k]]=W[:,k]; D=np.maximum(D,t)
        I=u[I]; e=np.unique(np.sort(np.r_[I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]],1),axis=0); e=e[e[:,0]!=e[:,1]]
        M=np.zeros_like(D); c=np.zeros(N)
        for a,b_ in ((0,1),(1,0)): np.add.at(M,e[:,a],D[e[:,b_]]); np.add.at(c,e[:,a],1)
        R=D-M/np.maximum(c,1)[:,None]; print(m['name'],N,'y',Q[:,1].min().round(2),Q[:,1].max().round(2))
        up=[i for i,x in enumerate(nom) if 'UpLeg' in x or x in('Hips','Spine','Spine1')]
        for y in np.arange(.9,1.3,.03):
            k=(Q[:,1]>y)&(Q[:,1]<=y+.03)&(np.abs(Q[:,0])<.24)
            if k.sum(): print(round(y,2),k.sum(),{nom[i]:(round(D[k,i].mean(),2),round(np.abs(R[k,i]).max(),2),round(R[k,i].std(),3)) for i in up if D[k,i].max()>.02})
