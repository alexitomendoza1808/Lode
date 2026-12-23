# orto.py : vistas ortográficas exactas de un cuerpo (posición, normal, vértice más cercano) para pintar zonas y casar la referencia
import numpy as np,cv2
from embreex.mesh_construction import TriangleMesh; from embreex import rtcore_scene as rs
ESC=560; X0,X1,Y0,Y1=-.42,.42,-.98,.98
def vista(v,f,az):
    a=np.radians(az); R=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]); p=(v@R.T).astype(np.float32)
    sc=rs.EmbreeScene(); TriangleMesh(sc,p[f]); W,H=int((X1-X0)*ESC),int((Y1-Y0)*ESC); x=X0+(np.arange(W)+.5)/ESC; y=Y1-(np.arange(H)+.5)/ESC; X,Y=np.meshgrid(x,y)
    o=np.stack([X.ravel(),Y.ravel(),np.full(X.size,2.)],1).astype(np.float32); q=sc.run(o,np.tile(np.float32([[0,0,-1]]),(len(o),1)),query='INTERSECT',output=True)
    ok=q['primID']>=0; t=f[np.where(ok,q['primID'],0)]; n=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]); vn=np.zeros_like(p); [np.add.at(vn,f[:,k],n) for k in range(3)]; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    w=np.stack([1-q['u']-q['v'],q['u'],q['v']],1); N=(vn[t]*w[...,None]).sum(1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; vi=t[np.arange(len(t)),w.argmax(1)]
    return ok.reshape(H,W),N.reshape(H,W,3)*ok.reshape(H,W,1),np.where(ok,vi,-1).reshape(H,W),(2-q['tfar']).reshape(H,W)
def luz(N,ok):
    L=lambda d:np.clip(N@(np.array(d)/np.linalg.norm(d)),0,1); return (.06+.75*L([.42,.82,.72])+.2*L([-.62,.28,.85])+.55*(L([.96,.22,-.3])**2+L([-.96,.3,-.3])**2))*ok
def px(x,y): return (x-X0)*ESC,(Y1-y)*ESC
def regla(im,paso=5):
    im=im.copy()
    for k in range(-40,45,paso):
        X=int(px(k/100,0)[0]); cv2.line(im,(X,0),(X,im.shape[0]),(120,70,0) if k%10 else (0,120,200),1)
        for Y in range(20,im.shape[0],280): cv2.putText(im,str(k),(X+1,Y),0,.36,(0,220,255),1)
    for k in range(-95,100,paso):
        Y=int(px(0,k/100)[1]); cv2.line(im,(0,Y),(im.shape[1],Y),(120,70,0) if k%10 else (0,120,200),1)
        for X in (0,225,445): cv2.putText(im,str(k),(X,Y-1),0,.36,(0,220,255),1)
    return im
