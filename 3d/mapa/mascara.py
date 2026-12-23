import numpy as np, cv2
from scipy import ndimage as nd
P='__S__/'
POL=dict(hf=[[(142,493),(313,493),(330,560),(343,636),(233,640),(114,625),(130,550)]],
 hb=[[(117,487),(288,490),(307,560),(313,640),(203,648),(91,640),(96,560)],[(100,950),(130,950),(130,1045),(106,1040)]],
 mf=[[(149,493),(323,495),(339,560),(346,622),(231,634),(111,618),(126,540)],[(160,250),(285,240),(305,250),(318,330),(312,412),(147,410),(143,330)]],
 mb=[[(112,487),(290,488),(305,545),(318,632),(200,640),(85,632),(97,550)],[(140,240),(262,236),(285,370),(283,415),(116,415),(110,370)]])
for f in 'hm':
    g=cv2.imread(P+f'ref_{f}.png',0).astype(np.float32)/255
    for v,(x0,x1) in dict(f=(0,430),b=(434,864)).items():
        a=g[:,x0:x1]; y=np.arange(a.shape[0])[:,None]
        s=cv2.GaussianBlur(a,(0,0),0.6)
        thr=np.interp(y,[0,820,900,1000],[0.022,0.022,0.09,0.13])
        m=(s>thr).astype(np.uint8)
        for p in POL[f+v]: cv2.fillPoly(m,[np.array(p,np.int32)],1)
        m=nd.binary_closing(m,iterations=2); m=nd.binary_opening(m,iterations=1)
        l,n=nd.label(m); c=np.bincount(l.ravel()); c[0]=0; m=l==c.argmax()
        inv,n=nd.label(~m); c=np.bincount(inv.ravel())
        for k in range(1,n+1):
            if c[k]<260: m|=inv==k
        m=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.2)>.5; mm=m; m=nd.binary_erosion(m,iterations=1)
        al=cv2.GaussianBlur(m.astype(np.float32),(0,0),0.8)
        t=np.clip(a,0,1)**.6
        rgb=t*al+(1-al)
        ys,xs=np.where(m); cy,cx=(ys.min()+ys.max())/2,(xs.min()+xs.max())/2; L=int((ys.max()-ys.min())*1.2/2)
        o=np.ones((2*L,2*L),np.float32); oy,ox=int(L-cy),int(L-cx); H,W=rgb.shape
        yy0,yy1=max(0,-oy),min(H,2*L-oy); o[oy+yy0:oy+yy1,ox:ox+W]=rgb[yy0:yy1]
        cv2.imwrite(P+f'c_{f}{v}.png',cv2.resize(cv2.cvtColor((o*255).astype('uint8'),cv2.COLOR_GRAY2RGB),(1024,1024),interpolation=cv2.INTER_CUBIC))
        cv2.imwrite(P+f'mask_{f}{v}.png',(mm*255).astype('uint8')); print(f,v,ys.min(),ys.max(),xs.min(),xs.max())
o=np.hstack([cv2.imread(P+f'c_{k}.png')[:,200:824] for k in ('hf','hb','mf','mb')]); cv2.imwrite(P+'conds.jpg',o)
