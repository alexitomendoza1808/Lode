cd __S__
for a in avatar_prueba avatar_mujer; do W=500 H=775 AVATAR=../../assets/3d/$a.glb HUESO=Hips URL=http://localhost:8766 timeout 300 node tools/foto.cjs sentadilla $PWD/tmp/d_$a.png 0.5 "0,3,2.2,0,-0.25,0;90,3,2.2,0,-0.25,0" 2>&1 | grep -i error; done; python3 -c "
from PIL import Image
o=Image.new('RGB',(1000,300)); [o.paste(Image.open('tmp/d_%s_%d.png'%(a,j)).crop((100,250,400,550)).resize((250,250)),(j*250+i*500,0)) for i,a in enumerate(['avatar_prueba','avatar_mujer']) for j in range(2)]; o.save('tmp/g.png')"
