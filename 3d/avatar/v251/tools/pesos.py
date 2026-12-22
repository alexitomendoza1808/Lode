# pesos.py <raw.glb> : ruido de pesos en el muslo (cuánto se separa cada vértice de la media de sus vecinos)
import sys, json, struct, numpy as np
b=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[20+n+8:]
T={5126:'f4',5123:'u2',5125:'u4',5121:'u1'}; C={'SCALAR':1,'VEC3':3,'VEC4':4,'VEC2':2,'MAT4':16}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(B,T[a['componentType']],a['count']*C[a['type']],o).reshape(a['count'],-1)
for m in j['meshes']:
    p=m['primitives'][0]; A=p['attributes']; P=acc(A['POSITION']); J=acc(A['JOINTS_0']); W=acc(A['WEIGHTS_0']).astype(float); 
    if W.max()>1.5: W/=W.max()
    I=acc(p['indices']).ravel().reshape(-1,3); nom=[j['nodes'][k]['name'].split(':')[-1] for k in j['skins'][0]['joints']]
    # por posición (sin duplicados de costura)
    _,u=np.unique(P.round(5),axis=0,return_inverse=True); u=u.ravel(); N=u.max()+1; D=np.zeros((N,len(nom))); 
    for c in range(4): D[u,J[:,c]]=0
    for c in range(4): 
        D[u,J[:,c]]=np.maximum(D[u,J[:,c]],W[:,c])
    Q=np.zeros((N,3)); Q[u]=P; E=np.unique(np.sort(np.r_[u[I[:,[0,1]]],u[I[:,[1,2]]],u[I[:,[2,0]]]],1),axis=0); E=E[E[:,0]!=E[:,1]]
    S=np.zeros_like(D); k=np.zeros(N); np.add.at(S,E[:,0],D[E[:,1]]); np.add.at(S,E[:,1],D[E[:,0]]); np.add.at(k,E[:,0],1); np.add.at(k,E[:,1],1)
    M=S/np.maximum(k,1)[:,None]; d=np.abs(D-M).max(1); y0=Q[:,1].min(); 
    z=(Q[:,1]>.6)&(Q[:,1]<.85)&(Q[:,0]>0)&(Q[:,0]<.25)
    print(m['name'],'zona',z.sum(),'ruido p50/p95/max',np.percentile(d[z],[50,95,100]).round(3))
    for i in np.nonzero(z)[0][np.argsort(-d[z])[:10]]: print(Q[i].round(3),{nom[h]:(round(D[i,h],2),round(M[i,h],2)) for h in range(len(nom)) if D[i,h]>.02 or M[i,h]>.02})
