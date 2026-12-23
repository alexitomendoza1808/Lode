import sys,numpy as np,cv2; from orto import *
D=np.load(sys.argv[1]); v,f=D['v'].astype(float),D['f']; s=sys.argv[2]
im=[]
for az in (0,180,90,45):
    ok,N,vi,z=vista(v,f,az); g=(np.clip(luz(N,ok),0,1)**.8*255).astype('uint8'); im.append(regla(cv2.cvtColor(g,cv2.COLOR_GRAY2BGR)))
H=im[0].shape[0]; m=int(H*.47)
cv2.imwrite(s+'_fa.png',cv2.resize(im[0][100:m+60],None,fx=2.6,fy=2.6)); cv2.imwrite(s+'_ea.png',cv2.resize(im[1][100:m+60],None,fx=2.6,fy=2.6))
cv2.imwrite(s+'_piernas.png',cv2.resize(np.hstack([im[0][m:],im[1][m:]]),None,fx=2,fy=2)); cv2.imwrite(s+'_lado.png',cv2.resize(np.hstack([im[2][100:],im[3][100:]]),None,fx=1.6,fy=1.6))
