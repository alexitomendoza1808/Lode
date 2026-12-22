exec(open('mus/partir.py').read().split("\nif __name__")[0]); from PIL import Image
for f in 'hm':
    o=carga(f); F=o.F; k=np.round(o.P,5); iv=np.unique(k,axis=0,return_inverse=True)[1].ravel(); n=iv.max()+1; Fw=iv[F]; g=sp.coo_matrix((np.ones(len(Fw)*3),(Fw.ravel(),np.roll(Fw,1,1).ravel())),shape=(n,n)); nc,c=sp.csgraph.connected_components(g,directed=False); c=c[iv]
    print(f,'verts',len(o.P),'comps',nc)
    for q in range(nc):
        m=c==q; 
        if m.sum()<40: continue
        print('  comp',q,m.sum(),'P',o.P[m].min(0).round(3),o.P[m].max(0).round(3),'uv',o.uv[m].min(0).round(4),o.uv[m].max(0).round(4),'br',o.br[m].max().round(2))
    oc=np.zeros((512,512),bool); c_=o.uv[F]*512
    for t in c_:
        a=np.floor(t.min(0)).astype(int).clip(0,511); b=np.ceil(t.max(0)).astype(int).clip(0,511); oc[a[1]:b[1]+1,a[0]:b[0]+1]=1
    Image.fromarray((oc*255).astype(np.uint8)).save(f'tmp/oc_{f}.png'); print('  libre',1-oc.mean())
    # mayor cuadrado libre
    dp=np.zeros((513,513),int)
    for y in range(512):
        for x in range(512):
            if not oc[y,x]: dp[y+1,x+1]=1+min(dp[y,x+1],dp[y+1,x],dp[y,x])
    j=np.unravel_index(dp.argmax(),dp.shape); print('  cuadrado',dp.max(),'px/512 en (x,y)',j[1]-dp.max(),j[0]-dp.max())
