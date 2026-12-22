cd __S__
for a in avatar_prueba avatar_mujer; do W=600 H=600 AVATAR=../../assets/3d/$a.glb HUESO=Hips URL=http://localhost:8766 timeout 300 node tools/foto.cjs sentadilla $PWD/tmp/z_$a.png 0.5 "16,3,1.5,0,-0.3,0" 2>&1 | grep -i error; done
python3 -c "
from PIL import Image
o=Image.new('RGB',(1200,600)); [o.paste(Image.open('tmp/z_%s_0.png'%a),(i*600,0)) for i,a in enumerate(['avatar_prueba','avatar_mujer'])]; o.save('tmp/g.png')"
