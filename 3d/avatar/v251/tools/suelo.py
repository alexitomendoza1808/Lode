import numpy as np,sys
from PIL import Image
a=np.asarray(Image.open('ref/cmp_%s.png'%sys.argv[1]).convert('RGB')).astype(int)
for n,(x,y),(X,Y) in (('suelo 400',(330,400),(330,1175)),('suelo 480',(330,480),(330,1255)),('plat 620',(330,620),(330,1395)),('atras 450',(560,450),(560,1225)),('atras plat 640',(760,640),(740,1395)),('alto',(300,40),(300,815))):
    f=lambda x,y:a[y-4:y+5,x-4:x+5].reshape(-1,3).mean(0).round(0); print(n,f(x,y),'→',f(X,Y))
